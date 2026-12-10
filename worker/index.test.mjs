import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { homeLanguage, route } from "./index.js";

const SITE = "https://deepspark.app";
const NAV = { "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Site": "none" };

const environment = (init = {}) => {
  const asked = [];
  return {
    asked,
    ASSETS: {
      fetch: async (request) => {
        asked.push(request);
        return new Response('<html lang="en">', {
          headers: { "Content-Type": "text/html", ...init },
        });
      },
    },
  };
};

const visit = (headers = {}, { path = "/", method = "GET", env = environment() } = {}) =>
  route(new Request(SITE + path, { method, headers }), env);

describe("home page language routing", () => {
  test("French browser arriving from outside redirects 302 to /fr/", async () => {
    const res = await visit({ "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8", ...NAV });
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("Location"), "/fr/");
    assert.equal(res.headers.get("Cache-Control"), "no-store");
    assert.ok(res.headers.get("Vary")?.includes("Accept-Language"));
    assert.equal(await res.text(), "");
  });

  test("English, German, or missing header stays on English /", async () => {
    for (const header of ["en-US,en;q=0.9", "de-DE,de;q=0.9", "fr;q=0.5,en;q=0.8", undefined]) {
      const res = await visit({ ...(header ? { "Accept-Language": header } : {}), ...NAV });
      assert.equal(res.status, 200, String(header));
      assert.ok(res.headers.get("Vary")?.includes("Accept-Language"));
    }
  });

  test("non-navigate requests (crawlers, cors, POST) are never redirected", async () => {
    assert.equal((await visit({ "Accept-Language": "fr-FR,fr;q=0.9" })).status, 200);
    assert.equal((await visit({ "Accept-Language": "fr-FR", "Sec-Fetch-Mode": "cors" })).status, 200);
    assert.equal((await visit({ "Accept-Language": "fr-FR", ...NAV }, { method: "POST" })).status, 200);
  });

  test("HEAD request redirects like GET", async () => {
    const res = await visit({ "Accept-Language": "fr-FR,fr;q=0.9", ...NAV }, { method: "HEAD" });
    assert.equal(res.status, 302);
    assert.equal(res.headers.get("Location"), "/fr/");
  });

  test("same-origin navigation is never redirected; cross-site referers redirect", async () => {
    const nav = { "Accept-Language": "fr-FR", "Sec-Fetch-Mode": "navigate" };
    assert.equal((await visit({ ...nav, "Sec-Fetch-Site": "same-origin" })).status, 200);
    assert.equal((await visit({ ...nav, Referer: `${SITE}/fr/` })).status, 200);
    for (const referer of ["https://www.google.com/", "http://deepspark.app/fr/", "https://deepspark.app.evil.com/", "bad-url"]) {
      assert.equal(
        (await visit({ ...nav, "Sec-Fetch-Site": "cross-site", Referer: referer })).status,
        302,
        referer,
      );
    }
  });

  test("preserves existing asset headers and appends Vary", async () => {
    const res = await visit({ ...NAV }, { env: environment({ Vary: "Accept-Encoding", "X-Test": "kept" }) });
    assert.equal(res.headers.get("X-Test"), "kept");
    assert.equal(res.headers.get("Vary"), "Accept-Encoding, Accept-Language");
  });
});

describe("non-root paths", () => {
  test("pass straight to ASSETS", async () => {
    for (const path of ["/fr/", "/support/", "/privacy/", "/assets/style.css", "/robots.txt"]) {
      const env = environment();
      const res = await visit({ "Accept-Language": "fr-FR,fr;q=0.9", ...NAV }, { path, env });
      assert.equal(res.status, 200, path);
      assert.deepEqual(env.asked.map((r) => new URL(r.url).pathname), [path]);
      assert.equal(res.headers.get("Vary"), null);
    }
  });
});

describe("homeLanguage", () => {
  const cases = [
    ["fr-FR,fr;q=0.9,en;q=0.8", "fr"],
    ["en-US,en;q=0.9,fr;q=0.8", "en"],
    ["de-DE,fr;q=0.7,en;q=0.6", "fr"],
    ["de-DE,de;q=0.9", "en"],
    ["fr;q=0,en", "en"],
    ["en;q=bogus,fr", "fr"],
    ["en;q=-1,fr", "fr"],
    ["  fr-CA , en ; q=0.5 ", "fr"],
    ["*", "en"],
    ["", "en"],
    [undefined, "en"],
    [null, "en"],
  ];
  for (const [header, expected] of cases) {
    test(`${JSON.stringify(header)} -> ${expected}`, () => {
      assert.equal(homeLanguage(header), expected);
    });
  }
});
