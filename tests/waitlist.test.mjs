import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { POST } from "../app/api/waitlist/route.ts";
import { GET as ready } from "../app/ready/route.ts";
import { waitlistDatabase } from "../app/waitlist-database.ts";

const site = "https://website.example.test";
const requestBody = { email: "  Signup@Example.test ", privacyAccepted: true, company: "" };

function request(body, origin = site) {
  return new Request(site + "/api/waitlist", {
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
    [{ ...requestBody, company: "filled by a bot" }, site, 400],
    [{ ...requestBody, email: "x".repeat(2048) }, site, 400],
    [{ ...requestBody, email: "invalid" }, site, 400],
  ]) {
    assert.equal((await POST(request(body, origin))).status, status);
  }

  delete process.env.DATABASE_URL;
  assert.equal((await POST(request(requestBody))).status, 503);
  assert.equal((await ready()).status, 503);
});

test("inserts with the restricted runtime role and accepts duplicate submissions", {
  skip: !process.env.WAITLIST_TEST_DATABASE_URL,
}, async () => {
  process.env.WEBSITE_ORIGIN = site;
  process.env.DATABASE_URL = process.env.WAITLIST_TEST_DATABASE_URL;
  const body = { ...requestBody, email: `  ${randomUUID()}@Example.test ` };
  try {
    assert.equal((await ready()).status, 200);
    for (const response of await Promise.all([POST(request(body)), POST(request(body))])) {
      assert.equal(response.status, 202);
      assert.deepEqual(await response.json(), { accepted: true });
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.ok(response.headers.get("x-request-id"));
    }
    await assert.rejects(waitlistDatabase().query("SELECT email FROM public.waitlist_entries"), {
      code: "42501",
    });
  } finally {
    await waitlistDatabase().end();
  }
});
