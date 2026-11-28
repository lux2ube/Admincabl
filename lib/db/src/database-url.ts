export function getSupabaseDatabaseUrl(): string {
  const databaseUrl = process.env.SUPABASE_DATABASE_URL?.trim();
  const fallbackUrl = process.env.SUPABASE_URL?.trim();
  const value = databaseUrl || fallbackUrl;
  const variableName = databaseUrl ? "SUPABASE_DATABASE_URL" : "SUPABASE_URL";

  if (!value) {
    throw new Error(
      "Set SUPABASE_DATABASE_URL to a PostgreSQL connection URI. SUPABASE_URL is accepted only when it contains a PostgreSQL URI.",
    );
  }

  let protocol: string;
  try {
    protocol = new URL(value).protocol;
  } catch {
    throw new Error(`${variableName} must be a valid PostgreSQL connection URI.`);
  }

  if (protocol !== "postgres:" && protocol !== "postgresql:") {
    throw new Error(
      `${variableName} must contain a PostgreSQL connection URI (postgresql://...). The Supabase project URL (https://...) cannot connect to the database.`,
    );
  }

  return value;
}
