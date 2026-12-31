# Tatvam Overseas Inc — Site Operations

## IndexNow Submission

After each deploy, run the following command from the project root to notify Bing and other IndexNow-compatible search engines of updated URLs:

```bash
node scripts/indexnow.js
```

**Key details:**
| Field | Value |
|---|---|
| IndexNow Key | `7f93c70d8bce896d27c605318f084300` |
| Key file URL | `https://www.tatvamoverseasinc.com/7f93c70d8bce896d27c605318f084300.txt` |
| API Endpoint | `https://api.indexnow.org/IndexNow` |
| URLs submitted | All 38 URLs from `sitemap.xml` |

**Requirements:** Node.js v18+ (uses built-in `fetch`; also works on older Node via the `https` fallback).

**No install needed** — the script uses only Node.js built-in modules.

---

## Bing Webmaster Tools

> **TODO(owner):** To enable Bing verification, go to [Bing Webmaster Tools](https://www.bing.com/webmasters/), add your site, and paste the meta code below into this README or tell your developer to add:
> ```html
> <meta name="msvalidate.01" content="YOUR_CODE_HERE">
> ```
> to the `<head>` of `index.html` only.

---

## Robots.txt

The live `robots.txt` explicitly allows Googlebot, Bingbot, OAI-SearchBot, Claude-SearchBot, and PerplexityBot.
Sitemap is listed at: `https://www.tatvamoverseasinc.com/sitemap.xml`

---

## Microsoft Clarity Setup & Analytics Integration

Microsoft Clarity provides heatmap visualization, session recording, and click analytics while preserving visitor privacy.

### 1. How to Find & Configure Your Clarity Project ID
1. Sign in to [Microsoft Clarity](https://clarity.microsoft.com/) using your Microsoft or Google account.
2. Click **+ Add new project**, enter `Tatvam Overseas Inc` and website URL `https://www.tatvamoverseasinc.com`.
3. Go to **Settings** → **Overview** → copy your unique alphanumeric **Project ID** (e.g., `n8z7k2m9px`).
4. In `js/components.js`, set:
   ```javascript
   const TODO_CLARITY_ID = 'YOUR_PROJECT_ID_HERE';
   ```
   *(Note: While left blank, the lazy-loading listener is configured but does not load any external scripts until an ID is specified).*

### 2. Linking Clarity with Google Analytics 4 & Bing Webmaster Tools
- **Google Analytics 4**:
  1. In Clarity Dashboard, go to **Settings** → **Integrations** → **Google Analytics**.
  2. Click **Connect Google Analytics**, sign into your Google account with access to GA4 property `G-2C5PC2BWQJ`.
  3. Select property `Tatvam Overseas Inc` and confirm. Clarity will automatically link session replay links directly into GA4 custom dimensions.
- **Bing Webmaster Tools**:
  1. In Clarity Dashboard, go to **Settings** → **Integrations** → **Bing Webmaster Tools**.
  2. Authenticate to sync organic search impressions and ranking queries alongside heatmaps.

### 3. Privacy & Text Masking Configuration
- By default in the site code, sensitive forms (`#contactForm` and `#newsletter-form`) and user inputs carry `data-clarity-mask="True"` so phone numbers, names, and emails are masked.
- To enforce site-wide or page-specific masking in the Clarity portal:
  1. Go to **Settings** → **Masking**.
  2. Set default masking to **Balanced** or **Strict**.
  3. Under **Custom Masking**, you can add URL regex (such as `.*contact.*`) to mask all text elements on specific transactional pages if needed.

### 4. Key Sections & Metrics to Monitor
1. **RFQ Quotation Form (`/contact`)**:
   - Inspect drop-offs on material specifications (product grade, size/thickness, and quantity inputs).
   - Check form validation error states.
2. **Mobile Sticky Bottom Bar & WhatsApp CTAs**:
   - Check click heatmaps for the sticky bottom bar on mobile (`Call`, `WhatsApp`, `Get Quote`).
   - Monitor WhatsApp conversion clicks across product hubs, blog posts, and calculator pages.
3. **Product Inventory Hubs & Weight Calculator**:
   - Observe engagement on grade comparison tables and interactive weight calculation tools.

---

## Asset Minification & Cache Versioning (`vercel.json`)

- `/assets/*`, `/css/*`, and `/js/*` are served with `Cache-Control: public, max-age=31536000, immutable`.
- HTML files reference minified assets (`/css/style.min.css?v=20261208` and `/js/*.min.js?v=20261208`).
- Whenever updating `css/style.css` or `js/*.js`, regenerate the `.min.*` files using `npx --yes esbuild <file> --minify --outfile=<min-file>` (no dev dependencies added to `package.json`) and bump the `?v=YYYYMMDD` query string in HTML files so browsers fetch the updated asset immediately.
- Original unoptimized images are archived in `src-images/` (excluded from Vercel deployment via `.vercelignore`).

---

## Weekly SEO & Technical Health Check (`scripts/health-check.js`)

Automated via `.github/workflows/health-check.yml` every Monday at `03:00 UTC` (and manually via `workflow_dispatch`). Uses Node.js built-ins only.

### Run Locally
```bash
node scripts/health-check.js https://www.tatvamoverseasinc.com
```

### How to Read Results
- Every check prints `PASS: ...` or `FAIL: ...`.
- The script exits with code `0` when all checks pass and `1` on any `FAIL` (which triggers GitHub's default workflow failure email to the repository owner and uploads `health-check-report.txt` as an artifact).
- It checks live sitemap URLs for HTTP `200` (no redirects), `noindex`, self-referencing canonicals, title/description lengths and duplicates, single `H1`, valid JSON-LD and `FAQPage` parity, `<img>` `alt`/`width`/`height`, broken/relative/`.html` internal links, orphan HTML files, and `200` status on `/market-notes` external source links.

### Search Console Monitoring Thresholds
- **Ignore noise:** Do not act on fluctuations under **5 clicks** or on pages with fewer than **100 impressions**.
- **Investigate:** Investigate drops of **30% or more over 28 days** on pages with **100 or more impressions** (check indexing, canonicals, SERP competition, and technical health first).
