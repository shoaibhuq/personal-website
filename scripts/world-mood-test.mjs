// Tests for the weekly world-mood snapshot: node --test "scripts/*-test.mjs"
//
// Named *-test.mjs rather than *.test.mjs so Jest (npm test, which also runs
// in the Vercel build) does not try to collect it.
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as mood from "./world-mood.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CLI = path.join(HERE, "world-snapshot.mjs");
const FIXTURES = ["rss-world.xml", "rss-business.xml", "atom-region.xml", "rss-mixed.xml"];
const NOW = new Date("2026-12-14T06:00:00Z");

const fixture = file => readFileSync(path.join(HERE, "__fixtures__", file), "utf8");
const fixtureFeeds = () => FIXTURES.map(file => ({ name: file, items: mood.parseFeed(fixture(file)) }));
const titlesOf = headlines => headlines.map(headline => headline.title);
const themesOf = text => Object.keys(mood.matchThemes(text));
const termsOf = (text, theme) => [...(mood.matchThemes(text)[theme]?.keys() ?? [])];

function fixtureSnapshot(index = mood.emptyIndex()) {
  const { headlines, sources } = mood.collectHeadlines(fixtureFeeds(), NOW);
  return mood.buildSnapshot({ now: NOW, sources, headlines, index });
}

const weekEntry = (week, heavy) => ({
  week,
  mood: { tension: heavy, grief: heavy, strain: heavy, hope: 0.1, unrest: heavy, nature: 0.1 },
  focus: 0.2,
  intensity: 0.5,
  momentum: 0,
});

describe("text cleaning", () => {
  test("decodes named, decimal and hex entities", () => {
    assert.equal(
      mood.decodeEntities("A &amp; B &lt;i&gt; &quot;q&quot; it&#39;s &#8217; &#x2014; caf&eacute;&nbsp;x"),
      'A & B <i> "q" it\'s ’ — café x',
    );
    assert.equal(mood.decodeEntities("&bogus; &#xD800; &AMP;"), "&bogus;   &");
  });

  test("unwraps CDATA, strips tags and collapses whitespace", () => {
    assert.equal(mood.cleanText("<![CDATA[<p>Hello <b>world</b> &amp; more</p>]]>"), "Hello world & more");
    assert.equal(mood.cleanText("&lt;p&gt;Escaped &lt;em&gt;html&lt;/em&gt;&lt;/p&gt;"), "Escaped html");
    assert.equal(mood.cleanText("a &amp;amp; b <![CDATA[ & c ]]>\n\n  d"), "a & b & c d");
    assert.equal(mood.cleanText("<script>alert(1)</script>Text<!-- note -->"), "Text");
    assert.equal(mood.cleanText(undefined), "");
  });
});

