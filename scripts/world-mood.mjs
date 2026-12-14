// Pure helpers behind scripts/world-snapshot.mjs, the weekly world-mood reading.
//
// Part of the background art's mood comes from a deliberately non-literal
// reading of world news: once a week public RSS/Atom headlines are scored
// against six small lexicons and only aggregate numbers are kept. Headline
// text, descriptions and links never leave this module's inputs; the snapshot
// holds shares, scores and the most frequent lexicon terms.
//
// Everything here is pure (no I/O, no clock) so it can be tested with
// `node --test`. Zero dependencies.

export const FEEDS = [
  { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { name: "BBC Middle East", url: "https://feeds.bbci.co.uk/news/world/middle_east/rss.xml" },
  { name: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
  { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
  { name: "NPR World", url: "https://feeds.npr.org/1004/rss.xml" },
  { name: "NPR Economy", url: "https://feeds.npr.org/1017/rss.xml" },
  { name: "Guardian World", url: "https://www.theguardian.com/world/rss" },
  { name: "Guardian Middle East", url: "https://www.theguardian.com/world/middleeast/rss" },
  { name: "Guardian Business", url: "https://www.theguardian.com/business/rss" },
  { name: "NYT World", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml" },
  { name: "NYT Economy", url: "https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml" },
];

// A run with less than this is too thin a reading to publish.
export const MIN_FEEDS = 3;
export const MIN_HEADLINES = 40;
// Weekly runs look back a little over a week so a late run loses nothing.
export const WINDOW_DAYS = 8;

export const THEMES = ["tension", "grief", "strain", "hope", "unrest", "nature"];
// The themes that make a week feel heavy (intensity, momentum).
export const HEAVY_THEMES = ["tension", "grief", "strain", "unrest"];

// ---------------------------------------------------------------------------
// Calibration
//
// theme score = 1 - exp(-share * K), share = headlines hitting the theme /
// all headlines. The curve rises quickly at first and saturates, so a quiet
// week reads near 0, an ordinary one in the middle and only an extraordinary
// one approaches 1. K is set per theme so the share we expect in a "typical
// heavy" week (title + description, ~250-400 unique headlines from the feeds
// above, of which roughly a quarter are business/economy) lands at ~0.6-0.75:
//
//   tension K=4  heavy share ~0.30 (an active war dominating world desks)
//                -> 0.70; 0.15 -> 0.45; 0.50 -> 0.86
//   grief   K=5  heavy share ~0.20 (famine, displacement, death tolls)
//                -> 0.63; 0.30 -> 0.78
//   strain  K=5  heavy share ~0.22 (oil shock, tariffs, layoffs; the three
//                business feeds supply most of it) -> 0.67
//   hope    K=6  heavy share ~0.17 (ceasefire talks, releases, recovery;
//                rarer and more specific vocabulary) -> 0.64
//   unrest  K=5  heavy share ~0.20 (elections, protests and courts are always
//                present, so the baseline is already ~0.08 -> 0.33) -> 0.63
//   nature  K=8  heavy share ~0.12 (a major storm or quake week; most weeks
//                sit at 0.03-0.05 -> 0.2-0.3) -> 0.62
//
// intensity = 1 - exp(-3 * share hitting any heavy theme): a typical week has
// about half its headlines touching one of them -> 0.78.
//
// These are estimates from the shape of these feeds, not measurements: check
// the first few real snapshots (themes[*].hits / headlineCount) and adjust.
// ---------------------------------------------------------------------------
export const K = { tension: 4, grief: 5, strain: 5, hope: 6, unrest: 5, nature: 8 };
export const INTENSITY_K = 3;

// ---------------------------------------------------------------------------
// Lexicons
//
// Terms are matched against lowercased, accent-folded word tokens. Anything
// that is not a letter or digit splits words, so "cease-fire" reads as
// "cease fire" and "Iran's" as "iran s".
//
//   word     that whole word, plus a plain plural (-s/-es) on a term's last
//            word: "missile" -> missile, missiles; "death toll" -> death tolls
//   stem*    any word starting with the stem: "strik*" -> strike, strikes,
//            striking, unless the word is in STEM_EXCLUSIONS. "strikers" is
//            excluded on purpose (football, not missiles).
//   a b*     a phrase: consecutive words, each written as above
//
// `mask` phrases are hidden from that theme only before matching: a "trade
// war" is not armed conflict and a "landslide victory" is not weather. When
// matches overlap, the longest wins, so "peace talks" is counted once as
// "peace talks" and not also as "peace". A headline can hit several themes.
// ---------------------------------------------------------------------------
export const LEXICON = {
  // Armed conflict and military escalation.
  tension: {
    terms: [
      "war", "warfare", "wartime", "warplane", "warship", "airstrike*", "air strike*", "strik*",
      "missile", "rocket fire", "rocket attack*", "fighter jet*", "troop*", "soldier*", "drone",
      "offensive", "bombard*", "bomb*", "kill*", "hostage", "invasion", "invad*", "militant",
      "militia", "shelling", "shelled", "artillery", "gunfire", "gunman", "gunmen", "clash*",
      "attack*", "raid", "ambush*", "explosion", "blast", "military", "army", "naval", "escalat*",
      "retaliat*", "insurgen*", "combat", "frontline", "front line", "battle*", "siege", "sniper",
      "warhead", "ballistic", "intercept*", "weapon*", "terror*", "incursion*", "rebel*", "annex*",
      "mobilis*", "mobiliz*",
    ],
    mask: [
      "trade war*", "price war*", "culture war*", "bidding war*", "tariff war*", "war of words",
      "war chest*", "strik* a deal", "strik* deal*", "general strike*", "strike action", "on strike",
      "workers strik*", "hunger strike*", "de escalat*", "heart attack*", "panic attack*",
      "bomb cyclone*",
    ],
  },
  // Humanitarian suffering and loss.
  grief: {
    terms: [
      "famine", "starv*", "hunger", "malnutrition", "malnourish*", "displac*", "refugee*",
      "asylum seeker*", "civilian*", "humanitarian", "aid", "aid worker*", "hospital*",
      "death toll", "dead", "death", "died", "dies", "mourn*", "funeral*", "grief", "griev*",
      "bereav*", "victim*", "casualt*", "wounded", "injur*", "orphan*", "massacre*", "genocide",
      "atrocit*", "suffering", "trauma*", "tents", "evacuat*", "flee*", "fled", "homeless*",
      "rubble", "cholera", "outbreak*", "epidemic", "food insecurity", "survivor*", "lives lost",
      "loss of life", "tragedy", "tragic", "children killed", "bodies found", "bodies recovered",
      "still missing", "heartbreak*", "unicef", "unrwa", "red cross", "red crescent",
      "medical supplies",
    ],
    mask: ["hunger strike*"],
  },
  // Economic stress.
  strain: {
    terms: [
      "oil price*", "crude", "brent", "barrel*", "inflation*", "recession*", "tariff*", "layoff*",
      "laid off", "job cut*", "job loss*", "redundanc*", "sanction*", "trade war*", "shortage*", "market* fall*",
      "market* fell", "stock* fall*", "stock* fell", "shares fall*", "shares fell", "sell off",
      "selloff*", "slump*", "plung*", "tumbl*", "gas price*", "petrol price*", "fuel price*",
      "energy price*", "energy bill*", "energy crisis", "cost of living", "price rise*",
      "price hike*", "rising prices", "strait of hormuz", "hormuz", "shipping disruption*",
      "supply chain*", "disrupt*", "rate hike*", "rate rise*", "raise* interest rate*",
      "interest rates rise", "debt", "default*", "deficit*", "bankrupt*", "insolven*",
      "downturn*", "stagflation", "unemployment", "jobless*", "volatil*", "market turmoil",
      "austerity", "bailout*", "economic crisis", "financial crisis",
    ],
    mask: [],
  },
  // Relief and repair.
  hope: {
    terms: [
      "ceasefire*", "cease fire", "truce*", "peace", "peace talk*", "peace deal*", "peace plan*",
      "peace process", "agreement*", "deal reached", "reach* a deal", "reach* deal*",
      "agree* a deal", "agree* deal*", "strik* a deal", "strik* deal*", "struck a deal",
      "breakthrough*", "hostage* released", "hostage* freed", "hostage release*",
      "prisoner* released", "prisoner release*", "prisoner swap*", "prisoner exchange*", "freed",
      "rescue*", "recover*", "rebuild*", "reconstruct*", "aid arriv*", "aid reach*",
      "aid deliver*", "reopen*", "eases", "eased", "easing", "de escalat*", "deescalat*",
      "negotiat*", "mediat*", "reconcil*", "hope*", "relief", "rebound*", "rate cut*",
      "cut* interest rate*", "inflation eas*", "inflation cool*", "stock* rall*", "market* rall*",
      "shares rall*", "humanitarian corridor*", "safe passage", "troop withdrawal*",
      "lift* sanction*", "sanctions lifted", "reunit*", "celebrat*",
    ],
    mask: [
      "ceasefire collaps*", "ceasefire violat*", "ceasefire breach*", "truce collaps*",
      "talks collaps*", "talks stall*", "talks fail*", "no deal", "without a deal", "hopes fade*",
      "hopes dashed", "bodies recovered", "recovered bodies",
    ],
  },
  // Political turbulence.
  unrest: {
    terms: [
      "protest*", "demonstrator*", "election*", "elected", "vote", "voting", "voter*",
      "referendum*", "ballot*", "poll", "coup", "crackdown*", "impeach*", "resign*",
      "parliament*", "court ruling*", "supreme court", "constitutional court", "sanctions vote",
      "riot*", "unrest", "turmoil", "uprising*", "dissent*", "dissident*", "opposition",
      "arrest*", "detain*", "jail*", "martial law", "state of emergency", "curfew*", "censor*",
      "authoritarian*", "dictator*", "no confidence", "confidence vote*", "political crisis",
      "scandal*", "corruption", "indict*", "walkout*", "general strike*", "strike action",
      "on strike", "workers strik*", "tear gas", "teargas", "water cannon*", "rubber bullet*",
      "polaris*", "polariz*", "shutdown*", "veto*", "deport*", "regime", "overthrow*",
    ],
    mask: [],
  },
  // Weather and natural disaster.
  nature: {
    terms: [
      "storm*", "flood*", "wildfire*", "bushfire*", "forest fire*", "earthquake*", "quake*",
      "tremor*", "aftershock*", "hurricane*", "typhoon*", "cyclone*", "tornado*", "heatwave*",
      "heat wave*", "extreme heat", "drought*", "landslide*", "mudslide*", "avalanche*",
      "tsunami*", "volcan*", "eruption*", "blizzard*", "snowstorm*", "rainstorm*",
      "thunderstorm*", "hailstorm*", "monsoon*", "torrential", "downpour*", "heavy rain*",
      "heavy snow*", "cold snap*", "extreme weather", "weather", "climate", "global warming",
      "el nino", "la nina", "natural disaster*", "sinkhole*", "sea level*", "gale", "deluge",
      "smog",
    ],
    mask: [
      "landslide victor*", "landslide win*", "by a landslide", "political storm*",
      "perfect storm", "storm of", "flood of",
    ],
  },
};

// The region the site's owner follows; `focus` is the share of headlines
// that mention it.
export const FOCUS_TERMS = [
  "gaza", "israel", "israeli", "palestinian", "west bank", "hamas", "iran", "iranian", "tehran",
  "hormuz", "persian gulf", "lebanon", "lebanese", "beirut", "hezbollah", "houthi", "red sea",
  "jerusalem", "rafah",
];

// Words a stem must never match: they start like a theme word but mean
// something else.
export const STEM_EXCLUSIONS = new Set([
  "striker", "strikers", "bombshell", "bombshells", "bombastic", "escalator", "escalators",
  "battleground", "battlegrounds", "trooping", "annexe", "annexes", "hospitality", "grievance",
  "grievances", "fleet", "fleets", "stockholm", "stockpile", "stockpiles", "stockpiled",
  "stockpiling", "marketing", "tumblr", "dealer", "dealers", "dealership", "dealerships",
  "hopeless", "hopelessly", "hopelessness", "protestant", "protestants", "protestantism",
  "stormont", "storming", "stormed", "floodlight", "floodlights", "floodlit", "floodgate",
  "floodgates", "quaker", "quakers",
]);

// ---------------------------------------------------------------------------
// Feed parsing
// ---------------------------------------------------------------------------

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ensp: " ", emsp: " ",
  thinsp: " ", shy: "", zwj: "", zwnj: "", ndash: "–", mdash: "—", lsquo: "‘",
  rsquo: "’", sbquo: "‚", ldquo: "“", rdquo: "”", bdquo: "„",
  hellip: "…", middot: "·", bull: "•", laquo: "«", raquo: "»",
  prime: "′", copy: "©", reg: "®", trade: "™", deg: "°",
  times: "×", divide: "÷", minus: "−", euro: "€", pound: "£",
  yen: "¥", cent: "¢", aacute: "á", agrave: "à", acirc: "â",
  atilde: "ã", auml: "ä", aring: "å", aelig: "æ", ccedil: "ç",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", iacute: "í",
  igrave: "ì", icirc: "î", iuml: "ï", ntilde: "ñ", oacute: "ó",
  ograve: "ò", ocirc: "ô", otilde: "õ", ouml: "ö", oslash: "ø",
  uacute: "ú", ugrave: "ù", ucirc: "û", uuml: "ü", yacute: "ý",
  yuml: "ÿ", szlig: "ß",
};

function codePoint(n) {
  const valid = Number.isInteger(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff);
  return valid ? String.fromCodePoint(n) : " ";
}

/** Decodes named (common HTML set) and numeric character references; unknown names stay as-is. */
export function decodeEntities(text) {
  return String(text ?? "").replace(/&(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]{1,31});/gi, (match, ref) => {
    if (ref[0] === "#") {
      const hex = ref[1] === "x" || ref[1] === "X";
      return codePoint(parseInt(ref.slice(hex ? 2 : 1), hex ? 16 : 10));
    }
    return NAMED_ENTITIES[ref] ?? NAMED_ENTITIES[ref.toLowerCase()] ?? match;
  });
}

/** Replaces HTML tags (and script/style blocks and comments) with spaces. */
export function stripTags(html) {
  return String(html ?? "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\/?[a-z!][^>]*>/gi, " ");
}

/**
 * Turns the raw inner XML of an element into plain text: CDATA sections are
 * taken verbatim, everything else is XML-unescaped; the result (which is
 * often HTML, escaped or in CDATA) is then stripped of tags, HTML-unescaped
 * and whitespace-collapsed.
 */
export function cleanText(raw) {
  if (!raw) return "";
  let xml = "";
  let last = 0;
  const cdata = /<!\[CDATA\[([\s\S]*?)\]\]>/g;
  for (let match; (match = cdata.exec(raw)); last = cdata.lastIndex) {
    xml += decodeEntities(raw.slice(last, match.index)) + match[1];
  }
  xml += decodeEntities(raw.slice(last));
  return decodeEntities(stripTags(xml)).replace(/\s+/g, " ").trim();
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Raw inner XML of the first direct-name match among `names` (unprefixed
// names do not match namespaced tags: "title" ignores <media:title>).
function firstElement(block, names) {
  for (const name of names) {
    const tag = escapeRegExp(name);
    const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</${tag}\\s*>)`, "i"));
    if (match) return match[1] ?? "";
  }
  return undefined;
}

/** Parses a date string (RFC 822 or ISO 8601); null when missing or unparseable. */
export function parseDate(text) {
  if (!text) return null;
  const time = Date.parse(text.trim());
  return Number.isNaN(time) ? null : new Date(time);
}

/**
 * Extracts items from an RSS 2.0/1.0 (`<item>`) or Atom (`<entry>`) document.
 * Returns [{ title, description, published: Date | null }]; items without a
 * title are skipped.
 */
export function parseFeed(xml) {
  const items = [];
  const blocks = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  for (const [, , block] of String(xml ?? "").matchAll(blocks)) {
    const title = cleanText(firstElement(block, ["title"]));
    if (!title) continue;
    items.push({
      title,
      description: cleanText(firstElement(block, ["description", "summary"])),
      published: parseDate(cleanText(firstElement(block, ["pubDate", "published", "updated", "dc:date"]))),
    });
  }
  return items;
}

// ---------------------------------------------------------------------------
// Headlines
// ---------------------------------------------------------------------------

/** Lowercased, accent-folded word tokens. */
export function tokenize(text) {
  return String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** De-duplication key for a title: case, accents and punctuation ignored. */
export function normalizeTitle(title) {
  return tokenize(title).join(" ");
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Keeps items published within `windowDays` of `now` (items with no or an
 * unparseable date are kept) and de-duplicates by normalised title across
 * feeds, first feed wins.
 *
 * @param {{ name: string, items: ReturnType<typeof parseFeed> }[]} feeds feeds that were read
 * @returns {{ headlines: { title: string, description: string }[], sources: { name: string, items: number }[] }}
 *   `sources[].items` counts a feed's in-window items before cross-feed de-duplication.
 */
export function collectHeadlines(feeds, now, windowDays = WINDOW_DAYS) {
  const cutoff = now.getTime() - windowDays * DAY_MS;
  const seen = new Set();
  const headlines = [];
  const sources = [];
  for (const feed of feeds) {
    let items = 0;
    for (const item of feed.items) {
      if (item.published && item.published.getTime() < cutoff) continue;
      items++;
      const key = normalizeTitle(item.title);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      headlines.push({ title: item.title, description: item.description ?? "" });
    }
    sources.push({ name: feed.name, items });
  }
  return { headlines, sources };
}

// ---------------------------------------------------------------------------
// Matching and scoring
// ---------------------------------------------------------------------------

function compileTerm(term) {
  const words = term.trim().toLowerCase().split(/\s+/);
  return {
    term,
    parts: words.map((word, i) =>
      word.endsWith("*") ? { stem: word.slice(0, -1) } : { word, plural: i === words.length - 1 },
    ),
  };
}

function partMatches(part, token) {
  if (part.stem !== undefined) return token.startsWith(part.stem) && !STEM_EXCLUSIONS.has(token);
  return token === part.word || (part.plural && (token === `${part.word}s` || token === `${part.word}es`));
}

// [start, end) token spans where `compiled` matches, avoiding masked tokens.
function spans(compiled, tokens, masked) {
  const found = [];
  const length = compiled.parts.length;
  next: for (let start = 0; start + length <= tokens.length; start++) {
    for (let j = 0; j < length; j++) {
      if (masked?.[start + j] || !partMatches(compiled.parts[j], tokens[start + j])) continue next;
    }
    found.push([start, start + length]);
  }
  return found;
}

/** Compiles a list of terms (and optional mask phrases) for matchTerms. */
export function compileTerms(terms, mask = []) {
  return { terms: terms.map(compileTerm), mask: mask.map(compileTerm) };
}

/**
 * Matches compiled terms against tokens. Returns Map(term -> matched words),
 * one entry per term however often it occurs; overlapping matches keep the
 * longest (ties go to the term listed first).
 */
export function matchTerms(compiled, tokens) {
  const masked = new Uint8Array(tokens.length);
  for (const phrase of compiled.mask) {
    for (const [start, end] of spans(phrase, tokens)) masked.fill(1, start, end);
  }
  const candidates = [];
  compiled.terms.forEach((term, order) => {
    for (const [start, end] of spans(term, tokens, masked)) candidates.push({ term, start, end, order });
  });
  candidates.sort((a, b) => b.end - b.start - (a.end - a.start) || a.order - b.order || a.start - b.start);
  const taken = new Uint8Array(tokens.length);
  const matched = new Map();
  for (const { term, start, end } of candidates) {
    if (taken.subarray(start, end).some(Boolean)) continue;
    taken.fill(1, start, end);
    if (!matched.has(term.term)) matched.set(term.term, tokens.slice(start, end).join(" "));
  }
  return matched;
}

const COMPILED_THEMES = Object.fromEntries(
  THEMES.map(theme => [theme, compileTerms(LEXICON[theme].terms, LEXICON[theme].mask)]),
);
const COMPILED_FOCUS = compileTerms(FOCUS_TERMS);

/** Theme names a piece of text hits, with the terms that matched. */
export function matchThemes(text) {
  const tokens = tokenize(text);
  const result = {};
  for (const theme of THEMES) {
    const matched = matchTerms(COMPILED_THEMES[theme], tokens);
    if (matched.size) result[theme] = matched;
  }
  return result;
}

/** Whether text mentions the followed region. */
export function mentionsFocus(text) {
  return matchTerms(COMPILED_FOCUS, tokenize(text)).size > 0;
}

export function round3(value) {
  return Math.round(value * 1000) / 1000 + 0; // + 0 turns -0 into 0
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** 1 - exp(-share * k), clamped to [0, 1] and rounded to 3 decimals. */
export function saturate(share, k) {
  return round3(clamp(1 - Math.exp(-share * k), 0, 1));
}

function increment(map, key, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by);
}

// A term's display label: the term itself, or for stems the most frequent
// words it matched ("strik*" -> "strikes").
function label(term, surfaces) {
  if (!term.includes("*")) return term;
  return [...surfaces.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
}

/**
 * Scores headlines ({ title, description }) into mood, focus, intensity and
 * per-theme hits/top terms. Top terms count headlines, not occurrences.
 */
export function scoreHeadlines(headlines, topCount = 6) {
  const headlineCount = headlines.length;
  const share = hits => (headlineCount ? hits / headlineCount : 0);
  const perTheme = Object.fromEntries(
    THEMES.map(theme => [theme, { hits: 0, matches: [], surfaces: new Map() }]),
  );
  let focusHits = 0;
  let heavyHits = 0;

  for (const { title, description } of headlines) {
    const text = `${title} ${description ?? ""}`;
    const themes = matchThemes(text);
    for (const [theme, matched] of Object.entries(themes)) {
      const acc = perTheme[theme];
      acc.hits++;
      acc.matches.push([...matched.keys()]);
      for (const [term, surface] of matched) {
        if (!acc.surfaces.has(term)) acc.surfaces.set(term, new Map());
        increment(acc.surfaces.get(term), surface);
      }
    }
    if (HEAVY_THEMES.some(theme => theme in themes)) heavyHits++;
    if (mentionsFocus(text)) focusHits++;
  }

  const mood = {};
  const themes = {};
  for (const theme of THEMES) {
    const { hits, matches, surfaces } = perTheme[theme];
    const labels = new Map([...surfaces].map(([term, forms]) => [term, label(term, forms)]));
    const counts = new Map();
    for (const terms of matches) {
      for (const name of new Set(terms.map(term => labels.get(term)))) increment(counts, name);
    }
    const top = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, topCount);
    mood[theme] = saturate(share(hits), K[theme]);
    themes[theme] = { hits, top };
  }

  return {
    headlineCount,
    mood,
    focus: round3(share(focusHits)),
    intensity: saturate(share(heavyHits), INTENSITY_K),
    themes,
  };
}

// ---------------------------------------------------------------------------
// Snapshots and the index
// ---------------------------------------------------------------------------

/** The Monday (UTC, YYYY-MM-DD) of the week containing `date`. */
export function weekOf(date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

/** mean(tension, grief, strain, unrest) of a mood object. */
export function heaviness(mood) {
  return HEAVY_THEMES.reduce((sum, theme) => sum + (Number(mood?.[theme]) || 0), 0) / HEAVY_THEMES.length;
}

/** Heaviness of the most recent week in the index before `week`, or 0. */
export function previousHeavy(index, week) {
  let previous;
  for (const entry of index?.weeks ?? []) {
    if (entry.week < week && (!previous || entry.week > previous.week)) previous = entry;
  }
  return previous ? heaviness(previous.mood) : 0;
}

/**
 * Builds the week's snapshot. Only aggregates are kept: no headline text,
 * descriptions or links.
 */
export function buildSnapshot({ now, sources, headlines, index }) {
  const week = weekOf(now);
  const { headlineCount, mood, focus, intensity, themes } = scoreHeadlines(headlines);
  return {
    version: 1,
    week,
    generatedAt: now.toISOString(),
    headlineCount,
    sources: sources.map(({ name, items }) => ({ name, items })),
    mood,
    focus,
    intensity,
    momentum: round3(clamp(heaviness(mood) - previousHeavy(index, week), -1, 1)),
    themes,
  };
}

export function emptyIndex() {
  return { version: 1, weeks: [] };
}

const WEEK_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Parses index.json text; throws on anything that is not a valid index. */
export function parseIndex(text) {
  const data = JSON.parse(text);
  const valid =
    data && typeof data === "object" && Array.isArray(data.weeks) &&
    data.weeks.every(entry => entry && WEEK_PATTERN.test(entry.week) && entry.mood && typeof entry.mood === "object");
  if (!valid) throw new Error("not a world index ({ version, weeks: [{ week, mood, ... }] })");
  return data;
}

/** The index entry for a snapshot. */
export function indexEntry(snapshot) {
  const { week, mood, focus, intensity, momentum } = snapshot;
  return { week, mood: { ...mood }, focus, intensity, momentum };
}

/**
 * Returns a new index with the snapshot's week added, replacing any entry
 * for the same week (so re-running a week is idempotent), sorted by week.
 */
export function updateIndex(index, snapshot) {
  const weeks = (index?.weeks ?? []).filter(entry => entry.week !== snapshot.week);
  weeks.push(indexEntry(snapshot));
  weeks.sort((a, b) => (a.week < b.week ? -1 : a.week > b.week ? 1 : 0));
  return { version: 1, weeks };
}

/** 2-space JSON with a trailing newline; [term, count] pairs stay on one line. */
export function formatJson(value) {
  return (
    JSON.stringify(value, null, 2).replace(
      /\[\n\s*("(?:[^"\\\n]|\\.)*"),\n\s*(-?\d+(?:\.\d+)?)\n\s*\]/g,
      "[$1, $2]",
    ) + "\n"
  );
}
