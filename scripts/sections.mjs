import { absoluteUrl, monthKey, monthLabel } from "./content.mjs";
import { amazonLinks, escapeHtml, shell } from "./render.mjs";

function href(site, pathname) {
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (path === "/") return `${site.basePath}/`;
  return `${site.basePath}${path}`;
}

function page(site, { title, description, path, body, jsonType = "CollectionPage" }) {
  return shell({
    site,
    title: `${title} · Cards Watch`,
    description,
    path,
    image: site.defaultImage,
    alt: site.defaultImageAlt,
    type: "article",
    json: {
      "@context": "https://schema.org",
      "@type": jsonType,
      name: title,
      description,
      url: absoluteUrl(site, path),
      isPartOf: { "@type": "WebSite", name: site.name, url: absoluteUrl(site, "/") },
    },
    body,
    current: path,
  });
}

function setLinks(site, set) {
  return `<p class="meta">
    <a class="pill" href="${href(site, `/sets/${set.slug}/`)}">Breakdown</a>
    <a class="pill" href="${href(site, `/checklists/${set.slug}/`)}">Checklist</a>
    <a class="pill" href="${href(site, `/odds/${set.slug}/`)}">Odds</a>
    <a class="pill" href="${href(site, "/calendar/")}">Calendar</a>
  </p>`;
}

function videoLinks(site, set, videos) {
  const linked = set.videoSlugs
    .map((slug) => videos.find((video) => video.slug === slug))
    .filter(Boolean);
  if (linked.length === 0) return "";
  return `<ul>${linked
    .map(
      (video) =>
        `<li><a href="${href(site, `/videos/${video.slug}/`)}">${escapeHtml(video.headline || video.title)}</a></li>`,
    )
    .join("")}</ul>`;
}

function productBlock(site, set) {
  return amazonLinks(site, [{ label: set.name, query: set.amazonQuery }, ...site.supplies]);
}

export function renderCalendar(site, sets) {
  const groups = new Map();
  for (const set of sets) {
    const key = monthKey(set.releaseDate);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(set);
  }
  const keys = [...groups.keys()].sort((a, b) => {
    if (a === "undated") return 1;
    if (b === "undated") return -1;
    return b.localeCompare(a);
  });
  const body = `<header class="page-head">
    <p class="eyebrow">Release calendar</p>
    <h1>Upcoming and recent releases</h1>
    <p class="lede">Topps, Panini, and Pokémon products named in Cards Watch video locks. A date is included only when the lock file states one. MSRP is shown when the manufacturer page or official launch listing states it.</p>
  </header>
  ${keys
    .map((key) => {
      const rows = groups
        .get(key)
        .map((set) => {
          const msrp = set.boxes
            .filter((box) => box.msrpOfficial && box.msrp)
            .map((box) => `${box.name} ${box.msrp}`)
            .join("; ");
          const formats = set.boxes.map((box) => box.name).join(", ");
          return `<tr>
            <th scope="row"><a href="${href(site, `/sets/${set.slug}/`)}">${escapeHtml(set.name)}</a></th>
            <td>${escapeHtml(set.sport)}</td>
            <td>${escapeHtml(set.releaseLabel)}</td>
            <td>${escapeHtml(formats)}</td>
            <td>${msrp ? escapeHtml(msrp) : "TBD"}</td>
          </tr>`;
        })
        .join("");
      return `<section>
        <h2>${escapeHtml(monthLabel(key))}</h2>
        <div class="table-scroll"><table>
          <caption>Releases grouped under ${escapeHtml(monthLabel(key))}.</caption>
          <thead><tr><th scope="col">Set</th><th scope="col">Sport</th><th scope="col">Release</th><th scope="col">Box formats</th><th scope="col">Official MSRP</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>
      </section>`;
    })
    .join("")}`;
  return page(site, {
    title: "Release calendar",
    description: "Trading-card releases from Cards Watch source files, grouped by month, with official MSRP only where a manufacturer listing states it.",
    path: "/calendar/",
    body,
  });
}

