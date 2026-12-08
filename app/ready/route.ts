import { waitlistDatabase } from "../waitlist-database.ts";

export async function GET() {
  let ready = false;
  try {
    if (process.env.WEBSITE_ORIGIN) {
      const { rows } = await waitlistDatabase().query<{ ready: boolean | null }>(
        "SELECT has_table_privilege(to_regclass('public.waitlist_entries'), 'INSERT') AS ready",
      );
      ready = rows[0]?.ready === true;
    }
  } catch {
    // Keep readiness details private while the database is unavailable.
  }
  return new Response(ready ? "ready\n" : "unavailable\n", {
    status: ready ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
