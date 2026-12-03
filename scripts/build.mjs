import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  absoluteUrl,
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

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "_site");
const site = loadSite(root);
const videos = loadVideos(root, site);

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
  write(`videos/${video.slug}/index.html`, renderVideo(site, video, videos));
  urls.push({ path: `/videos/${video.slug}/`, lastmod: video.date });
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

console.log(`Built ${videos.length} videos (${urls.length} URLs) at ${site.url}`);
