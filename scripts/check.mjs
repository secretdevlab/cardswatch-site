import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadSets, loadSite, loadVideos, sitePath } from "./content.mjs";
import { escapeHtml } from "./render.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");
const errors = [];

function fail(message) {
  errors.push(message);
}

function read(relative) {
  const file = join(out, relative);
  if (!existsSync(file)) {
    fail(`missing ${relative}`);
    return "";
  }
  return readFileSync(file, "utf8");
}

if (!existsSync(join(out, "index.html"))) {
  console.error("Run node scripts/build.mjs before check.");
  process.exit(1);
}

const site = loadSite(root);
const built = JSON.parse(read("build.json"));
const committed = JSON.parse(readFileSync(join(root, "site.json"), "utf8"));
if (!process.env.SITE_URL && built.url !== committed.url.replace(/\/$/, "")) {
  fail(`build url ${built.url} does not match site.json`);
}
if (built.basePath !== site.basePath) fail("build.json basePath does not match the loaded site");

const videos = loadVideos(root, site);
const sets = loadSets(root);
const index = read("index.html");
const cssHref = sitePath(site, "/css/site.css");
if (!index.includes(cssHref)) fail(`home page stylesheet is not ${cssHref}`);
if (!index.includes("Voiceovers on this channel are AI-generated.")) fail("footer is missing the AI voiceover disclosure");
if (!index.includes("Not financial advice.")) fail("footer is missing the financial-advice note");
if (!index.includes("long-run averages")) fail("footer is missing the averages note");
if (!index.includes('id="latest"')) fail("home page is missing the latest section");
if (!index.includes("Featured breakdowns")) fail("home page is missing featured breakdowns");
if (!index.includes("Subscribe")) fail("home page is missing the subscribe call to action");
if (!index.includes(site.analyticsId)) fail("home page is missing the analytics id");
if (!index.includes("As an Amazon Associate we earn from qualifying purchases.")) {
  fail("home page is missing the affiliate disclosure");
}
if (!index.includes("/calendar/")) fail("home page does not link to the calendar");

const homeJson = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
if (!homeJson) fail("home page is missing JSON-LD");
else {
  const data = JSON.parse(homeJson[1]);
  if (data["@type"] !== "WebSite") fail("home JSON-LD is not WebSite");
}

for (const id of committed.excludedVideoIds) {
  if (index.includes(id)) fail(`home page links excluded video ${id}`);
  for (const video of videos) {
    if (video.videoId === id) fail(`excluded video ${id} was loaded`);
  }
}

for (const video of videos) {
  const relative = `videos/${video.slug}/index.html`;
  const html = read(relative);
  if (!html.includes(video.videoId)) fail(`${video.slug} is missing its video id`);
  if (!html.includes("youtube.com/embed/") && !html.includes("youtube-nocookie.com/embed/")) {
    fail(`${video.slug} is missing an embed`);
  }
  if (!html.includes(`src="https://www.youtube.com/embed/${video.videoId}"`)) {
    fail(`${video.slug} embed src does not use the video id`);
  }
  if (!html.includes("Odds are long-run averages")) fail(`${video.slug} is missing the averages note`);
  if (!html.includes("Not financial advice.")) fail(`${video.slug} is missing the financial-advice note`);
  if (!html.includes("Voiceovers on this channel are AI-generated.")) fail(`${video.slug} is missing the AI disclosure`);
  const canonical = `https://` + html.split('rel="canonical" href="')[1]?.split('"')[0]?.replace(/^https:\/\//, "");
  if (!canonical.startsWith(built.url)) fail(`${video.slug} canonical is not under ${built.url}: ${canonical}`);
  if (!html.includes(`property="og:image" content="${built.url}`)) fail(`${video.slug} Open Graph image is not absolute`);
  if (!html.includes('name="twitter:card" content="summary_large_image"')) fail(`${video.slug} is missing a Twitter card`);

  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) {
    fail(`${video.slug} is missing JSON-LD`);
    continue;
  }
  const data = JSON.parse(match[1]);
  const graph = data["@graph"] ?? [];
  const videoObject = graph.find((item) => item["@type"] === "VideoObject");
  const article = graph.find((item) => item["@type"] === "Article");
  if (!videoObject) fail(`${video.slug} JSON-LD is missing VideoObject`);
  if (!article) fail(`${video.slug} JSON-LD is missing Article`);
  if (videoObject && !String(videoObject.embedUrl).endsWith(video.videoId)) {
    fail(`${video.slug} VideoObject embedUrl does not match`);
  }
  const visibleName = video.headline || video.title;
  if (videoObject && videoObject.name !== visibleName) fail(`${video.slug} VideoObject name drifted`);
  if (article && article.headline !== visibleName) fail(`${video.slug} Article headline drifted`);
  if (video.image && videoObject && !String(videoObject.thumbnailUrl).includes(video.videoId)) {
    fail(`${video.slug} thumbnail URL does not use the video id`);
  }

  if (video.figures === "withheld" && html.includes("<table")) {
    fail(`${video.slug} publishes a table without a lock file`);
  }
  if (video.figures === "withheld" && !html.includes("does not publish a sourced odds or price table")) {
    fail(`${video.slug} is missing the withheld-figures notice`);
  }
  for (const table of video.tables) {
    if (!html.includes(escapeHtml(table.caption))) fail(`${video.slug} is missing caption: ${table.caption}`);
    const coversAt = table.columns.indexOf("Covers");
    const appliesAt = table.columns.indexOf("Applies to");
    for (const row of table.rows) {
      if (coversAt >= 0 && !html.includes(escapeHtml(row[coversAt]))) {
        fail(`${video.slug} dropped covers text: ${row[coversAt]}`);
      }
      if (appliesAt >= 0 && !html.includes(escapeHtml(row[appliesAt]))) {
        fail(`${video.slug} dropped applies-to text: ${row[appliesAt]}`);
      }
    }
  }
}

