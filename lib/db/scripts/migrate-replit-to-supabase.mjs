import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;
const schemaName = "public";
const applied = process.argv.includes("--apply");

class MigrationError extends Error {
  constructor(message) {
    super(message);
    this.name = "MigrationError";
  }
}

function quoteIdentifier(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function qualifiedTable(tableName) {
  return `${quoteIdentifier(schemaName)}.${quoteIdentifier(tableName)}`;
}

function groupByTable(rows) {
  const grouped = new Map();
  for (const row of rows) {
    if (!grouped.has(row.table_name)) grouped.set(row.table_name, []);
    grouped.get(row.table_name).push(row);
  }
  return grouped;
}

function constraintGroups(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const key = `${row.table_name}:${row.constraint_name}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        childTable: row.table_name,
        parentTable: row.foreign_table_name,
        childColumns: [],
        parentColumns: [],
      });
    }
    const group = grouped.get(key);
    group.childColumns.push(row.column_name);
    group.parentColumns.push(row.foreign_column_name);
  }
  return [...grouped.values()];
}

function orderTables(tableNames, foreignKeys) {
  const tableSet = new Set(tableNames);
  const dependencies = new Map(tableNames.map((table) => [table, new Set()]));
  const children = new Map(tableNames.map((table) => [table, new Set()]));

  for (const foreignKey of foreignKeys) {
    if (
      foreignKey.childTable === foreignKey.parentTable
      || !tableSet.has(foreignKey.childTable)
      || !tableSet.has(foreignKey.parentTable)
    ) continue;
    dependencies.get(foreignKey.childTable).add(foreignKey.parentTable);
    children.get(foreignKey.parentTable).add(foreignKey.childTable);
  }

  const ready = tableNames.filter((table) => dependencies.get(table).size === 0);
  const ordered = [];
  while (ready.length) {
    const table = ready.pop();
    ordered.push(table);
    for (const child of children.get(table)) {
      dependencies.get(child).delete(table);
      if (dependencies.get(child).size === 0) ready.push(child);
    }
  }

  if (ordered.length !== tableNames.length) {
    const cycleTables = tableNames.filter((table) => !ordered.includes(table));
    throw new MigrationError(`Foreign-key cycle needs review before copying: ${cycleTables.join(", ")}`);
  }
  return ordered;
}

function orderSelfReferencingRows(rows, foreignKeys, tableName) {
  const selfKeys = foreignKeys.filter(
    (foreignKey) => foreignKey.childTable === tableName && foreignKey.parentTable === tableName,
  );
  if (!selfKeys.length || rows.length < 2) return rows;

  const outgoing = rows.map(() => new Set());
  const incomingCount = rows.map(() => 0);
  for (const foreignKey of selfKeys) {
    const parents = new Map();
    for (let index = 0; index < rows.length; index += 1) {
      const key = JSON.stringify(foreignKey.parentColumns.map((column) => rows[index][column] ?? null));
      parents.set(key, index);
    }
    for (let index = 0; index < rows.length; index += 1) {
      const values = foreignKey.childColumns.map((column) => rows[index][column] ?? null);
      if (values.every((value) => value === null)) continue;
      const parentIndex = parents.get(JSON.stringify(values));
      if (parentIndex === undefined) {
        throw new MigrationError(`A self-referencing row in ${tableName} has no matching parent.`);
      }
      if (parentIndex !== index && !outgoing[parentIndex].has(index)) {
        outgoing[parentIndex].add(index);
        incomingCount[index] += 1;
      }
    }
  }

  const ready = incomingCount.flatMap((count, index) => count === 0 ? [index] : []);
  const ordered = [];
  while (ready.length) {
    const index = ready.pop();
    ordered.push(rows[index]);
    for (const childIndex of outgoing[index]) {
      incomingCount[childIndex] -= 1;
      if (incomingCount[childIndex] === 0) ready.push(childIndex);
    }
  }
  if (ordered.length !== rows.length) {
    throw new MigrationError(`Self-referencing rows in ${tableName} contain a cycle.`);
  }
  return ordered;
}

async function listPublicTables(pool) {
  const result = await pool.query(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = $1 AND table_type = 'BASE TABLE'
     ORDER BY table_name`,
    [schemaName],
  );
  return result.rows.map((row) => row.table_name);
}

