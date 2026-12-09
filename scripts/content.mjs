import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const DURATION = /^PT(?:\d+H)?(?:\d+M)?(?:\d+S)?$/;
const KINDS = new Set(["odds", "prices", "config", "facts", "print-run", "sales", "math"]);

export function loadSite(root) {
  const site = JSON.parse(readFileSync(join(root, "site.json"), "utf8"));
  if (process.env.SITE_URL) site.url = process.env.SITE_URL;
  site.url = site.url.replace(/\/$/, "");
  const parsed = new URL(site.url);
  site.origin = parsed.origin;
  site.basePath = parsed.pathname.replace(/\/$/, "");
  return site;
}

export function sitePath(site, pathname) {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (path === "/") return `${site.basePath}/`;
  return `${site.basePath}${path}`;
}

export function absoluteUrl(site, pathname) {
  return `${site.origin}${sitePath(site, pathname)}`;
}

export function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function fail(file, message) {
  throw new Error(`${file}: ${message}`);
}

function requireColumn(file, table, name) {
  const index = table.columns.indexOf(name);
  if (index < 0) fail(file, `table "${table.heading}" is missing the "${name}" column`);
  table.rows.forEach((row, rowIndex) => {
    if (!String(row[index]).trim()) {
      fail(file, `table "${table.heading}" row ${rowIndex + 1} has an empty "${name}" cell`);
    }
  });
}