describe("parseFeed", () => {
  test("reads RSS 2.0 items: CDATA, entities, HTML descriptions, dates", () => {
    const items = mood.parseFeed(fixture("rss-world.xml"));
    assert.equal(items.length, 20);
    assert.deepEqual(items[0], {
      title: "Ceasefire talks resume as aid convoys wait at the border",
      description: "Negotiators met for a third day & agreed to keep talking.",
      published: new Date("2026-12-13T09:00:00Z"),
    });
    assert.equal(items[1].title, "Earthquake shakes coastal province – rescue teams search rubble");
    assert.equal(items[1].published.toISOString(), "2026-12-12T14:30:00.000Z");
    assert.match(items[2].description, /^Artillery fire fell silent on Thursday, residents said/);
    assert.doesNotMatch(items[2].description, /[<>]|href/);
    const byTitle = Object.fromEntries(items.map(item => [item.title, item]));
    assert.equal(byTitle["Volunteers rebuild school damaged in storm"].published, null);
    assert.equal(byTitle["Court ruling on press freedom expected next week"].published, null);
    assert.ok(byTitle["Football club strikers sign new contracts"], "<title> wins over <media:title>");
    assert.ok(!items.some(item => /Media title/.test(item.title)));
    const roadmap = byTitle['Leaders\' "roadmap" for reconstruction & recovery unveiled'];
    assert.equal(roadmap.description, "Café owners welcomed the plan — cautiously.");
    assert.ok(!items.some(item => item.title === "Fixture World Desk"), "channel title is not an item");
  });

  test("reads Atom entries: escaped HTML titles, summaries, published/updated", () => {
    const entries = mood.parseFeed(fixture("atom-region.xml"));
    assert.equal(entries.length, 15);
    assert.equal(entries[0].title, "Israeli and Palestinian negotiators meet for new round");
    assert.equal(entries[0].description, "Both delegations described the session as constructive .");
    assert.equal(entries[0].published.toISOString(), "2026-12-13T08:00:00.000Z", "published beats updated");
    assert.equal(entries[1].title, "Strikes on Lebanon’s south kill four");
    assert.equal(entries[2].published.toISOString(), "2026-12-11T04:30:00.000Z", "offsets are honoured");
    const truce = entries.find(entry => entry.title.startsWith("Truce holds"));
    assert.equal(truce.published.toISOString(), "2026-12-10T10:00:00.000Z", "falls back to updated");
  });

  test("reads dc:date, RSS 1.0 items and self-closing or missing titles", () => {
    const mixed = mood.parseFeed(fixture("rss-mixed.xml"));
    assert.equal(mixed.at(-1).published.toISOString(), "2026-12-09T12:00:00.000Z");
    const xml = `<rdf:RDF><item rdf:about="x"><title>One</title><dc:date>2026-12-10</dc:date></item>
      <item><title/><description>untitled</description></item><item><description>no title</description></item></rdf:RDF>`;
    assert.deepEqual(mood.parseFeed(xml), [
      { title: "One", description: "", published: new Date("2026-12-10T00:00:00Z") },
    ]);
    assert.deepEqual(mood.parseFeed("<html><body>Consent page</body></html>"), []);
    assert.deepEqual(mood.parseFeed(""), []);
  });
});

describe("collectHeadlines", () => {
  test("keeps the last 8 days plus undated items and drops older ones", () => {
    const { headlines } = mood.collectHeadlines(fixtureFeeds(), NOW);
    const titles = titlesOf(headlines);
    for (const old of ["Old summit communique published", "Archive story about a harbour festival", "Quarterly results roundup", "Old analysis piece"]) {
      assert.ok(!titles.includes(old), `${old} is outside the window`);
    }
    assert.ok(titles.includes("Volunteers rebuild school damaged in storm"), "no date: kept");
    assert.ok(titles.includes("Court ruling on press freedom expected next week"), "bad date: kept");
  });

  test("window edge: 8 days ago is kept, a minute earlier is not", () => {
    const at = ms => ({ title: `t${ms}`, description: "", published: new Date(NOW.getTime() - ms) });
    const eightDays = 8 * 24 * 60 * 60 * 1000;
    const feeds = [{ name: "f", items: [at(eightDays), at(eightDays + 60_000), at(-3_600_000)] }];
    assert.deepEqual(titlesOf(mood.collectHeadlines(feeds, NOW).headlines), [`t${eightDays}`, "t-3600000"]);
  });

  test("de-duplicates by normalised title across feeds, first feed wins", () => {
    const { headlines, sources } = mood.collectHeadlines(fixtureFeeds(), NOW);
    assert.equal(headlines.length, 55);
    assert.deepEqual(sources, [
      { name: "rss-world.xml", items: 18 },
      { name: "rss-business.xml", items: 16 },
      { name: "atom-region.xml", items: 14 },
      { name: "rss-mixed.xml", items: 10 },
    ]);
    const keys = headlines.map(headline => mood.normalizeTitle(headline.title));
    assert.equal(new Set(keys).size, keys.length);
    assert.ok(titlesOf(headlines).includes("Ceasefire talks resume as aid convoys wait at the border"));
    assert.ok(!titlesOf(headlines).includes("Ceasefire Talks Resume As Aid Convoys Wait At The Border!"));
    assert.equal(mood.normalizeTitle("  Floods displace   thousands in river delta.  "), "floods displace thousands in river delta");
    assert.equal(mood.normalizeTitle("Café ‘re-opens’"), "cafe re opens");
  });
});

