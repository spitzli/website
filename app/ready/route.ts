import { waitlistAdminDatabase, waitlistDatabase } from "../waitlist-database.ts";
import { waitlistMailConfigured } from "../waitlist-mail.ts";

export async function GET() {
  let ready = false;
  try {
    if (process.env.WEBSITE_ORIGIN && waitlistMailConfigured()) {
      const { rows } = await waitlistDatabase().query<{ ready: boolean | null }>(`
        SELECT has_function_privilege(
            to_regprocedure('public.request_website_email_confirmation(text,text,text,boolean,boolean,text,text)'), 'EXECUTE'
          ) AND has_function_privilege(
            to_regprocedure('public.confirm_website_email_consent(text,text[])'), 'EXECUTE'
          ) AND has_function_privilege(
            to_regprocedure('public.withdraw_website_email_consent(text,text)'), 'EXECUTE'
          ) AS ready
      `);
      ready = rows[0]?.ready === true;
    } else if (!process.env.DATABASE_URL && (process.env.WAITLIST_ADMIN_PASSWORD?.length ?? 0) >= 32) {
      const { rows } = await waitlistAdminDatabase().query<{ ready: boolean | null }>(`
        SELECT has_column_privilege(to_regclass('public.waitlist_entries'), 'email', 'SELECT')
          AND has_column_privilege(to_regclass('public.waitlist_entries'), 'confirmed_at', 'SELECT')
          AND has_column_privilege(to_regclass('public.waitlist_entries'), 'withdrawn_at', 'SELECT') AS ready
      `);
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