export function renderSetIndex(site, sets) {
  const cards = sets
    .map(
      (set) => `<article class="card">
        <div class="card-body">
          <p class="meta"><span class="pill">${escapeHtml(set.sport)}</span><span class="pill">${escapeHtml(set.manufacturer)}</span></p>
          <h3><a class="stretch" href="${href(site, `/sets/${set.slug}/`)}">${escapeHtml(set.name)}</a></h3>
          <p class="card-summary">${escapeHtml(set.summary)}</p>
        </div>
      </article>`,
    )
    .join("");
  const body = `<header class="page-head">
    <p class="eyebrow">Set breakdowns</p>
    <h1>Set breakdowns</h1>
    <p class="lede">A short overview of each release that has a lock file on this site. Counts and prices that are not in those files are left out.</p>
  </header>
  <div class="grid">${cards}</div>`;
  return page(site, {
    title: "Set breakdowns",
    description: "Overviews of trading-card releases covered by Cards Watch, limited to figures in the site data.",
    path: "/sets/",
    body,
  });
}

export function renderSet(site, set, videos) {
  const boxes = set.boxes
    .map(
      (box) => `<tr>
        <th scope="row">${escapeHtml(box.name)}</th>
        <td>${escapeHtml(box.packs || "TBD")}</td>
        <td>${escapeHtml(box.cardsPerPack || "TBD")}</td>
        <td>${escapeHtml(box.hits || "TBD")}</td>
        <td>${box.msrp ? escapeHtml(box.msrp) : "TBD"}${box.msrpOfficial ? "" : " <span class=\"flag\">Not an official MSRP in the site data</span>"}</td>
      </tr>`,
    )
    .join("");
  const body = `<article class="video-page">
    <p class="crumbs"><a href="${href(site, "/")}">Home</a> <span aria-hidden="true">/</span> <a href="${href(site, "/sets/")}">Set breakdowns</a></p>
    <h1>${escapeHtml(set.name)}</h1>
    <p class="lede">${escapeHtml(set.summary)}</p>
    ${setLinks(site, set)}
    ${set.overview.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}
    <h2>Box formats</h2>
    <div class="table-scroll"><table>
      <caption>${escapeHtml(set.name)} configurations recorded in the site data.</caption>
      <thead><tr><th scope="col">Format</th><th scope="col">Packs</th><th scope="col">Cards per pack</th><th scope="col">Hits</th><th scope="col">Price</th></tr></thead>
      <tbody>${boxes}</tbody>
    </table></div>
    <p><a href="${href(site, `/odds/${set.slug}/`)}">Odds and what is inside</a> · <a href="${href(site, `/checklists/${set.slug}/`)}">Checklist</a></p>
    <h2>Videos</h2>
    ${videoLinks(site, set, videos) || "<p>No video page is linked yet.</p>"}
    <p><a href="${escapeHtml(site.channelUrl)}" rel="noopener noreferrer">Cards Watch on YouTube</a></p>
    ${productBlock(site, set)}
  </article>`;
  return page(site, {
    title: set.name,
    description: set.summary,
    path: `/sets/${set.slug}/`,
    body,
  });
}

export function renderChecklistIndex(site, sets) {
  const items = sets
    .map(
      (set) =>
        `<li><a href="${href(site, `/checklists/${set.slug}/`)}">${escapeHtml(set.name)}</a> <span class="flag">${escapeHtml(set.checklistStatus === "partial" ? "Partial" : "Listed lines only")}</span></li>`,
    )
    .join("");
  const body = `<header class="page-head">
    <p class="eyebrow">Checklists</p>
    <h1>Checklists</h1>
    <p class="lede">Base, insert, autograph, relic, and parallel lines that the video locks actually name. These are not full manufacturer checklists. Missing subjects are left off the page.</p>
  </header>
  <ul class="chase">${items}</ul>`;
  return page(site, {
    title: "Checklists",
    description: "Partial checklists for sets covered on Cards Watch. Only lines named in the site data are listed.",
    path: "/checklists/",
    body,
  });
}