export function loadVideos(root, site) {
  const dir = join(root, "videos");
  const files = readdirSync(dir).filter((name) => name.endsWith(".json") && !name.startsWith("_"));
  const categorySlugs = new Set(site.categories.map((item) => item.slug));
  const formatSlugs = new Set(site.formats.map((item) => item.format ?? item.slug));
  const videos = [];

  for (const file of files) {
    const video = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const label = `videos/${file}`;
    if (file !== `${video.slug}.json`) fail(label, "file name must match slug");
    if (!SLUG.test(video.slug)) fail(label, "slug must be lowercase hyphenated words");
    if (!VIDEO_ID.test(video.videoId)) fail(label, "videoId must be an 11-character YouTube id");
    if (site.excludedVideoIds.includes(video.videoId)) fail(label, "this video id is excluded");
    if (!DATE.test(video.date)) fail(label, "date must be YYYY-MM-DD");
    if (!video.title?.trim() || !video.summary?.trim() || !video.topic?.trim()) {
      fail(label, "title, summary, and topic are required");
    }
    if (!Array.isArray(video.categories) || video.categories.length === 0) fail(label, "categories are required");
    for (const category of video.categories) {
      if (!categorySlugs.has(category)) fail(label, `unknown category ${category}`);
    }
    if (video.format != null && !formatSlugs.has(video.format)) fail(label, `unknown format ${video.format}`);
    if (!Number.isInteger(video.sortIndex)) fail(label, "sortIndex must be an integer");
    if (typeof video.featured !== "boolean") fail(label, "featured must be true or false");
    if (video.figures !== "locked" && video.figures !== "withheld") fail(label, "figures must be locked or withheld");
    if (video.duration != null && !DURATION.test(video.duration)) fail(label, "duration must be ISO 8601");
    if (video.image) {
      if (!video.imageAlt?.trim()) fail(label, "imageAlt is required when image is set");
      const relative = video.image.replace(/^\//, "");
      if (!existsSync(join(root, "assets", relative))) fail(label, `missing image ${video.image}`);
    }
    for (const key of ["paragraphs", "takeaways", "tables", "chaseCards", "sources", "credits", "notes"]) {
      if (!Array.isArray(video[key])) fail(label, `${key} must be an array`);
    }
    if (video.figures === "withheld") {
      if (video.tables.length || video.chaseCards.length) {
        fail(label, "withheld videos cannot publish tables or chase cards");
      }
    }
    for (const table of video.tables) {
      if (!KINDS.has(table.kind)) fail(label, `unknown table kind ${table.kind}`);
      if (!table.heading || !table.caption || !table.intro) fail(label, "tables need heading, intro, and caption");
      if (table.kind === "odds") requireColumn(label, table, "Covers");
      if (table.kind === "sales" || table.kind === "prices") requireColumn(label, table, "Applies to");
      if (table.kind === "facts") requireColumn(label, table, "What it refers to");
      if (table.kind === "print-run" && !/not pull odds/i.test(table.intro)) {
        fail(label, "print-run intro must say these are not pull odds");
      }
      if (table.kind === "math" && !/arithmetic/i.test(table.intro)) {
        fail(label, "math intro must say the figures are arithmetic");
      }
      for (const row of table.rows) {
        if (row.length !== table.columns.length) fail(label, `row width mismatch in "${table.heading}"`);
      }
    }
    for (const source of video.sources) {
      if (!source.name?.trim() || !/^https:\/\//.test(source.url)) fail(label, "sources need a name and https URL");
    }
    videos.push(video);
  }

  const slugs = new Set();
  const ids = new Set();
  const indexes = new Set();
  for (const video of videos) {
    if (slugs.has(video.slug)) fail(video.slug, "duplicate slug");
    if (ids.has(video.videoId)) fail(video.slug, "duplicate video id");
    if (indexes.has(video.sortIndex)) fail(video.slug, "duplicate sortIndex");
    slugs.add(video.slug);
    ids.add(video.videoId);
    indexes.add(video.sortIndex);
    if (video.correction && !slugs.has(video.correction.slug) && !videos.some((item) => item.slug === video.correction.slug)) {
      fail(video.slug, `correction slug not found: ${video.correction.slug}`);
    }
  }

  videos.sort((a, b) => b.sortIndex - a.sortIndex);
  return videos;
}

export function categoryBySlug(site, slug) {
  return site.categories.find((item) => item.slug === slug);
}

export function formatBySlug(site, slug) {
  return site.formats.find((item) => item.slug === slug);
}

export function videosInCategory(videos, slug) {
  return videos.filter((video) => video.categories.includes(slug));
}

export function videosInFormat(videos, slug) {
  return videos.filter((video) => video.format === slug);
}

export function loadSets(root) {
  const dir = join(root, "sets");
  const files = readdirSync(dir).filter((name) => name.endsWith(".json") && !name.startsWith("_"));
  const sets = [];
  for (const file of files) {
    const set = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const label = `sets/${file}`;
    if (file !== `${set.slug}.json`) fail(label, "file name must match slug");
    if (!SLUG.test(set.slug)) fail(label, "slug must be lowercase hyphenated words");
    if (!set.name?.trim() || !set.manufacturer?.trim() || !set.sport?.trim() || !set.summary?.trim()) {
      fail(label, "name, manufacturer, sport, and summary are required");
    }
    if (set.releaseDate != null && !DATE.test(set.releaseDate)) fail(label, "releaseDate must be YYYY-MM-DD or null");
    if (set.oddsStatus !== "posted" && set.oddsStatus !== "not-posted") fail(label, "oddsStatus must be posted or not-posted");
    if (!Array.isArray(set.boxes) || !Array.isArray(set.checklist) || !Array.isArray(set.overview)) {
      fail(label, "boxes, checklist, and overview must be arrays");
    }
    if (!set.amazonQuery?.trim()) fail(label, "amazonQuery is required");
    if (set.oddsStatus === "posted") {
      if (!Array.isArray(set.odds) || set.odds.length === 0) fail(label, "posted odds need at least one row");
      for (const row of set.odds) {
        if (!row.row?.trim() || !row.box?.trim() || !row.odds?.trim() || !row.covers?.trim()) {
          fail(label, "each odds row needs row, box, odds, and covers");
        }
      }
    } else if (set.odds?.length) {
      fail(label, "not-posted sets cannot include odds rows");
    }
    for (const item of set.checklist) {
      if (!item.group?.trim() || !item.name?.trim() || !item.detail?.trim()) {
        fail(label, "checklist items need group, name, and detail");
      }
    }
    sets.push(set);
  }
  sets.sort((a, b) => String(b.releaseDate || "").localeCompare(String(a.releaseDate || "")));
  return sets;
}

export function monthKey(iso) {
  if (!iso) return "undated";
  return iso.slice(0, 7);
}

export function monthLabel(key) {
  if (key === "undated") return "Date not in the site data";
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}
