import { absoluteUrl, categoryBySlug, formatBySlug, formatDate, sitePath } from "./content.mjs";

const EMPHASIS = new Set(["Covers", "Applies to", "What it refers to", "What it is"]);

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function jsonLd(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;
}

function href(site, pathname) {
  return sitePath(site, pathname);
}

function imageUrl(site, video) {
  return absoluteUrl(site, video.image || site.defaultImage);
}

function imageAlt(site, video) {
  return video.imageAlt || site.defaultImageAlt;
}

function watchUrl(video) {
  return `https://www.youtube.com/watch?v=${video.videoId}`;
}

function embedUrl(video) {
  return `https://www.youtube.com/embed/${video.videoId}`;
}

function external(url, label) {
  return `<a href="${escapeHtml(url)}" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

function pills(site, video) {
  const bits = video.categories.map((slug) => {
    const category = categoryBySlug(site, slug);
    return `<a class="pill pill-${escapeHtml(slug)}" href="${href(site, `/category/${slug}/`)}">${escapeHtml(category.name)}</a>`;
  });
  if (video.format) {
    const format = formatBySlug(site, video.format);
    bits.push(`<a class="pill pill-format" href="${href(site, `/format/${video.format}/`)}">${escapeHtml(format.name)}</a>`);
  }
  return bits.join("");
}

function searchText(site, video) {
  const names = [
    displayTitle(video),
    video.topic,
    video.summary,
    ...video.categories.map((slug) => categoryBySlug(site, slug).name),
    video.format ? formatBySlug(site, video.format).name : "",
  ];
  return escapeHtml(names.join(" ").toLowerCase());
}

export function displayTitle(video) {
  return video.headline || video.title;
}

export function amazonSearch(site, query) {
  const params = new URLSearchParams({ k: query, tag: site.amazonTag });
  return `https://www.amazon.com/s?${params.toString()}`;
}

export function amazonLinks(site, links) {
  if (!links?.length) return "";
  const items = links
    .map(
      (link) =>
        `<li><a href="${escapeHtml(amazonSearch(site, link.query))}" rel="noopener noreferrer sponsored">Find on Amazon</a> <span>${escapeHtml(link.label)}</span></li>`,
    )
    .join("");
  return `<aside class="amazon"><h2>Products</h2><ul>${items}</ul><p>Search links on Amazon. The label is the product name used in the search.</p></aside>`;
}

export function renderCard(site, video) {
  const thumb = video.image
    ? `<img src="${href(site, video.image)}" alt="" width="1280" height="720" loading="lazy" decoding="async">`
    : `<span class="placeholder" aria-hidden="true">Cards Watch</span>`;
  const flag =
    video.figures === "withheld"
      ? `<p class="flag">No verified figures on this page</p>`
      : "";
  return `<article class="card" data-search="${searchText(site, video)}">
    <div class="thumb">${thumb}</div>
    <div class="card-body">
      <p class="meta">${pills(site, video)}<time datetime="${video.date}">${escapeHtml(formatDate(video.date))}</time></p>
      <h3><a class="stretch" href="${href(site, `/videos/${video.slug}/`)}">${escapeHtml(displayTitle(video))}</a></h3>
      <p class="card-summary">${escapeHtml(video.summary)}</p>
      ${flag}
    </div>
  </article>`;
}

function grid(site, videos) {
  if (videos.length === 0) return `<p class="empty">No videos in this group yet.</p>`;
  return `<div class="grid">${videos.map((video) => renderCard(site, video)).join("\n")}</div>`;
}

