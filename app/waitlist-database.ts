import { Pool } from "pg";

let pool: Pool | undefined;
let adminPool: Pool | undefined;

function createPool(connectionString: string | undefined, max: number) {
  if (!connectionString) throw new Error("Missing website waitlist database URL");
  if (process.env.NODE_ENV === "production") {
    const tlsModes = new URL(connectionString).searchParams.getAll("sslmode");
    if (tlsModes.length !== 1 || tlsModes[0] !== "verify-full") {
      throw new Error("Website waitlist requires PostgreSQL TLS verification");
    }
  }

  const database = new Pool({
    connectionString,
    max,
    connectionTimeoutMillis: 2500,
    statement_timeout: 2500,
    query_timeout: 3000,
    allowExitOnIdle: true,
  });
  database.on("error", () => console.error(JSON.stringify({ event: "waitlist.database_connection_lost" })));
  return database;
}

export function waitlistDatabase() {
  return pool ??= createPool(process.env.DATABASE_URL, 4);
}

export function waitlistAdminDatabase() {
  return adminPool ??= createPool(process.env.WAITLIST_ADMIN_DATABASE_URL, 2);
}
