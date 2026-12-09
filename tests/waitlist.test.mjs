import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";
import { GET as admin, POST as deleteEntry } from "../app/admin/route.ts";
import { POST as confirm } from "../app/api/waitlist/confirm/route.ts";
import { POST as withdraw } from "../app/api/waitlist/withdraw/route.ts";
import { POST as signup } from "../app/api/waitlist/route.ts";
import { GET as ready } from "../app/ready/route.ts";
import { waitlistAdminDatabase, waitlistDatabase } from "../app/waitlist-database.ts";
import { hashWaitlistToken } from "../app/waitlist-request.ts";

const site = "https://website.example.test";
const requestBody = { email: "  Signup@Example.test ", privacyAccepted: true, company: "" };

function request(path, body, origin = site) {
  return new Request(site + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
}

test("rejects foreign origins, invalid consent, honeypot input and oversized bodies before writing", async () => {
  process.env.WEBSITE_ORIGIN = site;
  for (const [body, origin, status] of [
    [requestBody, "https://elsewhere.test", 403],
    [{ ...requestBody, privacyAccepted: false }, site, 400],
    [{ ...requestBody, newsletterAccepted: "true" }, site, 400],
    [{ ...requestBody, company: "filled by a bot" }, site, 400],
    [{ ...requestBody, email: "x".repeat(2048) }, site, 400],
    [{ ...requestBody, email: "invalid" }, site, 400],
    [{ ...requestBody, email: "alias<Signup@Example.test>" }, site, 400],
  ]) {
    assert.equal((await signup(request("/api/waitlist", body, origin))).status, status);
  }

  delete process.env.DATABASE_URL;
  delete process.env.WAITLIST_SMTP_FROM;
  assert.equal((await signup(request("/api/waitlist", requestBody))).status, 503);
  assert.equal((await ready()).status, 503);
  assert.equal((await confirm(request("/api/waitlist/confirm", { token: "invalid" }))).status, 400);
  assert.equal((await confirm(request("/api/waitlist/confirm", {}, "https://elsewhere.test"))).status, 403);
});

test("disables public admin and challenges access on the private configuration", async () => {
  const page = new Request(site + "/admin");
  process.env.WAITLIST_ADMIN_DATABASE_URL = "postgresql://not-used.example/website";
  process.env.WAITLIST_ADMIN_PASSWORD = "only-a-fixture-password-that-is-long-enough";
  process.env.DATABASE_URL = "postgresql://not-used.example/website";
  try {
    assert.equal((await admin(page)).status, 404);
    assert.equal((await deleteEntry(new Request(page.url, { method: "POST" }))).status, 404);
    delete process.env.DATABASE_URL;
    const response = await admin(page);
    assert.equal(response.status, 401);
    assert.match(response.headers.get("www-authenticate"), /^Basic /);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal((await deleteEntry(new Request(page.url, { method: "POST" }))).status, 401);
  } finally {
    delete process.env.DATABASE_URL;
    delete process.env.WAITLIST_ADMIN_DATABASE_URL;
    delete process.env.WAITLIST_ADMIN_PASSWORD;
  }
});

test("binds original purposes, supports newsletter deselection and keeps withdrawal independent", {
  skip: !process.env.WAITLIST_TEST_DATABASE_URL,
}, async () => {
  process.env.WEBSITE_ORIGIN = site;
  process.env.DATABASE_URL = process.env.WAITLIST_TEST_DATABASE_URL;
  const token = () => randomBytes(32).toString("base64url");
  const email = `${randomUUID()}@example.test`;
  const claim = async (recipient, waitlist, newsletter) => {
    const confirmation = token();
    const withdrawal = { waitlist: token(), newsletter: token() };
    const { rows } = await waitlistDatabase().query(
      "SELECT public.request_website_email_confirmation($1,$2,$3,$4,$5,$6,$7) AS purposes",
      [recipient, hashWaitlistToken(confirmation), "en", waitlist, newsletter,
        hashWaitlistToken(withdrawal.waitlist), hashWaitlistToken(withdrawal.newsletter)],
    );
    return { confirmation, withdrawal, purposes: rows[0].purposes };
  };
  const confirmation = (value, purposes, newsletterAccepted) => confirm(request("/api/waitlist/confirm", {
    token: value, purposes, newsletterAccepted,
  }));
  const withdrawal = (value, purpose) => withdraw(request("/api/waitlist/withdraw", { token: value, purpose }));
  try {
    const claims = await Promise.all([claim(email, true, true), claim(email, true, true)]);
    assert.deepEqual(claims.map(result => result.purposes.length).sort(), [0, 2]);
    const combined = claims.find(result => result.purposes.length);
    assert.deepEqual(combined.purposes, ["waitlist", "newsletter"]);
    assert.equal((await confirmation(combined.confirmation, ["waitlist"])).status, 400);
    const results = await Promise.all([
      confirmation(combined.confirmation, combined.purposes),
      confirmation(combined.confirmation, combined.purposes),
    ]);
    assert.deepEqual(results.map(response => response.status).sort(), [200, 400]);
    assert.equal((await withdrawal(combined.withdrawal.newsletter, "waitlist")).status, 400);
    assert.equal((await withdrawal(combined.withdrawal.newsletter, "newsletter")).status, 200);
    assert.equal((await withdrawal(combined.withdrawal.newsletter, "newsletter")).status, 200);

    const waiting = await claim(`waitlist-${email}`, true, false);
    assert.deepEqual(waiting.purposes, ["waitlist"]);
    assert.equal((await confirmation(waiting.confirmation, ["waitlist", "newsletter"])).status, 400);
    assert.equal((await confirmation(waiting.confirmation, waiting.purposes)).status, 200);

    const newsletter = await claim(`newsletter-${email}`, false, true);
    assert.deepEqual(newsletter.purposes, ["newsletter"]);
    assert.equal((await confirmation(newsletter.confirmation, newsletter.purposes)).status, 200);

    const partialEmail = `partial-${email}`;
    const partial = await claim(partialEmail, true, true);
    assert.equal((await confirmation(partial.confirmation, ["waitlist"], false)).status, 400);
    const confirmed = await confirmation(partial.confirmation, partial.purposes, false);
    assert.equal(confirmed.status, 200);
    assert.deepEqual(await confirmed.json(), { confirmed: true });
    assert.equal((await confirmation(partial.confirmation, partial.purposes)).status, 400);

    const cancelled = await claim(`cancelled-${email}`, false, true);
    const cancelResponse = await confirmation(cancelled.confirmation, cancelled.purposes, false);
    assert.equal(cancelResponse.status, 200);
    assert.deepEqual(await cancelResponse.json(), { confirmed: false, cancelled: true });
    assert.equal((await confirmation(cancelled.confirmation, cancelled.purposes)).status, 400);

    await assert.rejects(waitlistDatabase().query("SELECT email FROM public.website_email_consents"), { code: "42501" });
    await assert.rejects(waitlistDatabase().query("SELECT email FROM public.waitlist_entries"), { code: "42501" });
    await assert.rejects(waitlistDatabase().query(
      "INSERT INTO public.waitlist_entries (email, privacy_accepted) VALUES ($1, true)",
      [`denied-${email}`],
    ), { code: "42501" });
    await assert.rejects(waitlistDatabase().query("SELECT public.delete_website_waitlist_entry($1,$2)", [email, "0"]), {
      code: "42501",
    });

    if (process.env.WAITLIST_TEST_ADMIN_DATABASE_URL) {
      delete process.env.DATABASE_URL;
      process.env.WAITLIST_ADMIN_DATABASE_URL = process.env.WAITLIST_TEST_ADMIN_DATABASE_URL;
      process.env.WAITLIST_ADMIN_PASSWORD = "only-a-fixture-password-that-is-long-enough";
      const authorization = "Basic " + Buffer.from(`spitzli:${process.env.WAITLIST_ADMIN_PASSWORD}`).toString("base64");
      const getAdmin = () => admin(new Request(`${site}/admin`, { headers: { authorization } }));
      const remove = (data) => deleteEntry(new Request(`${site}/admin`, {
        method: "POST", headers: { authorization, "Content-Type": "application/x-www-form-urlencoded" }, body: data,
      }));
      const readForm = async () => {
        const page = await getAdmin();
        assert.equal(page.status, 200);
        const html = await page.text();
        const row = html.split("<tr>").find(part => part.startsWith(`\n      <td>${partialEmail}</td>`));
        assert.ok(row, "Partial selection appears in the admin panel");
        const data = new URLSearchParams([...row.matchAll(/type="hidden" name="([^"]+)" value="([^"]+)"/g)]
          .map(([, name, value]) => [name, value]));
        data.set("confirm", "yes");
        return { row, data, html };
      };
      try {
        assert.equal((await ready()).status, 200);
        const form = await readForm();
        assert.match(form.row, /Bestätigt/);
        assert.match(form.row, /Abgewählt/);
        assert.ok(form.html.includes(`newsletter-${email}`), "Newsletter-only recipients are listed");
        assert.equal((await remove(new URLSearchParams({ email: partialEmail, confirm: "yes" }))).status, 403);
        assert.equal((await withdrawal(partial.withdrawal.waitlist, "waitlist")).status, 200);
        assert.equal((await remove(form.data)).status, 409);
        const renewed = await readForm();
        assert.equal((await remove(renewed.data)).status, 303);
        assert.equal((await confirmation(partial.confirmation, partial.purposes)).status, 400);
        assert.equal((await withdrawal(partial.withdrawal.newsletter, "newsletter")).status, 400);
        assert.ok(!(await (await getAdmin()).text()).includes(partialEmail));
        assert.equal((await claim(partialEmail, true, false)).purposes[0], "waitlist");
        assert.equal((await remove(renewed.data)).status, 409);
        await assert.rejects(waitlistAdminDatabase().query("SELECT confirmation_hash FROM public.website_email_consents"), { code: "42501" });
        await assert.rejects(waitlistAdminDatabase().query("DELETE FROM public.waitlist_entries WHERE false"), { code: "42501" });
      } finally {
        await waitlistAdminDatabase().end();
        delete process.env.WAITLIST_ADMIN_DATABASE_URL;
        delete process.env.WAITLIST_ADMIN_PASSWORD;
      }
    }
  } finally {
    await waitlistDatabase().end();
  }
});