function header(site, current) {
  const link = (path, label) => {
    const on = current === path ? ` aria-current="page"` : "";
    return `<a href="${href(site, path)}"${on}>${escapeHtml(label)}</a>`;
  };
  const sections = [
    link("/calendar/", "Calendar"),
    link("/checklists/", "Checklists"),
    link("/odds/", "Odds"),
    link("/sets/", "Set breakdowns"),
  ].join("");
  const categories = site.categories.map((item) => link(`/category/${item.slug}/`, item.name)).join("");
  const formats = site.formats.map((item) => link(`/format/${item.slug}/`, item.name)).join("");
  return `<a class="skip" href="#content">Skip to content</a>
<header class="site-header">
  <a class="logo" href="${href(site, "/")}">
    <img src="${href(site, "/images/cardswatch-logo.png")}" alt="Cards Watch" width="180" height="180">
  </a>
  <nav class="nav" aria-label="Primary">
    <span class="nav-group">${sections}</span>
    <span class="nav-group">${categories}</span>
    <span class="nav-group">${formats}</span>
    <span class="nav-group">${link("/about/", "About")}${link("/contact/", "Contact")}</span>
  </nav>
</header>`;
}

function footer(site) {
  return `<footer class="site-footer">
  <div class="footer-grid">
    <div>
      <p class="footer-name">Cards Watch</p>
      <p>Voiceovers on this channel are AI-generated.</p>
    </div>
    <div>
      <p>Odds on the video pages are long-run averages, not guarantees for any pack, box, or card.</p>
      <p>Not financial advice. Past sales are not appraisals.</p>
      <p>As an Amazon Associate we earn from qualifying purchases.</p>
    </div>
    <div>
      <p><a href="${escapeHtml(site.channelUrl)}" rel="noopener noreferrer">Cards Watch on YouTube</a></p>
      <p><a href="${href(site, "/about/")}">About</a> · <a href="${href(site, "/contact/")}">Contact</a></p>
    </div>
  </div>
</footer>`;
}

export function shell({ site, title, description, path, image, alt, type = "website", extraHead = "", json, body, current, script = "" }) {
  const canonical = absoluteUrl(site, path);
  const imageAbsolute = image.startsWith("http") ? image : absoluteUrl(site, image);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta name="theme-color" content="#000000">
  <meta property="og:site_name" content="${escapeHtml(site.name)}">
  <meta property="og:type" content="${escapeHtml(type)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(imageAbsolute)}">
  <meta property="og:image:alt" content="${escapeHtml(alt)}">
  <meta property="og:image:width" content="${site.imageWidth}">
  <meta property="og:image:height" content="${site.imageHeight}">
  <meta property="og:locale" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageAbsolute)}">
  <meta name="twitter:image:alt" content="${escapeHtml(alt)}">
  <link rel="icon" href="${href(site, "/favicon-32.png")}" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="${href(site, "/favicon-192.png")}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Montserrat:wght@800;900&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${href(site, "/css/site.css")}">
  <script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(site.analyticsId)}"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtml(site.analyticsId)}');</script>
  ${extraHead}
  ${json ? jsonLd(json) : ""}
</head>
<body>
  ${header(site, current)}
  <main id="content">
    ${body}
  </main>
  ${footer(site)}
  ${script}
</body>
</html>
`;
}

function subscribe(site) {
  return `<aside class="subscribe">
  <div>
    <h2>Subscribe to Cards Watch</h2>
    <p>New odds breakdowns, chase showcases, market stories, and card history land on the YouTube channel first. The same embed on each page works once a private upload is public.</p>
  </div>
  <a class="button" href="${escapeHtml(site.channelUrl)}?sub_confirmation=1" rel="noopener noreferrer">Subscribe on YouTube</a>