describe("matching", () => {
  test("stems match word starts: strike, strikes, striking but not strikers", () => {
    for (const text of ["Strike on depot", "Overnight strikes", "Striking a convoy", "Air-strikes resume"]) {
      assert.ok(themesOf(text).includes("tension"), text);
    }
    // Deliberate: "striker(s)" is football, so it is in STEM_EXCLUSIONS.
    assert.deepEqual(themesOf("Club strikers and a striker sign"), []);
    assert.deepEqual(termsOf("Airstrikes and missiles", "tension").sort(), ["airstrike*", "missile"]);
  });

  test("words match whole words plus a plain plural", () => {
    assert.deepEqual(termsOf("Two wars", "tension"), ["war"]);
    assert.deepEqual(themesOf("Warning issued; award in Warsaw"), []);
    assert.deepEqual(termsOf("Missiles fired", "tension"), ["missile"]);
    assert.deepEqual(termsOf("Dead and dying", "grief"), ["dead"]);
    assert.deepEqual(themesOf("A deadline looms"), []);
  });

  test("phrases match across spaces, hyphens and punctuation", () => {
    assert.deepEqual(termsOf("Death tolls rise", "grief"), ["death toll"]);
    assert.deepEqual(termsOf("Cease-fire holds", "hope"), ["cease fire"]);
    assert.deepEqual(termsOf("Tankers avoid the Strait of Hormuz", "strain"), ["strait of hormuz"]);
    assert.deepEqual(termsOf("Oil prices jump", "strain"), ["oil price*"]);
    assert.deepEqual(termsOf("Évacuations continue", "grief"), ["evacuat*"], "accents fold");
  });

  test("masks hide phrases from one theme only", () => {
    assert.deepEqual(themesOf("Trade war fears"), ["strain"]);
    assert.deepEqual(themesOf("Landslide victory for incumbent"), []);
    assert.ok(themesOf("Landslide buries village road").includes("nature"));
    assert.ok(!themesOf("Ceasefire collapses").includes("hope"));
    assert.deepEqual(themesOf("Workers strike over pay"), ["unrest"]);
    assert.ok(!themesOf("Bomb cyclone hits coast").includes("tension"));
    assert.ok(themesOf("Bomb cyclone hits coast").includes("nature"));
  });

  test("overlapping matches keep the longest", () => {
    assert.deepEqual(termsOf("Peace talks resume", "hope"), ["peace talk*"]);
    assert.deepEqual(termsOf("Peace returns", "hope"), ["peace"]);
    assert.deepEqual(termsOf("Strait of Hormuz and Hormuz again", "strain").sort(), ["hormuz", "strait of hormuz"]);
  });

  test("focus finds the followed region", () => {
    for (const text of ["Gaza crossing", "Iran's exports", "Red Sea shipping", "Israelis and Palestinians", "Houthis", "Persian Gulf"]) {
      assert.ok(mood.mentionsFocus(text), text);
    }
    for (const text of ["Iraqi elections", "Red wine sales", "Gulf of Mexico storms"]) {
      assert.ok(!mood.mentionsFocus(text), text);
    }
  });

  test("lexicons are well formed, 25-60 terms per theme", () => {
    for (const theme of mood.THEMES) {
      const { terms, mask } = mood.LEXICON[theme];
      assert.ok(terms.length >= 25 && terms.length <= 60, `${theme}: ${terms.length} terms`);
      assert.equal(new Set(terms).size, terms.length, `${theme}: duplicate terms`);
      for (const term of [...terms, ...mask]) assert.match(term, /^[a-z0-9]+\*?( [a-z0-9]+\*?)*$/, term);
    }
    assert.deepEqual(Object.keys(mood.K), mood.THEMES);
  });
});

