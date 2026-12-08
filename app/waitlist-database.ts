import { Pool } from "pg";

let pool: Pool | undefined;

export function waitlistDatabase() {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("Missing website waitlist database URL");
  if (process.env.NODE_ENV === "production") {
    const tlsModes = new URL(connectionString).searchParams.getAll("sslmode");
    if (tlsModes.length !== 1 || tlsModes[0] !== "verify-full") {
      throw new Error("Website waitlist requires PostgreSQL TLS verification");
    }
  }

  pool = new Pool({
    connectionString,
    max: 4,
    connectionTimeoutMillis: 2500,
    statement_timeout: 2500,
    query_timeout: 3000,
    allowExitOnIdle: true,
  });
  pool.on("error", () => console.error(JSON.stringify({ event: "waitlist.database_connection_lost" })));
  return pool;
}
