# Cards Watch

Static companion site for the [Cards Watch](https://www.youtube.com/@cardswatch) YouTube channel. The channel covers trading-card news, pack and box odds, chase cards, market stories, and card history. Sports comes first. Pokémon and non-sports sets are included too.

The site is a dependency-free Node build, the same approach as [veganrecipe-app](https://github.com/secretdevlab/veganrecipe-app): one content file per video, HTML written to `_site/`, and a GitHub Actions workflow that deploys that folder to GitHub Pages. There is no CNAME yet. The public URL is configured in `site.json` and is currently `https://secretdevlab.github.io/cardswatch-site`.

Voiceovers on the channel are AI-generated. That is stated in the footer of every page and on the About page.

## Build

Requires Node.js 20 or newer. There are no npm dependencies.

```bash
node scripts/build.mjs
node scripts/check.mjs
```

`npm run build` and `npm run check` do the same thing. The site is written to `_site/`. Preview it with:

```bash
npm run preview
```

That rebuilds with `SITE_URL=http://127.0.0.1:4173` so links work at the server root, then serves `_site/` on port 4173. The committed `site.json` URL is what production uses. Run `npm run check` against a production build (`npm run build` with `SITE_URL` unset) before pushing.

`scripts/check.mjs` fails the build if a locked "Covers" or "Applies to" cell is missing from the page, JSON-LD does not match the video file, a deleted or replaced video id appears, an internal link is broken, or the canonical URL is not under the configured site URL.

## Add a video

After a video is uploaded, add one JSON file and one image. Do not edit the HTML. The next build picks the file up.

1. Copy `videos/_template.json` to `videos/<slug>.json`. The slug is lowercase words separated by hyphens, and it must match the file name (`topps-royalty-wwe-odds.json` has `"slug": "topps-royalty-wwe-odds"`). Files whose names start with `_` are ignored.
2. Fill in the fields below from that video's lock file (`odds_lock.txt` or `value_lock.txt`), plus the title, description, and sources that shipped with it. Use only those numbers. Do not invent an odds ratio, a price, a population, or a date.
3. Save the thumbnail as `assets/images/<videoId>.jpg` and point `image` at `/images/<videoId>.jpg`. YouTube thumbnails here are 1280×720.
4. Set `sortIndex` to one higher than the highest `sortIndex` already in `videos/`. The home page lists videos with the highest index first.
5. Run `node scripts/build.mjs` and `node scripts/check.mjs`.
6. Commit the JSON file and the image, then push to `main`. GitHub Actions publishes the site.

### What must not go in a video file

- An odds ratio, price, print run, or population that is not in the lock file.
- A tier or insert rate written as one player's or one card's odds. The "Covers" cell has to say the rate covers any card in that insert or tier, in the lock file's own wording.
- A print run described as a pull rate. If the lock says the number is a checklist serial, the table kind is `print-run` and the intro says the numbers are not pull odds.
- A deleted or replaced upload. `site.json` lists those video ids under `excludedVideoIds`. The current list is `1qTcLkFrspk` (deleted) and `ZaDvGyTnB98` (replaced by the MLS Black & White remake). Do not add a page for either id.
- Arithmetic that is not labeled as arithmetic from locked inputs. Use table kind `math` and put the word "arithmetic" in the intro.

If a video is real but the bundle has no lock file, set `"figures": "withheld"`, leave `tables` and `chaseCards` empty, and do not repeat title figures as a sourced table. Four early uploads are filed that way.

### Video file

| Field | Required | Notes |
| --- | --- | --- |
| `slug` | yes | Matches the file name. |
| `videoId` | yes | 11-character YouTube id. The embed is `https://www.youtube.com/embed/<id>`, so a private upload still plays once it is public. |
| `title` | yes | The video title. This is the H1 and the Article headline. |
| `date` | yes | `YYYY-MM-DD`. |
| `sortIndex` | yes | Integer. Higher is newer. Must be unique. |
| `topic` | yes | The channel-log topic line. |
| `summary` | yes | Meta description and the VideoObject description. Say what a ratio covers if the page states one. |
| `categories` | yes | One or more of `sports`, `pokemon`, `non-sports`. A video can be in more than one. Sports is listed first in the nav. |
| `format` | no | `odds-breakdowns`, `chase-showcases`, `market-stories`, `card-history`, or `news`. Use `null` when the upload has no lock file and should not be filed on a format hub. |
| `featured` | yes | `true` or `false`. Featured videos are the row under the home-page hero. |
| `figures` | yes | `locked` when a lock file backs the page. `withheld` when it does not. Withheld pages cannot include tables or chase cards. |
| `duration` | no | ISO 8601, such as `PT8M25S`, only when the channel log states a length. Otherwise `null`. |
| `image` | no | `/images/<videoId>.jpg`. Omit it, or set `null`, when there is no thumbnail. The Open Graph image then falls back to `/images/og-default.png`. |
| `imageAlt` | with image | What the thumbnail shows. |
| `paragraphs` | yes | Intro paragraphs. Plain text. The build escapes HTML. |
| `takeaways` | yes | Short locked facts. |
| `tables` | yes | See table kinds below. |
| `chaseCards` | yes | Objects with `name` and `detail`. Say when a pictured card is an example of a tier rather than the subject of the rate. |
| `sources` | yes | Objects with `name`, `url` (`https://`), and `note`. |
| `credits` | yes | Image-credit lines. An empty array is allowed. |
| `notes` | yes | Extra caveats from the lock, such as a sheet disclaimer. |
| `correction` | no | `null`, or `{ "text": "...", "slug": "<other-video-slug>" }` when a later page is the sourced version. |

The build also adds two notes to every video page: odds are long-run averages, not guarantees, and the page is not financial advice.

### Table kinds

| `kind` | Required column or intro | Use for |
| --- | --- | --- |
| `odds` | A `Covers` column, no empty cell | Pack or box odds. The cell says any card in that insert or tier, not one player. |
| `sales` | An `Applies to` column | A reported sale. Name the grade, cert, or copy the price belongs to. |
| `prices` | An `Applies to` column | Store prices and resale medians. Say which product the figure belongs to. |
| `facts` | A `What it refers to` column | Confirmed product facts, including preview serials that are not odds. |
| `print-run` | Intro contains "not pull odds" | Checklist numbering. Do not call these odds. |
| `config` | None beyond heading, intro, caption, and rows | Box configuration and list price. |
| `math` | Intro contains "arithmetic" | A figure derived from locked inputs. Say which odds row it inherits. |

A cell that is only an `https://` URL is rendered as a link. Every other cell is plain text.

### Categories and formats

Categories live in `site.json`: Sports, Pokémon, Non-Sports. Formats: Odds Breakdowns, Chase Showcases, Market Stories, Card History, News. Each one with at least one video gets a page at `/category/<slug>/` or `/format/<slug>/`. To add a category or format, add it to `site.json` and use its slug in a video file.

## Base URL

`site.json` has one public URL:

```json
"url": "https://secretdevlab.github.io/cardswatch-site"
```

The path in that URL is the link prefix. Production links look like `/cardswatch-site/videos/<slug>/`. Canonical, Open Graph, sitemap, and robots URLs use the full `url`. When a custom domain is served from the root, change `url` to `https://example.com` with no path. Links then start at `/videos/<slug>/`. Set `SITE_URL` in the environment to override `site.json` for a build without editing the file. `npm run preview` does that for localhost.

Do not add a `CNAME` file until a domain is actually chosen. The workflow does not write one.

## Hosting on GitHub Pages

The workflow `.github/workflows/pages.yml` builds the site and runs the check on every push and pull request. On a push to `main` it uploads `_site` and deploys to GitHub Pages. The source is GitHub Actions. There is no `CNAME`.

### Pages settings

Do this once, in order. No custom domain step belongs here.

1. Open the repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**. Pushing `.github/workflows/pages.yml` to `main` is what that source runs. If the first deploy fails because Pages is not enabled yet, set the source to GitHub Actions and re-run the failed **Pages** workflow.
3. Do not enter a custom domain. Leave the custom-domain field empty. This repository does not contain a `CNAME` file, and the build does not create one.
4. After the **Pages** workflow on `main` succeeds, the site is at `https://secretdevlab.github.io/cardswatch-site/`.

`github.io` is already served over HTTPS. There is no DNS change and no "Enforce HTTPS" step for a custom domain, because no custom domain is configured.

### When a domain is chosen later

The domain name is not in the repo. `site.json` `url` is the only base URL. Do not add a `CNAME` file until the name is final.

1. Set `url` in `site.json` to `https://` plus the domain, with no path and no trailing slash. Push to `main` so canonical URLs, the sitemap, and `robots.txt` use the new origin.
2. Add a `CNAME` file in the repository root containing only the bare domain, one line, no `https://`.
3. In **Settings → Pages**, under **Custom domain**, enter that same domain and save.
4. At GoDaddy, remove any parking A or AAAA records for the apex, then add:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| CNAME | `www` | `secretdevlab.github.io` |

5. After the Pages DNS check succeeds, enable **Enforce HTTPS**.

Until those steps, keep `url` at `https://secretdevlab.github.io/cardswatch-site`.

## Add a set

Release calendar, checklist, odds, and set-breakdown pages are generated from one file per release. Copy `sets/_template.json` to `sets/<slug>.json`. The file name must match `slug`.

Use only figures already sourced for that product. If a date, pack count, or price is not in the source, set it to `null` or the string `TBD`. Set `oddsStatus` to `not-posted` when the Topps or Panini sheet is not available, and leave `odds` as an empty array. The odds page then says "Odds not yet posted."

When `oddsStatus` is `posted`, every odds object needs `row`, `box`, `odds`, and `covers`. The covers line must say the rate applies to any card in that insert or tier. `msrpOfficial` should be true only when a manufacturer page or official launch listing states the price. Other prices still display, with a note that they are not an official MSRP, and the calendar's MSRP column shows TBD.

`amazonQuery` is the Amazon search phrase. The build adds `tag` from `site.json` (`amazonTag`). Do not paste a tracking link from somewhere else.

Run `node scripts/build.mjs` and `node scripts/check.mjs`.

Copy on the site stays factual. Do not add a buy, trap, or "worth it" line.

## Layout

Video files live in `videos/`. Set files live in `sets/`. Thumbnails live in `assets/images/`. `scripts/build.mjs` writes the HTML, sitemap, and robots.txt from `site.json` `url`. `scripts/content.mjs` loads the video and set files. `scripts/render.mjs` and `scripts/sections.mjs` write the pages. `site.json` holds the channel URL, the analytics id, the Amazon tag, and the public site URL.