describe("scoring", () => {
  test("scores stay in [0, 1] with 3 decimals", () => {
    const check = scored => {
      for (const value of [...Object.values(scored.mood), scored.focus, scored.intensity]) {
        assert.ok(value >= 0 && value <= 1, String(value));
        assert.equal(value, Math.round(value * 1000) / 1000);
      }
    };
    const empty = mood.scoreHeadlines([]);
    assert.deepEqual(empty.mood, { tension: 0, grief: 0, strain: 0, hope: 0, unrest: 0, nature: 0 });
    assert.equal(empty.focus, 0);
    assert.equal(empty.intensity, 0);
    check(empty);
    const saturated = mood.scoreHeadlines(
      Array.from({ length: 50 }, (_, i) => ({ title: `War ${i} famine oil prices ceasefire protest flood gaza`, description: "" })),
    );
    check(saturated);
    assert.equal(saturated.mood.tension, mood.saturate(1, mood.K.tension));
    assert.equal(saturated.focus, 1);
    check(mood.scoreHeadlines(mood.collectHeadlines(fixtureFeeds(), NOW).headlines));
  });

  test("score = 1 - exp(-share * K)", () => {
    assert.equal(mood.saturate(0.3, 4), 0.699);
    assert.equal(mood.saturate(0, 4), 0);
    assert.equal(mood.saturate(5, 8), 1);
    const snapshot = fixtureSnapshot();
    for (const theme of mood.THEMES) {
      const share = snapshot.themes[theme].hits / snapshot.headlineCount;
      assert.equal(snapshot.mood[theme], mood.saturate(share, mood.K[theme]), theme);
    }
  });

  test("top terms: at most 6, counted once per headline, sorted by count", () => {
    const headlines = [
      { title: "Strikes and more strikes", description: "strike after strike" },
      { title: "Strikes hit port", description: "" },
      { title: "Missile strike", description: "" },
    ];
    const { themes } = mood.scoreHeadlines(headlines);
    assert.equal(themes.tension.hits, 3);
    assert.deepEqual(themes.tension.top, [["strikes", 3], ["missile", 1]]);
    for (const { top } of Object.values(fixtureSnapshot().themes)) {
      assert.ok(top.length <= 6);
      for (let i = 1; i < top.length; i++) assert.ok(top[i - 1][1] >= top[i][1]);
    }
  });
});

describe("weeks, momentum and the index", () => {
  test("week is the UTC Monday of the run's week", () => {
    assert.equal(mood.weekOf(new Date("2026-12-14T06:00:00Z")), "2026-12-14");
    assert.equal(mood.weekOf(new Date("2026-12-14T00:00:00Z")), "2026-12-14");
    assert.equal(mood.weekOf(new Date("2026-12-20T23:59:59Z")), "2026-12-14");
    assert.equal(mood.weekOf(new Date("2026-12-13T23:59:59Z")), "2026-12-07");
    assert.equal(mood.weekOf(new Date("2027-01-01T12:00:00Z")), "2026-12-28");
  });

  test("momentum compares with the most recent earlier week", () => {
    const first = fixtureSnapshot();
    const heavy = mood.heaviness(first.mood);
    assert.equal(first.momentum, mood.round3(heavy), "no earlier week: previous heaviness is 0");

    const index = { version: 1, weeks: [weekEntry("2026-11-30", 0.9), weekEntry("2026-12-07", 0.2), weekEntry("2026-12-14", 0.99), weekEntry("2026-12-21", 0.99)] };
    assert.equal(mood.previousHeavy(index, "2026-12-14"), 0.2);
    assert.equal(fixtureSnapshot(index).momentum, mood.round3(heavy - 0.2));
    const calmer = { version: 1, weeks: [weekEntry("2026-12-07", 0.95)] };
    assert.equal(fixtureSnapshot(calmer).momentum, mood.round3(heavy - 0.95));
    assert.ok(fixtureSnapshot(calmer).momentum < 0);
  });

  test("updateIndex replaces the same week, sorts, and is idempotent", () => {
    const snapshot = fixtureSnapshot();
    const before = { version: 1, weeks: [weekEntry("2026-12-21", 0.5), weekEntry("2026-12-14", 0.1), weekEntry("2026-11-30", 0.4)] };
    const copy = structuredClone(before);
    const once = mood.updateIndex(before, snapshot);
    assert.deepEqual(before, copy, "input is not mutated");
    assert.deepEqual(once.weeks.map(entry => entry.week), ["2026-11-30", "2026-12-14", "2026-12-21"]);
    assert.deepEqual(once.weeks[1], {
      week: "2026-12-14",
      mood: snapshot.mood,
      focus: snapshot.focus,
      intensity: snapshot.intensity,
      momentum: snapshot.momentum,
    });
    assert.deepEqual(mood.updateIndex(once, snapshot), once);
    assert.deepEqual(mood.updateIndex(mood.emptyIndex(), snapshot).weeks.length, 1);
  });

  test("parseIndex accepts the committed index and rejects junk", () => {
    const committed = readFileSync(path.join(HERE, "..", "public", "world", "index.json"), "utf8");
    const index = mood.parseIndex(committed);
    for (const entry of index.weeks) {
      const file = path.join(HERE, "..", "public", "world", `${entry.week}.json`);
      const snapshot = JSON.parse(readFileSync(file, "utf8"));
      assert.deepEqual(mood.updateIndex(mood.emptyIndex(), snapshot).weeks, [entry]);
    }
    assert.throws(() => mood.parseIndex("{"));
    assert.throws(() => mood.parseIndex('{"version":1}'));
    assert.throws(() => mood.parseIndex('{"version":1,"weeks":[{"week":"last week","mood":{}}]}'));
  });
});

