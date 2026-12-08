import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveLocale } from "../app/locale.ts";

test("uses a supported browser language by weight with English as fallback", () => {
  for (const [header, expected] of [
    ["de-CH,de;q=0.8,en;q=0.7", "de"],
    ["en-GB;q=0.9,de;q=0.8", "en"],
    ["fr, en;q=0.4, de;q=0.8", "de"],
    ["fr, de;q=0", "en"],
    ["fr", "en"],
    [null, "en"],
  ]) assert.equal(resolveLocale(header), expected);
  assert.equal(resolveLocale("de", "en"), "en");
  assert.equal(resolveLocale("en", "system"), "en");
});