async function listPublicColumns(pool) {
  const result = await pool.query(
    `SELECT table_name, column_name, ordinal_position, data_type, udt_name,
            is_nullable, column_default, is_identity, is_generated
     FROM information_schema.columns
     WHERE table_schema = $1
     ORDER BY table_name, ordinal_position`,
    [schemaName],
  );
  return groupByTable(result.rows);
}

async function listForeignKeys(pool) {
  const result = await pool.query(
    `SELECT tc.table_name,
            tc.constraint_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name,
            kcu.ordinal_position
     FROM information_schema.table_constraints tc
     JOIN information_schema.key_column_usage kcu
       ON tc.constraint_name = kcu.constraint_name
      AND tc.constraint_schema = kcu.constraint_schema
     JOIN information_schema.constraint_column_usage ccu
       ON tc.constraint_name = ccu.constraint_name
      AND tc.constraint_schema = ccu.constraint_schema
     WHERE tc.constraint_type = 'FOREIGN KEY'
       AND tc.table_schema = $1
       AND ccu.table_schema = $1
     ORDER BY tc.table_name, tc.constraint_name, kcu.ordinal_position`,
    [schemaName],
  );
  return constraintGroups(result.rows);
}

async function countRows(pool, tableName) {
  const result = await pool.query(`SELECT COUNT(*)::text AS count FROM ${qualifiedTable(tableName)}`);
  return result.rows[0].count;
}