</aside>`;
}

export function renderHome(site, videos) {
  const featured = videos.filter((video) => video.featured);
  const json = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.name,
    url: absoluteUrl(site, "/"),
    description: site.description,
    publisher: {
      "@type": "Organization",
      name: site.name,
      url: site.channelUrl,
      sameAs: [site.channelUrl],
    },
  };
  const body = `<section class="hero">
    <p class="eyebrow">YouTube channel · trading cards</p>
    <h1>Odds, chase cards, and the sales behind them.</h1>
    <p class="lede">${escapeHtml(site.description)}</p>
    <div class="hero-actions">
      <a class="button" href="${escapeHtml(site.channelUrl)}?sub_confirmation=1" rel="noopener noreferrer">Subscribe on YouTube</a>
      <a class="button button-ghost" href="#latest">Latest videos</a>
    </div>
    <p class="hero-note">Every figure on a video page is copied from that video's verified lock file. Set and tier odds cover any card in that insert or tier, not one specific card or player. Odds are long-run averages. Not financial advice.</p>
  </section>
  <section class="band" aria-label="Browse">
    <div>
      <h2>Reference</h2>
      <ul class="link-row">
        <li><a href="${href(site, "/calendar/")}">Release calendar</a></li>
        <li><a href="${href(site, "/checklists/")}">Checklists</a></li>
        <li><a href="${href(site, "/odds/")}">Odds</a></li>
        <li><a href="${href(site, "/sets/")}">Set breakdowns</a></li>
      </ul>
    </div>
    <div>
      <h2>Category</h2>
      <ul class="link-row">
        ${site.categories
          .map(
            (item) =>
              `<li><a href="${href(site, `/category/${item.slug}/`)}">${escapeHtml(item.name)}</a></li>`,
          )
          .join("")}
      </ul>
    </div>
    <div>
      <h2>Format</h2>
      <ul class="link-row">
        ${site.formats
          .map(
            (item) =>
              `<li><a href="${href(site, `/format/${item.slug}/`)}">${escapeHtml(item.name)}</a></li>`,
          )
          .join("")}
      </ul>
    </div>
  </section>
  <section>
    <div class="section-head">
      <h2>Featured breakdowns</h2>
      <p>Longer reads and official-sheet breakdowns.</p>
    </div>
    ${grid(site, featured)}
  </section>
  <section id="latest">
    <div class="section-head">
      <h2>Latest videos</h2>
      <label class="search">Search <input id="q" type="search" placeholder="Set, player, or format" autocomplete="off"></label>
    </div>
    <p id="empty" class="empty" hidden>No videos match that search.</p>
    ${grid(site, videos)}
  </section>
  ${subscribe(site)}`;
  return shell({
    site,
    title: "Cards Watch · Odds, chases, and card history",
    description: site.description,
    path: "/",
    image: site.defaultImage,
    alt: site.defaultImageAlt,
    json,
    body,
    current: "/",
    script: `<script src="${href(site, "/js/home.js")}" defer></script>`,
  });
}

export function renderHub(site, hub, videos, kind) {
  const path = kind === "category" ? `/category/${hub.slug}/` : `/format/${hub.slug}/`;
  const kicker = kind === "category" ? "Category" : "Format";
  const json = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: hub.name,
    description: hub.description,
    url: absoluteUrl(site, path),
    isPartOf: { "@type": "WebSite", name: site.name, url: absoluteUrl(site, "/") },
  };
  const body = `<header class="page-head">
    <p class="eyebrow">${kicker}</p>
    <h1>${escapeHtml(hub.name)}</h1>
    <p class="lede">${escapeHtml(hub.description)}</p>
  </header>
  ${grid(site, videos)}
  ${subscribe(site)}`;
  return shell({
    site,
    title: `${hub.name} · Cards Watch`,
    description: hub.description,
    path,
    image: videos.find((video) => video.image)?.image || site.defaultImage,
    alt: videos.find((video) => video.image)?.imageAlt || site.defaultImageAlt,
    json,
    body,
    current: path,
  });
}

function anchor(heading) {
  return heading
    .toLowerCase()
    .replaceAll("&", "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function renderTable(table) {
  const heads = table.columns
    .map((column) => `<th scope="col"${EMPHASIS.has(column) ? ' class="emphasis"' : ""}>${escapeHtml(column)}</th>`)
    .join("");
  const body = table.rows
    .map((row) => {
      const cells = row
        .map((cell, index) => {
          const column = table.columns[index];
          const className = EMPHASIS.has(column) ? ' class="emphasis"' : "";
          const text = String(cell);
          const inner = /^https:\/\//.test(text) ? external(text, new URL(text).host) : escapeHtml(text);
          if (index === 0) return `<th scope="row"${className}>${inner}</th>`;
          return `<td${className}>${inner}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
  return `<div class="table-scroll">
    <table>
      <caption>${escapeHtml(table.caption)}</caption>
      <thead><tr>${heads}</tr></thead>
      <tbody>${body}</tbody>
    </table>
  </div>`;
}

