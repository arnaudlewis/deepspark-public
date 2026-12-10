// The deepspark.app Worker. Cloudflare serves docs/ as static assets; this script runs first only
// for `/` (`run_worker_first` in wrangler.toml).

/**
 * Resolve the preferred language for `/` from an Accept-Language header.
 * English is the default (including when the header is missing, e.g. crawlers).
 * Returns "fr" when French is ranked ahead of English.
 */
export function homeLanguage(header) {
  const ranked = String(header ?? "")
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q === undefined ? 1 : Number(q.slice(2));
      return {
        lang: tag.trim().split("-")[0],
        weight: Number.isFinite(weight) ? weight : 0,
        index,
      };
    })
    .filter((entry) => entry.lang && entry.lang !== "*" && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  if (ranked.length === 0) return "en";
  return ranked.find((entry) => entry.lang === "fr" || entry.lang === "en")?.lang ?? "en";
}

/** True when the visitor navigated from within this site (e.g. clicking the English link). */
function fromThisSite(request) {
  if (request.headers.get("Sec-Fetch-Site") === "same-origin") return true;
  const referer = request.headers.get("Referer");
  if (!referer) return false;
  try {
    return new URL(referer).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

/**
 * `/` serves English. A browser navigation arriving from outside that prefers French redirects to `/fr/`.
 * Crawlers and non-navigate requests always receive the English page.
 */
async function home(request, env) {
  const navigation =
    (request.method === "GET" || request.method === "HEAD") &&
    request.headers.get("Sec-Fetch-Mode") === "navigate";
  if (
    navigation &&
    !fromThisSite(request) &&
    homeLanguage(request.headers.get("Accept-Language")) === "fr"
  ) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: "/fr/",
        Vary: "Accept-Language",
        "Cache-Control": "no-store",
      },
    });
  }
  const page = await env.ASSETS.fetch(request);
  const response = new Response(page.body, page);
  response.headers.append("Vary", "Accept-Language");
  return response;
}

export async function route(request, env) {
  const { pathname } = new URL(request.url);
  if (pathname === "/") return home(request, env);
  return env.ASSETS.fetch(request);
}

export default { fetch: route };
