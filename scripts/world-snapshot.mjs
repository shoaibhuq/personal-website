#!/usr/bin/env node
// Weekly world-mood snapshot for the site's background art.
//
// Reads public news feeds, scores the week's headlines into a small mood
// vector (see world-mood.mjs) and writes public/world/<week>.json plus
// public/world/index.json, so any past week can be fetched later. Only
// aggregates are written: never headline text, descriptions or links.
//
//   node scripts/world-snapshot.mjs [--dry-run] [--out public/world] [--now 2026-12-14T06:00:00Z]
//
//   --dry-run      print the snapshot instead of writing it
//   --out <dir>    output directory (default: public/world in this repo)
//   --now <iso>    pretend the run happens at this time
//   --feeds <json> read feeds from a JSON list of { name, url } or { name, file }
//                  instead of the built-in list (for tests; also WORLD_FEEDS_FILE)
//
// Exits 1 without writing anything when fewer than MIN_FEEDS feeds can be
// read or fewer than MIN_HEADLINES unique headlines are found. Runs weekly
// from .github/workflows/world-snapshot.yml. Zero dependencies.
import { appendFile, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  FEEDS,
  MIN_FEEDS,
  MIN_HEADLINES,
  THEMES,
  buildSnapshot,
  collectHeadlines,
  emptyIndex,
  formatJson,
  parseFeed,
  parseIndex,
  updateIndex,
} from "./world-mood.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DEFAULT_OUT = path.join(ROOT, "public", "world");
const USER_AGENT = "personal-site-mood/1.0";
const TIMEOUT_MS = 15_000;

class UsageError extends Error {}

function options(argv) {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        "dry-run": { type: "boolean", default: false },
        out: { type: "string" },
        now: { type: "string" },
        feeds: { type: "string" },
        help: { type: "boolean", short: "h", default: false },
      },
    }));
  } catch (error) {
    throw new UsageError(error.message);
  }
  const now = values.now ? new Date(values.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new UsageError(`--now is not a date: ${values.now}`);
  return {
    help: values.help,
    dryRun: values["dry-run"],
    out: values.out ? path.resolve(values.out) : DEFAULT_OUT,
    now,
    feeds: values.feeds ?? process.env.WORLD_FEEDS_FILE,
  };
}

async function feedList(file) {
  if (!file) return FEEDS;
  const list = JSON.parse(await readFile(file, "utf8"));
  const valid =
    Array.isArray(list) &&
    list.every(feed => feed && typeof feed.name === "string" && (typeof feed.url === "string" || typeof feed.file === "string"));
  if (!valid) throw new UsageError(`${file}: expected a JSON list of { name, url } or { name, file }`);
  const base = path.dirname(path.resolve(file));
  return list.map(feed => (feed.file ? { name: feed.name, file: path.resolve(base, feed.file) } : feed));
}

async function readFeed(feed) {
  if (feed.file) return readFile(feed.file, "utf8");
  const response = await fetch(feed.url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function reason(error) {
  if (error?.name === "TimeoutError") return `timed out after ${TIMEOUT_MS / 1000}s`;
  const cause = error?.cause;
  const detail = cause?.code ?? cause?.message;
  return detail && detail !== error.message ? `${error.message} (${detail})` : String(error?.message ?? error);
}

async function readFeeds(feeds) {
  const results = await Promise.allSettled(
    feeds.map(async feed => {
      const items = parseFeed(await readFeed(feed));
      if (!items.length) throw new Error("no items found");
      return { name: feed.name, items };
    }),
  );
  const ok = [];
  const failed = [];
  results.forEach((result, i) => {
    if (result.status === "fulfilled") ok.push(result.value);
    else {
      failed.push(feeds[i].name);
      console.warn(`warning: ${feeds[i].name}: ${reason(result.reason)}`);
    }
  });
  return { ok, failed };
}

async function readIndex(out) {
  const file = path.join(out, "index.json");
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return emptyIndex();
    throw error;
  }
  try {
    return parseIndex(text);
  } catch (error) {
    throw new Error(`${file} is unreadable (${error.message}); fix or remove it before re-running`);
  }
}

// Write next to the target, then rename: readers never see half a file.
async function writeAtomic(file, contents) {
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, contents);
  try {
    await rename(temp, file);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

function summary(snapshot, feeds, failed) {
  const mood = THEMES.map(theme => `${theme} ${snapshot.mood[theme]}`).join(", ");
  const sign = snapshot.momentum > 0 ? "+" : "";
  return [
    `World snapshot for week of ${snapshot.week}`,
    `  headlines: ${snapshot.headlineCount} unique`,
    `  feeds: ${feeds - failed.length}/${feeds} ok` + (failed.length ? ` (failed: ${failed.join(", ")})` : ""),
    `  mood: ${mood}`,
    `  focus ${snapshot.focus}, intensity ${snapshot.intensity}, momentum ${sign}${snapshot.momentum}`,
  ].join("\n");
}

async function main(argv) {
  const opts = options(argv);
  if (opts.help) {
    console.log("usage: node scripts/world-snapshot.mjs [--dry-run] [--out public/world] [--now <iso>] [--feeds <json>]");
    return 0;
  }

  const feeds = await feedList(opts.feeds);
  const { ok, failed } = await readFeeds(feeds);
  if (ok.length < MIN_FEEDS) {
    console.error(
      `world-snapshot: only ${ok.length} of ${feeds.length} feeds could be read (need ${MIN_FEEDS}); nothing written.`,
    );
    return 1;
  }

  const { headlines, sources } = collectHeadlines(ok, opts.now);
  if (headlines.length < MIN_HEADLINES) {
    console.error(
      `world-snapshot: only ${headlines.length} unique recent headlines from ${ok.length} feeds (need ${MIN_HEADLINES}); nothing written.`,
    );
    return 1;
  }

  const index = await readIndex(opts.out);
  const snapshot = buildSnapshot({ now: opts.now, sources, headlines, index });

  if (opts.dryRun) {
    process.stdout.write(formatJson(snapshot));
    console.log(summary(snapshot, feeds.length, failed));
    console.log("  dry run: nothing written");
    return 0;
  }

  await mkdir(opts.out, { recursive: true });
  const weekFile = path.join(opts.out, `${snapshot.week}.json`);
  const indexFile = path.join(opts.out, "index.json");
  // Week file first, so the index never lists a week that has no file.
  await writeAtomic(weekFile, formatJson(snapshot));
  await writeAtomic(indexFile, formatJson(updateIndex(index, snapshot)));

  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `week=${snapshot.week}\n`);
  console.log(summary(snapshot, feeds.length, failed));
  console.log(`  wrote ${path.relative(process.cwd(), weekFile)} and ${path.relative(process.cwd(), indexFile)}`);
  return 0;
}

main(process.argv.slice(2)).then(
  code => {
    process.exitCode = code;
  },
  error => {
    console.error(`world-snapshot: ${error.message}`);
    process.exitCode = error instanceof UsageError ? 2 : 1;
  },
);