function relatedCards(site, video, videos) {
  const related = videos
    .filter((item) => item.slug !== video.slug && item.categories.some((category) => video.categories.includes(category)))
    .slice(0, 3);
  if (related.length === 0) return "";
  return `<section>
    <h2>More in this category</h2>
    ${grid(site, related)}
  </section>`;
}

export function renderVideo(site, video, videos, set = null) {
  const path = `/videos/${video.slug}/`;
  const pageUrl = absoluteUrl(site, path);
  const thumb = imageUrl(site, video);
  const name = displayTitle(video);
  const videoObject = {
    "@type": "VideoObject",
    "@id": `${pageUrl}#video`,
    name,
    description: video.summary,
    thumbnailUrl: thumb,
    uploadDate: video.date,
    embedUrl: embedUrl(video),
    url: watchUrl(video),
    publisher: { "@type": "Organization", name: site.name, url: site.channelUrl },
  };
  if (video.duration) videoObject.duration = video.duration;
  const article = {
    "@type": "Article",
    "@id": `${pageUrl}#article`,
    headline: name,
    description: video.summary,
    datePublished: video.date,
    image: thumb,
    author: { "@type": "Organization", name: site.name, url: site.channelUrl },
    publisher: { "@type": "Organization", name: site.name, url: site.channelUrl },
    mainEntityOfPage: pageUrl,
    about: video.topic,
  };
  const sections = [];
  if (video.takeaways.length) sections.push(["takeaways", "Key takeaways"]);
  for (const table of video.tables) sections.push([anchor(table.heading), table.heading]);
  if (video.chaseCards.length) sections.push(["chase-cards", "Chase cards"]);
  if (video.sources.length || video.credits.length) sections.push(["sources", "Sources"]);
  sections.push(["notes", "Notes"]);

  const onPage =
    sections.length > 2
      ? `<nav class="onpage" aria-label="On this page">${sections
          .map(([id, label]) => `<a href="#${id}">${escapeHtml(label)}</a>`)
          .join("")}</nav>`
      : "";

  const figure = video.image
    ? `<figure class="still">
        <img src="${href(site, video.image)}" alt="${escapeHtml(video.imageAlt)}" width="1280" height="720" fetchpriority="high" decoding="async">
      </figure>`
    : "";

  const withheld =
    video.figures === "withheld"
      ? `<aside class="callout callout-warn"><p>This upload is in the channel log, but the site bundle has no verified odds or value lock for it. This page does not publish a sourced odds or price table. The heading is the video's title.</p></aside>`
      : "";

  const correction = video.correction
    ? `<aside class="callout"><p>${escapeHtml(video.correction.text)} <a href="${href(site, `/videos/${video.correction.slug}/`)}">Read the sourced breakdown</a>.</p></aside>`
    : "";

  const takeaways = video.takeaways.length
    ? `<section id="takeaways"><h2>Key takeaways</h2><ul class="takeaways">${video.takeaways
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join("")}</ul></section>`
    : "";

  const tables = video.tables
    .map(
      (table) => `<section id="${anchor(table.heading)}">
        <h2>${escapeHtml(table.heading)}</h2>
        <p>${escapeHtml(table.intro)}</p>
        ${renderTable(table)}
      </section>`,
    )
    .join("");

  const chases = video.chaseCards.length
    ? `<section id="chase-cards"><h2>Chase cards</h2><ul class="chase">${video.chaseCards
        .map(
          (card) => `<li><h3>${escapeHtml(card.name)}</h3><p>${escapeHtml(card.detail)}</p></li>`,
        )
        .join("")}</ul></section>`
    : "";

  const sourceList = video.sources.length
    ? `<ol class="sources">${video.sources
        .map((source) => {
          const note = source.note ? ` — ${escapeHtml(source.note)}` : "";
          return `<li>${external(source.url, source.name)}${note}</li>`;
        })
        .join("")}</ol>`
    : "";
  const credits = video.credits.length
    ? `<h3>Image credits</h3><ul>${video.credits.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`
    : "";
  const sources =
    sourceList || credits
      ? `<section id="sources"><h2>Sources</h2>${sourceList}${credits}</section>`
      : "";

  const extraNotes = video.notes.map((note) => `<li>${escapeHtml(note)}</li>`).join("");
  const notes = `<section id="notes">
    <h2>Notes</h2>
    <ul class="notes">
      <li>Odds are long-run averages, not guarantees for any pack, box, or card.</li>
      <li>Not financial advice.</li>
      ${extraNotes}
    </ul>
  </section>`;

  const crumbs = video.categories
    .map((slug) => {
      const category = categoryBySlug(site, slug);
      return `<a href="${href(site, `/category/${slug}/`)}">${escapeHtml(category.name)}</a>`;
    })
    .join('<span aria-hidden="true"> / </span>');

  const body = `<article class="video-page">
    <p class="crumbs"><a href="${href(site, "/")}">Home</a> <span aria-hidden="true">/</span> ${crumbs}</p>
    <p class="meta">${pills(site, video)}<time datetime="${video.date}">${escapeHtml(formatDate(video.date))}</time></p>
    <h1>${escapeHtml(name)}</h1>
    <p class="lede">${escapeHtml(video.summary)}</p>
    ${withheld}
    ${correction}
    ${figure}
    <div class="player">
      <iframe src="${embedUrl(video)}" title="${escapeHtml(name)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
    </div>
    <p class="player-note">Some uploads stay private until they are published. This embed uses the video id, so the player works once the video is public. <a href="${watchUrl(video)}" rel="noopener noreferrer">Open it on YouTube</a>.</p>
    ${onPage}
    ${video.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}
    ${takeaways}
    ${tables}
    ${chases}
    ${sources}
    ${notes}
    ${
      set
        ? `<nav class="onpage" aria-label="This set"><a href="${href(site, `/sets/${set.slug}/`)}">Set breakdown</a><a href="${href(site, `/checklists/${set.slug}/`)}">Checklist</a><a href="${href(site, `/odds/${set.slug}/`)}">Odds</a><a href="${href(site, "/calendar/")}">Release calendar</a></nav>${amazonLinks(site, [{ label: set.name, query: set.amazonQuery }, ...site.supplies])}`
        : ""
    }
  </article>
  ${relatedCards(site, video, videos)}
  ${subscribe(site)}`;

  return shell({
    site,
    title: `${name} · Cards Watch`,
    description: video.summary,
    path,
    image: video.image || site.defaultImage,
    alt: imageAlt(site, video),
    type: "article",
    json: { "@context": "https://schema.org", "@graph": [videoObject, article] },
    body,
    current: path,
  });
}