describe("snapshot output", () => {
  test("matches the schema the front end reads", () => {
    const snapshot = fixtureSnapshot();
    assert.deepEqual(Object.keys(snapshot), [
      "version", "week", "generatedAt", "headlineCount", "sources", "mood", "focus", "intensity", "momentum", "themes",
    ]);
    assert.equal(snapshot.version, 1);
    assert.equal(snapshot.week, "2026-12-14");
    assert.equal(snapshot.generatedAt, "2026-12-14T06:00:00.000Z");
    assert.equal(snapshot.headlineCount, 55);
    assert.deepEqual(Object.keys(snapshot.mood), mood.THEMES);
    assert.deepEqual(Object.keys(snapshot.themes), mood.THEMES);
    for (const source of snapshot.sources) assert.deepEqual(Object.keys(source), ["name", "items"]);
    for (const { hits, top } of Object.values(snapshot.themes)) {
      assert.ok(Number.isInteger(hits));
      for (const [term, count] of top) {
        assert.equal(typeof term, "string");
        assert.ok(Number.isInteger(count) && count > 0);
      }
    }
    assert.ok(snapshot.momentum >= -1 && snapshot.momentum <= 1);
  });

  test("never contains headline text, descriptions or links", () => {
    const json = mood.formatJson(fixtureSnapshot()).toLowerCase();
    for (const item of fixtureFeeds().flatMap(feed => feed.items)) {
      assert.ok(!json.includes(item.title.toLowerCase()), item.title);
      if (item.description) assert.ok(!json.includes(item.description.toLowerCase()), item.description);
      // No run of four consecutive title words either.
      const words = mood.tokenize(item.title);
      for (let i = 0; i + 4 <= words.length; i++) {
        assert.ok(!json.includes(words.slice(i, i + 4).join(" ")), item.title);
      }
    }
    assert.doesNotMatch(json, /https?:|www\.|example\.com|<|&/);
  });

  test("formatJson: 2-space indent, trailing newline, one-line term pairs", () => {
    const text = mood.formatJson({ a: { top: [["air strikes", 3], ["war", 1]] }, b: [1, 2] });
    assert.equal(text, '{\n  "a": {\n    "top": [\n      ["air strikes", 3],\n      ["war", 1]\n    ]\n  },\n  "b": [\n    1,\n    2\n  ]\n}\n');
    const snapshot = fixtureSnapshot();
    assert.deepEqual(JSON.parse(mood.formatJson(snapshot)), snapshot);
  });
});

