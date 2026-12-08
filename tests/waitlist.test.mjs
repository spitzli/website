import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, test } from "node:test";
import { POST } from "../app/api/waitlist/route.ts";

const site = "https://website.example.test";
const requestBody = { email: "  Signup@Example.test ", privacyAccepted: true, company: "" };
const receipts = [];
const upstream = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = JSON.parse(Buffer.concat(chunks).toString());
  receipts.push({ origin: req.headers.origin, body, cookie: req.headers.cookie });
  const denied = body.email === "limited@example.test";
  res.writeHead(denied ? 429 : 202, { "Content-Type": "application/json", "X-Request-ID": "fixture" });
  res.end(JSON.stringify({ accepted: !denied }));
});
upstream.listen(0, "127.0.0.1");
await once(upstream, "listening");
process.env.WEBSITE_ORIGIN = site;
process.env.WAITLIST_ENDPOINT = "http://127.0.0.1:" + upstream.address().port;
after(() => upstream.close());

function request(body, origin = site) {
  return new Request(site + "/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin, Cookie: "never=forwarded" },
    body: JSON.stringify(body),
  });
}

test("forwards normalized email and consent only, after validating the browser origin", async () => {
  for (const [body, origin, status] of [
    [requestBody, "https://elsewhere.test", 403],
    [{ ...requestBody, privacyAccepted: false }, site, 400],
    [{ ...requestBody, company: "filled by a bot" }, site, 400],
    [{ ...requestBody, email: "x".repeat(2048) }, site, 400],
    [{ ...requestBody, email: "invalid" }, site, 400],
  ]) {
    assert.equal((await POST(request(body, origin))).status, status);
  }
  assert.equal(receipts.length, 0);

  const response = await POST(request(requestBody));
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { accepted: true });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.ok(response.headers.get("x-request-id"));
  assert.deepEqual(receipts[0], {
    origin: site,
    body: { email: "signup@example.test", privacyAccepted: true },
    cookie: undefined,
  });

  assert.equal((await POST(request({ ...requestBody, email: "limited@example.test" }))).status, 429);
  delete process.env.WAITLIST_ENDPOINT;
  assert.equal((await POST(request(requestBody))).status, 503);
});