export function renderAbout(site, videos) {
  const body = `<header class="page-head">
    <p class="eyebrow">About</p>
    <h1>About Cards Watch</h1>
    <p class="lede">Cards Watch is a faceless YouTube channel about trading cards: news, pack and box odds, chase cards, market stories, and card history. Sports comes first. Pokémon and non-sports sets are part of the channel too.</p>
  </header>
  <div class="prose">
    <p>This site is the written companion to the videos. Each video page embeds the YouTube upload and, when a verified lock file exists, reprints the odds or prices from that file. The site does not invent a ratio, a sale price, or a population.</p>
    <h2>How the numbers are used</h2>
    <p>Odds are printed the way the lock file's "covers" line describes them. A set or tier ratio covers any card in that insert or tier. It is not the odds of one specific card or one player. A specific card is rarer than the tier rate, and the lock files say Topps often does not publish per-card odds.</p>
    <p>Odds are long-run averages from the cited sheet or hobby-site reprint, not a promise about the next box. Where a page shows arithmetic, it is labeled as arithmetic from those locked inputs.</p>
    <p>Not financial advice. A past auction result is not an appraisal, and a store-versus-resale note is not a purchase recommendation.</p>
    <h2>Voiceovers</h2>
    <p>Voiceovers on Cards Watch are AI-generated text-to-speech. Card and box photos in the videos are real product, preview, or auction photos, as credited on each page.</p>
    <h2>The channel</h2>
    <p>There are ${videos.length} video pages here, not counting uploads the channel log marks as deleted or replaced. Watch the channel on <a href="${escapeHtml(site.channelUrl)}" rel="noopener noreferrer">YouTube</a>.</p>
  </div>
  ${subscribe(site)}`;
  return shell({
    site,
    title: "About · Cards Watch",
    description: "What Cards Watch covers, how odds and prices are sourced, and the AI voiceover disclosure.",
    path: "/about/",
    image: site.defaultImage,
    alt: site.defaultImageAlt,
    json: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "About Cards Watch",
      url: absoluteUrl(site, "/about/"),
      description: "What Cards Watch covers and how its odds and prices are sourced.",
    },
    body,
    current: "/about/",
  });
}

