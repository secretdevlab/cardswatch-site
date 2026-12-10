import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  absoluteUrl,
  loadSets,
  loadSite,
  loadVideos,
  videosInCategory,
  videosInFormat,
} from "./content.mjs";
import {
  renderAbout,
  renderContact,
  renderHome,
  renderHub,
  renderNotFound,
  renderRobots,
  renderSitemap,
  renderVideo,
} from "./render.mjs";
import {
  renderCalendar,
  renderChecklist,
  renderChecklistIndex,
  renderOdds,
  renderOddsIndex,
  renderSet,
  renderSetIndex,
} from "./sections.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");
const site = loadSite(root);
const videos = loadVideos(root, site);
const sets = loadSets(root);

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "css"), { recursive: true });
mkdirSync(join(out, "js"), { recursive: true });

function write(relativePath, contents) {
  const file = join(out, relativePath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

const urls = [{ path: "/", lastmod: videos[0]?.date ?? "2026-12-02" }];

write("index.html", renderHome(site, videos));
write("about/index.html", renderAbout(site, videos));
write("contact/index.html", renderContact(site));
write("404.html", renderNotFound(site));
urls.push({ path: "/about/", lastmod: videos[0]?.date ?? "2026-12-02" });
urls.push({ path: "/contact/", lastmod: videos[0]?.date ?? "2026-12-02" });

for (const video of videos) {
  const set = sets.find((item) => item.videoSlugs.includes(video.slug)) ?? null;
  write(`videos/${video.slug}/index.html`, renderVideo(site, video, videos, set));
  urls.push({ path: `/videos/${video.slug}/`, lastmod: video.date });
}

const hubDate = sets.find((set) => set.releaseDate)?.releaseDate || videos[0]?.date || "2026-12-02";
write("calendar/index.html", renderCalendar(site, sets));
write("sets/index.html", renderSetIndex(site, sets));
write("checklists/index.html", renderChecklistIndex(site, sets));
write("odds/index.html", renderOddsIndex(site, sets));
urls.push({ path: "/calendar/", lastmod: hubDate });
urls.push({ path: "/sets/", lastmod: hubDate });
urls.push({ path: "/checklists/", lastmod: hubDate });
urls.push({ path: "/odds/", lastmod: hubDate });

for (const set of sets) {
  const lastmod = set.releaseDate || hubDate;
  write(`sets/${set.slug}/index.html`, renderSet(site, set, videos));
  write(`checklists/${set.slug}/index.html`, renderChecklist(site, set, videos));
  write(`odds/${set.slug}/index.html`, renderOdds(site, set, videos));
  urls.push({ path: `/sets/${set.slug}/`, lastmod });
  urls.push({ path: `/checklists/${set.slug}/`, lastmod });
  urls.push({ path: `/odds/${set.slug}/`, lastmod });
}

for (const category of site.categories) {
  const members = videosInCategory(videos, category.slug);
  if (members.length === 0) continue;
  write(`category/${category.slug}/index.html`, renderHub(site, category, members, "category"));
  urls.push({ path: `/category/${category.slug}/`, lastmod: members[0].date });
}

for (const format of site.formats) {
  const members = videosInFormat(videos, format.slug);
  if (members.length === 0) continue;
  write(`format/${format.slug}/index.html`, renderHub(site, format, members, "format"));
  urls.push({ path: `/format/${format.slug}/`, lastmod: members[0].date });
}

write(
  "sitemap.xml",
  renderSitemap(
    urls.map((url) => ({ loc: absoluteUrl(site, url.path), lastmod: url.lastmod })),
  ),
);
write("robots.txt", renderRobots(site));
write(
  "build.json",
  `${JSON.stringify({ url: site.url, basePath: site.basePath, pages: urls.length }, null, 2)}\n`,
);

cpSync(join(root, "assets", "images"), join(out, "images"), { recursive: true });
cpSync(join(root, "src", "css", "site.css"), join(out, "css", "site.css"));
cpSync(join(root, "src", "js", "home.js"), join(out, "js", "home.js"));
cpSync(join(root, "src", "favicon.svg"), join(out, "favicon.svg"));
cpSync(join(root, "src", "favicon-32.png"), join(out, "favicon-32.png"));
cpSync(join(root, "src", "favicon-192.png"), join(out, "favicon-192.png"));

console.log(`Built ${videos.length} videos and ${sets.length} sets (${urls.length} URLs) at ${site.url}`);
