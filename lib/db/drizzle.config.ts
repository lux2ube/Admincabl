import { defineConfig } from "drizzle-kit";
import path from "path";
import { getSupabaseDatabaseUrl } from "./src/database-url";

const databaseUrl = getSupabaseDatabaseUrl();

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl,
  },
});