const sitemap = read("sitemap.xml");
if (!sitemap.includes(`${built.url}/sitemap.xml`) && !sitemap.startsWith("<?xml")) {
  fail("sitemap is not XML");
}
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
if (locs.length !== built.pages) fail(`sitemap has ${locs.length} URLs, build.json says ${built.pages}`);
for (const loc of locs) {
  if (!loc.startsWith(built.url)) fail(`sitemap loc is off-site: ${loc}`);
}
const robots = read("robots.txt");
if (!robots.includes(`Sitemap: ${built.url}/sitemap.xml`)) fail("robots.txt sitemap URL is wrong");
if (read("about/index.html") && !read("about/index.html").includes("AI-generated")) {
  fail("about page is missing the AI disclosure");
}
if (!read("contact/index.html").includes(site.channelUrl)) fail("contact page is missing the channel link");

for (const path of ["/calendar/", "/sets/", "/checklists/", "/odds/"]) {
  const relative = `${path.slice(1)}index.html`;
  const html = read(relative);
  if (!html.includes(site.analyticsId)) fail(`${path} is missing analytics`);
  if (!html.includes(`rel="canonical" href="${built.url}${path}"`)) {
    fail(`${path} canonical is missing`);
  }
}

for (const set of sets) {
  const odds = read(`odds/${set.slug}/index.html`);
  if (set.oddsStatus === "posted") {
    if (!odds.includes("Covers")) fail(`${set.slug} odds page is missing Covers`);
    for (const row of set.odds) {
      if (!odds.includes(escapeHtml(row.covers))) fail(`${set.slug} dropped covers: ${row.covers}`);
    }
  } else if (!odds.includes("Odds not yet posted")) {
    fail(`${set.slug} should be marked odds not yet posted`);
  }
  if (!read(`sets/${set.slug}/index.html`).includes("Find on Amazon")) fail(`${set.slug} set page is missing an Amazon link`);
  if (!read(`sets/${set.slug}/index.html`).includes("amazon.com/s?")) fail(`${set.slug} Amazon link is not a search URL`);
  if (!read(`sets/${set.slug}/index.html`).includes(`tag=${site.amazonTag}`)) fail(`${set.slug} Amazon tag is missing`);
}

const banned = [/worth it/i, /best value/i, /is a buy/i, /is a trap/i];
for (const relative of ["index.html", "calendar/index.html", "odds/index.html", "sets/index.html"]) {
  const html = read(relative);
  for (const pattern of banned) {
    if (pattern.test(html)) fail(`${relative} contains ${pattern}`);
  }
}

const htmlFiles = [];
function collect(dir, prefix = "") {
  for (const name of readdirSync(dir)) {
    const absolute = join(dir, name);
    const relative = prefix ? `${prefix}/${name}` : name;
    if (statSync(absolute).isDirectory()) collect(absolute, relative);
    else if (name.endsWith(".html")) htmlFiles.push(relative);
  }
}
collect(out);

for (const relative of htmlFiles) {
  const html = readFileSync(join(out, relative), "utf8");
  for (const id of committed.excludedVideoIds) {
    if (html.includes(id)) fail(`${relative} contains excluded video ${id}`);
  }
  for (const pattern of banned) {
    if (pattern.test(html)) fail(`${relative} contains ${pattern}`);
  }
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  for (const link of hrefs) {
    if (link.startsWith("http") || link.startsWith("mailto:") || link.startsWith("#")) continue;
    const [pathPart, hash] = link.split("#");
    void hash;
    if (!pathPart.startsWith(site.basePath)) {
      fail(`${relative} has an unprefixed internal link: ${link}`);
      continue;
    }
    let rest = pathPart.slice(site.basePath.length);
    if (rest === "" || rest === "/") rest = "/index.html";
    else if (rest.endsWith("/")) rest = `${rest}index.html`;
    const target = rest.replace(/^\//, "");
    if (!existsSync(join(out, target))) fail(`${relative} links to missing ${target} (${link})`);
  }
}

if (errors.length) {
  console.error(`Check failed (${errors.length}):`);
  for (const error of errors) console.error(`- ${error}`);
  process.exit(1);
}

console.log(`Checked ${videos.length} videos, ${locs.length} sitemap URLs, base ${site.basePath || "/"}`);