export function renderChecklist(site, set, videos) {
  const groups = [];
  for (const item of set.checklist) {
    let group = groups.find((entry) => entry.name === item.group);
    if (!group) {
      group = { name: item.group, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  const sections = groups
    .map((group) => {
      const rows = group.items
        .map(
          (item) =>
            `<tr><th scope="row">${escapeHtml(item.name)}</th><td>${escapeHtml(item.detail)}</td></tr>`,
        )
        .join("");
      return `<h2>${escapeHtml(group.name)}</h2>
        <div class="table-scroll"><table>
          <caption>${escapeHtml(group.name)} lines for ${escapeHtml(set.name)}.</caption>
          <thead><tr><th scope="col">Line</th><th scope="col">What the site data says</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>`;
    })
    .join("");
  const body = `<article class="video-page">
    <p class="crumbs"><a href="${href(site, "/checklists/")}">Checklists</a></p>
    <h1>${escapeHtml(set.name)} checklist</h1>
    <p class="lede">${escapeHtml(set.checklistNote)}</p>
    ${setLinks(site, set)}
    ${sections || "<p>No checklist lines are in the site data for this set.</p>"}
    <h2>Videos</h2>
    ${videoLinks(site, set, videos) || "<p>No video page is linked yet.</p>"}
    ${productBlock(site, set)}
  </article>`;
  return page(site, {
    title: `${set.name} checklist`,
    description: set.checklistNote,
    path: `/checklists/${set.slug}/`,
    body,
  });
}

export function renderOddsIndex(site, sets) {
  const items = sets
    .map((set) => {
      const status = set.oddsStatus === "posted" ? "Official sheet in the site data" : "Odds not yet posted";
      return `<li><a href="${href(site, `/odds/${set.slug}/`)}">${escapeHtml(set.name)}</a> <span class="flag">${status}</span></li>`;
    })
    .join("");
  const body = `<header class="page-head">
    <p class="eyebrow">Odds</p>
    <h1>Odds and what is inside</h1>
    <p class="lede">Pack and box contents, guaranteed hits, and odds. Odds rows are copied from a Topps or Panini odds sheet when that sheet is in the site data. A set-level or tier rate covers any card in that row. When the sheet is not available, the page is marked odds not yet posted.</p>
  </header>
  <ul class="chase">${items}</ul>`;
  return page(site, {
    title: "Odds and what's inside",
    description: "Box contents and official Topps or Panini odds for sets on Cards Watch. Tier rates cover any card in the row. Missing sheets are marked odds not yet posted.",
    path: "/odds/",
    body,
  });
}

export function renderOdds(site, set, videos) {
  const boxes = set.boxes
    .map(
      (box) => `<tr>
        <th scope="row">${escapeHtml(box.name)}</th>
        <td>${escapeHtml(box.packs || "TBD")}</td>
        <td>${escapeHtml(box.cardsPerPack || "TBD")}</td>
        <td>${escapeHtml(box.hits || "TBD")}</td>
      </tr>`,
    )
    .join("");
  const oddsTable =
    set.oddsStatus === "posted"
      ? `<div class="table-scroll"><table>
          <caption>${escapeHtml(set.oddsNote)}</caption>
          <thead><tr><th scope="col">Box</th><th scope="col">Row</th><th scope="col">Odds</th><th scope="col" class="emphasis">Covers</th></tr></thead>
          <tbody>${set.odds
            .map(
              (row) => `<tr>
                <th scope="row">${escapeHtml(row.box)}</th>
                <td>${escapeHtml(row.row)}</td>
                <td>${escapeHtml(row.odds)}</td>
                <td class="emphasis">${escapeHtml(row.covers)}</td>
              </tr>`,
            )
            .join("")}</tbody>
        </table></div>
        <p>Source: <a href="${escapeHtml(set.oddsSourceUrl)}" rel="noopener noreferrer">${escapeHtml(set.oddsSourceName)}</a></p>`
      : `<aside class="callout callout-warn"><p>Odds not yet posted. ${escapeHtml(set.oddsNote)}</p></aside>`;
  const body = `<article class="video-page">
    <p class="crumbs"><a href="${href(site, "/odds/")}">Odds</a></p>
    <h1>${escapeHtml(set.name)} odds</h1>
    <p class="lede">${escapeHtml(set.oddsStatus === "posted" ? set.oddsNote : "Odds not yet posted.")}</p>
    ${setLinks(site, set)}
    <h2>What is inside</h2>
    <div class="table-scroll"><table>
      <caption>Box configuration from the site data. Blank cells are marked TBD.</caption>
      <thead><tr><th scope="col">Format</th><th scope="col">Packs</th><th scope="col">Cards per pack</th><th scope="col">Hits</th></tr></thead>
      <tbody>${boxes}</tbody>
    </table></div>
    <h2>Odds</h2>
    ${oddsTable}
    <h2>Videos</h2>
    ${videoLinks(site, set, videos) || "<p>No video page is linked yet.</p>"}
    ${productBlock(site, set)}
  </article>`;
  return page(site, {
    title: `${set.name} odds`,
    description:
      set.oddsStatus === "posted"
        ? set.oddsNote
        : `${set.name}: odds not yet posted. ${set.oddsNote}`,
    path: `/odds/${set.slug}/`,
    body,
  });
}