async function main() {
  if (!applied) {
    throw new MigrationError(
      "This migration is write-protected. Rerun with --apply after confirming the destination is empty.",
    );
  }
  if (!process.env.DATABASE_URL) throw new MigrationError("The Replit source database is not configured.");
  if (!process.env.SUPABASE_DATABASE_URL) throw new MigrationError("SUPABASE_DATABASE_URL is not configured.");

  const targetPort = new URL(process.env.SUPABASE_DATABASE_URL).port;
  if (targetPort !== "6543") {
    throw new MigrationError("The destination must use Supabase Transaction Pooler on port 6543.");
  }

  const sourcePool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 15000,
  });
  const targetPool = new Pool({
    connectionString: process.env.SUPABASE_DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 15000,
  });
  let targetClient;
  let stage = "preflight";

  try {
    const [sourceTables, targetTables, sourceColumns, targetColumns] = await Promise.all([
      listPublicTables(sourcePool),
      listPublicTables(targetPool),
      listPublicColumns(sourcePool),
      listPublicColumns(targetPool),
    ]);

    if (!sourceTables.length) throw new MigrationError("The Replit source database has no public tables.");
    const missingTargetTables = sourceTables.filter((table) => !targetColumns.has(table));
    if (missingTargetTables.length) {
      throw new MigrationError(`Target schema is missing source tables: ${missingTargetTables.join(", ")}`);
    }

    const incompatibilities = [];
    for (const table of sourceTables) {
      const sourceByName = new Map(sourceColumns.get(table).map((column) => [column.column_name, column]));
      const targetByName = new Map(targetColumns.get(table).map((column) => [column.column_name, column]));
      for (const sourceColumn of sourceByName.values()) {
        const targetColumn = targetByName.get(sourceColumn.column_name);
        if (!targetColumn) {
          incompatibilities.push(`${table}.${sourceColumn.column_name} is missing from the target`);
          continue;
        }
        if (
          sourceColumn.is_generated !== "ALWAYS"
          && targetColumn.is_generated !== "ALWAYS"
          && sourceColumn.udt_name !== targetColumn.udt_name
        ) {
          incompatibilities.push(`${table}.${sourceColumn.column_name} has a different database type`);
        }
      }
      for (const targetColumn of targetByName.values()) {
        if (
          !sourceByName.has(targetColumn.column_name)
          && targetColumn.is_nullable === "NO"
          && !targetColumn.column_default
          && targetColumn.is_identity !== "YES"
          && targetColumn.is_generated !== "ALWAYS"
        ) {
          incompatibilities.push(`${table}.${targetColumn.column_name} has no source value or target default`);
        }
      }
    }
    if (incompatibilities.length) {
      throw new MigrationError(`Schema compatibility check failed: ${incompatibilities.slice(0, 20).join("; ")}`);
    }

    const targetCounts = new Map();
    for (const table of targetTables) {
      const count = await countRows(targetPool, table);
      targetCounts.set(table, count);
      if (count !== "0") {
        throw new MigrationError(`Target table ${table} is not empty; no rows were changed.`);
      }
    }

    const sourceCounts = new Map();
    for (const table of sourceTables) sourceCounts.set(table, await countRows(sourcePool, table));
    const foreignKeys = await listForeignKeys(targetPool);
    const tableOrder = orderTables(sourceTables, foreignKeys);
    const sourceTotal = [...sourceCounts.values()].reduce((sum, count) => sum + BigInt(count), 0n);

    stage = "data transaction";
    targetClient = await targetPool.connect();
    await targetClient.query("BEGIN");
    for (const table of tableOrder) {
      const sourceColumnList = sourceColumns.get(table)
        .filter((column) => column.is_generated !== "ALWAYS")
        .map((column) => column.column_name);
      const selectColumns = sourceColumnList.map(quoteIdentifier).join(", ");
      const sourceRowsResult = await sourcePool.query(
        `SELECT ${selectColumns} FROM ${qualifiedTable(table)}`,
      );
      const rows = orderSelfReferencingRows(sourceRowsResult.rows, foreignKeys, table);
      if (!rows.length) continue;

      const targetColumnList = sourceColumnList;
      const insertColumns = targetColumnList.map(quoteIdentifier).join(", ");
      const placeholders = targetColumnList.map((_, index) => `$${index + 1}`).join(", ");
      const identityOverride = targetColumns.get(table).some(
        (column) => targetColumnList.includes(column.column_name) && column.is_identity === "YES",
      );
      const overrideClause = identityOverride ? " OVERRIDING SYSTEM VALUE" : "";
      const insertSql = `INSERT INTO ${qualifiedTable(table)} (${insertColumns})${overrideClause} VALUES (${placeholders})`;
      for (const row of rows) {
        await targetClient.query(insertSql, targetColumnList.map((column) => row[column]));
      }
    }

    stage = "category attributes backfill";
    const migrationPath = fileURLToPath(new URL("../migrations/category-attributes.sql", import.meta.url));
    const backfill = await readFile(migrationPath, "utf8");
    const backfillBody = backfill
      .replace(/^\s*BEGIN;\s*/iu, "")
      .replace(/\s*COMMIT;\s*$/iu, "")
      .trim();
    await targetClient.query(backfillBody);

    stage = "sequence synchronization";
    for (const table of sourceTables) {
      for (const column of targetColumns.get(table)) {
        if (!column.column_default?.startsWith("nextval(")) continue;
        const sequence = await targetClient.query(
          "SELECT pg_get_serial_sequence($1, $2) AS name",
          [`${schemaName}.${table}`, column.column_name],
        );
        const sequenceName = sequence.rows[0]?.name;
        if (!sequenceName) continue;
        const maximum = await targetClient.query(
          `SELECT MAX(${quoteIdentifier(column.column_name)}) AS value FROM ${qualifiedTable(table)}`,
        );
        const value = maximum.rows[0].value;
        await targetClient.query("SELECT setval($1::regclass, $2, $3)", [
          sequenceName,
          value ?? 1,
          value !== null,
        ]);
      }
    }

    stage = "row-count verification";
    const mismatches = [];
    for (const table of sourceTables) {
      const targetCount = await countRows(targetClient, table);
      const sourceCount = sourceCounts.get(table);
      if (targetCount !== sourceCount) mismatches.push(`${table}: ${sourceCount} source, ${targetCount} target`);
    }
    if (mismatches.length) {
      throw new MigrationError(`Row-count verification failed: ${mismatches.slice(0, 20).join("; ")}`);
    }

    await targetClient.query("COMMIT");
    targetClient.release();
    targetClient = undefined;

    const categoryAttributes = await targetPool.query(
      'SELECT COUNT(*)::text AS count FROM "public"."category_attributes"',
    );
    console.log(JSON.stringify({
      status: "migrated",
      sourceTableCount: sourceTables.length,
      targetOnlyTables: targetTables.filter((table) => !sourceCounts.has(table)),
      verifiedSourceRows: sourceTotal.toString(),
      categoryAttributeLinks: categoryAttributes.rows[0].count,
      sourceWasPreserved: true,
    }));
  } catch (error) {
    if (targetClient) {
      try { await targetClient.query("ROLLBACK"); } catch { /* Preserve the original safe error summary. */ }
      targetClient.release();
    }
    if (error instanceof MigrationError) {
      console.error(`${stage}: ${error.message}`);
    } else {
      console.error(JSON.stringify({
        stage,
        name: error?.name || "Error",
        code: error?.code || null,
        severity: error?.severity || null,
      }));
    }
    process.exitCode = 1;
  } finally {
    await Promise.all([sourcePool.end(), targetPool.end()]);
  }
}

await main();
