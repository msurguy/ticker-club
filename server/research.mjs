const day = (time) => new Date(time).toISOString().slice(0, 10);
const cache = new Map();
const pending = new Map();

async function section(id, path, lifetime, normalize) {
  const old = cache.get(id);
  if (old?.expires > Date.now()) return old.result;
  if (pending.has(id)) return pending.get(id);
  const request = (async () => {
    let result,
      ttl = lifetime;
    try {
      const response = await fetch("https://finnhub.io/api/v1/" + path, {
        headers: { "X-Finnhub-Token": process.env.FINNHUB_API_KEY },
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) throw Error();
      result = {
        data: normalize(await response.json()),
        updated: Date.now(),
        stale: false,
      };
    } catch {
      result = {
        data: old?.result.data ?? null,
        updated: old?.result.updated ?? null,
        stale: true,
      };
      ttl = 60000;
    }
    cache.set(id, { result, expires: Date.now() + ttl });
    return result;
  })().finally(() => pending.delete(id));
  pending.set(id, request);
  return request;
}

// Headlines kids shouldn't have to read while researching a company.
const NOT_FOR_KIDS =
  /\b(prison|jail(ed)?|murder(ed|s)?|kill(ed|s|ing)?|shoot(ing|s)?|shot|gun(man|men)?|rap(e|ed|ist)|sex(ual|ually)?|porn\w*|suicide|dead|death|dies|died|stabb?(ed|ing)?|assault(ed)?|abus(e|ed|er)|terror\w*|arrest(ed|s)?|massacre|overdos(e|ed)|kidnap\w*|trafficking|molest\w*|nazi)\b/i;
export function headlines(items, now = Date.now(), company = {}) {
  if (!Array.isArray(items)) throw Error("Invalid news response");
  const seen = new Set(),
    urls = new Set(),
    stories = [];
  // Stories that name the company come first, then the newest.
  const word = String(company.name || "")
      .split(/\s+/)[0]
      .toLowerCase(),
    ticker = company.symbol
      ? new RegExp("\\b" + company.symbol.replace(/\W/g, "\\$&") + "\\b")
      : null,
    about = (a) =>
      Number(
        (word.length > 2 && a.headline?.toLowerCase().includes(word)) ||
          (ticker?.test(a.headline || "") ?? false),
      );
  for (const article of items
    .filter(Boolean)
    .sort((a, b) => about(b) - about(a) || b.datetime - a.datetime)) {
    const title = article.headline?.trim(),
      at = article.datetime * 1000;
    if (
      !title ||
      NOT_FOR_KIDS.test(title) ||
      !Number.isFinite(at) ||
      at > now ||
      at < now - 30 * 86400000 ||
      seen.has(title.toLowerCase())
    )
      continue;
    let url;
    try {
      url = new URL(article.url);
    } catch {
      continue;
    }
    if (!["https:", "http:"].includes(url.protocol) || urls.has(url.href))
      continue;
    seen.add(title.toLowerCase());
    urls.add(url.href);
    stories.push({
      title,
      at,
      url: url.href,
      source: article.source || url.hostname,
    });
    if (stories.length === 4) break;
  }
  return stories;
}

export async function research(symbol, name) {
  if (!process.env.FINNHUB_API_KEY) return { configured: false };
  const now = Date.now();
  const [profile, news] = await Promise.all([
    section(
      "profile:" + symbol,
      "stock/profile2?symbol=" + symbol,
      86400000,
      (p) => ({
        industry: p.finnhubIndustry,
        exchange: p.exchange,
        ipo: p.ipo,
        logo: /^https:\/\//.test(p.logo || "") ? p.logo : null,
      }),
    ),
    section(
      "news:" + symbol,
      "company-news?symbol=" +
        symbol +
        "&from=" +
        day(now - 30 * 86400000) +
        "&to=" +
        day(now),
      900000,
      (items) => headlines(items, now, { symbol, name }),
    ),
  ]);
  return { configured: true, profile, news };
}