export function renderContact(site) {
  const body = `<header class="page-head">
    <p class="eyebrow">Contact</p>
    <h1>Contact</h1>
    <p class="lede">Cards Watch does not list a separate email inbox on this site. The channel replies on YouTube.</p>
  </header>
  <div class="prose">
    <p>Use the <a href="${escapeHtml(site.channelUrl)}" rel="noopener noreferrer">Cards Watch channel</a>, or comment on the video the note is about. If an upload is still private, the comment box appears once it is public.</p>
    <h2>Corrections</h2>
    <p>Figures on a video page come from that video's lock file, and each source is linked at the bottom of the page. This site will not replace a locked number with an estimate. A corrected video gets a new data file; deleted and replaced uploads do not keep a page.</p>
  </div>
  ${subscribe(site)}`;
  return shell({
    site,
    title: "Contact · Cards Watch",
    description: "How to reach Cards Watch on YouTube, and how corrections to a locked figure are handled.",
    path: "/contact/",
    image: site.defaultImage,
    alt: site.defaultImageAlt,
    json: {
      "@context": "https://schema.org",
      "@type": "ContactPage",
      name: "Contact Cards Watch",
      url: absoluteUrl(site, "/contact/"),
    },
    body,
    current: "/contact/",
  });
}

export function renderNotFound(site) {
  const body = `<header class="page-head">
    <p class="eyebrow">404</p>
    <h1>That page is not on the site.</h1>
    <p class="lede">The video may have been deleted or replaced, or the address may be mistyped.</p>
    <p><a class="button" href="${href(site, "/")}">Back to the latest videos</a></p>
  </header>`;
  return shell({
    site,
    title: "Page not found · Cards Watch",
    description: "This Cards Watch page does not exist.",
    path: "/404.html",
    image: site.defaultImage,
    alt: site.defaultImageAlt,
    extraHead: `<meta name="robots" content="noindex">`,
    body,
    current: "",
  });
}

export function renderSitemap(urls) {
  const body = urls
    .map(
      (url) => `  <url><loc>${escapeHtml(url.loc)}</loc><lastmod>${url.lastmod}</lastmod></url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export function renderRobots(site) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl(site, "/sitemap.xml")}\n`;
}