describe("world-snapshot CLI", () => {
  const temps = [];
  after(() => Promise.all(temps.map(dir => rm(dir, { recursive: true, force: true }))));

  async function tempDir() {
    const dir = await mkdtemp(path.join(os.tmpdir(), "world-snapshot-"));
    temps.push(dir);
    return dir;
  }

  async function feedsFile(dir, files) {
    const list = files.map((file, i) => ({ name: `Fixture ${i + 1}`, file: path.join(HERE, "__fixtures__", file) }));
    const file = path.join(dir, "feeds.json");
    await writeFile(file, JSON.stringify(list));
    return file;
  }

  function run(args, env = {}) {
    const base = { ...process.env };
    delete base.GITHUB_OUTPUT;
    delete base.WORLD_FEEDS_FILE;
    return new Promise(resolve => {
      execFile(process.execPath, [CLI, ...args], { env: { ...base, ...env }, timeout: 60_000 }, (error, stdout, stderr) => {
        resolve({ code: error ? error.code : 0, stdout, stderr });
      });
    });
  }

  const files = async dir => (await readdir(dir).catch(() => [])).sort();

  test("writes the week file and index; re-running the week is idempotent", async () => {
    const dir = await tempDir();
    const out = path.join(dir, "world");
    const feeds = await feedsFile(dir, [...FIXTURES, "missing.xml"]);
    const githubOutput = path.join(dir, "github-output");
    const args = ["--feeds", feeds, "--out", out, "--now", "2026-12-14T06:00:00Z"];

    const first = await run(args, { GITHUB_OUTPUT: githubOutput });
    assert.equal(first.code, 0, first.stderr);
    assert.match(first.stderr, /warning: Fixture 5: .*ENOENT/);
    assert.match(first.stdout, /week of 2026-12-14/);
    assert.match(first.stdout, /feeds: 4\/5 ok \(failed: Fixture 5\)/);
    assert.deepEqual(await files(out), ["2026-12-14.json", "index.json"]);
    assert.equal(await readFile(githubOutput, "utf8"), "week=2026-12-14\n");

    const weekText = await readFile(path.join(out, "2026-12-14.json"), "utf8");
    const indexText = await readFile(path.join(out, "index.json"), "utf8");
    const written = JSON.parse(weekText);
    const expected = fixtureSnapshot();
    assert.deepEqual(written.sources.map(source => source.items), expected.sources.map(source => source.items));
    assert.deepEqual({ ...written, sources: [] }, { ...expected, sources: [] });
    assert.deepEqual(JSON.parse(indexText), mood.updateIndex(mood.emptyIndex(), written));
    assert.ok(weekText.endsWith("}\n") && indexText.endsWith("}\n"));

    const second = await run(args);
    assert.equal(second.code, 0, second.stderr);
    assert.equal(await readFile(path.join(out, "2026-12-14.json"), "utf8"), weekText);
    assert.equal(await readFile(path.join(out, "index.json"), "utf8"), indexText);
    assert.deepEqual(await files(out), ["2026-12-14.json", "index.json"], "no temp files left behind");
  });

  test("--dry-run prints the snapshot and writes nothing", async () => {
    const dir = await tempDir();
    const out = path.join(dir, "world");
    const result = await run(["--dry-run", "--feeds", await feedsFile(dir, FIXTURES), "--out", out, "--now", "2026-12-14T06:00:00Z"]);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout.slice(0, result.stdout.indexOf("\n}\n") + 3)).week, "2026-12-14");
    assert.match(result.stdout, /dry run: nothing written/);
    assert.deepEqual(await files(out), []);
  });

  test("exits 1 and writes nothing when fewer than 3 feeds can be read", async () => {
    const dir = await tempDir();
    const out = path.join(dir, "world");
    const feeds = await feedsFile(dir, ["rss-world.xml", "rss-business.xml", "missing-1.xml", "missing-2.xml"]);
    const result = await run(["--feeds", feeds, "--out", out, "--now", "2026-12-14T06:00:00Z"]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /only 2 of 4 feeds could be read \(need 3\); nothing written/);
    assert.deepEqual(await files(out), []);
  });

  test("exits 1 and writes nothing when fewer than 40 unique headlines are found", async () => {
    const dir = await tempDir();
    const out = path.join(dir, "world");
    const feeds = await feedsFile(dir, ["atom-region.xml", "atom-region.xml", "atom-region.xml"]);
    const result = await run(["--feeds", feeds, "--out", out, "--now", "2026-12-14T06:00:00Z"]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /only 14 unique recent headlines from 3 feeds \(need 40\); nothing written/);
    assert.deepEqual(await files(out), []);
  });

  test("rejects a bad --now with exit code 2", async () => {
    const result = await run(["--dry-run", "--now", "next tuesday"]);
    assert.equal(result.code, 2);
    assert.match(result.stderr, /--now is not a date/);
  });
});
