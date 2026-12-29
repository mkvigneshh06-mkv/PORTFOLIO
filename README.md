# Night Radio

M K Vignesh's portfolio. A radio sits on a window sill above a city. Each station is a section, and turning the dial moves the night from dusk to sunrise.

Built with Astro and TypeScript. The city is drawn on a canvas and the music is made in the browser, so there are no image or audio files to load. It uses no trackers, no cookies and nothing from other websites.

## Run it

You need [Node.js](https://nodejs.org) 22.23.4 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:4321.

## Change the content

All the words are in `src/content`. Save a file and the page updates.

| To change | Edit |
|---|---|
| Name, email, links | `profile.ts` |
| The short text on each station | `stations.ts` |
| Projects | `projects.ts` |
| Research | `research.ts` |
| Resume page | `resume.ts` |

The letter on the About page is in `src/pages/about.astro`.

Each fact in `projects.ts` and `research.ts` has a `source` note saying where it came from. Keep it up to date. Visitors never see it.

### Replace the resume PDF

The public PDF must not contain your phone number. This makes a clean public copy from a private one:

```powershell
python scripts/public-pdf.py make "reference/your-private-resume.pdf" "path/to/Carlito-Regular.ttf"
```

It needs Python with PyMuPDF (`pip install pymupdf`) and the free Carlito font. The script checks the copy for phone numbers in text, links and metadata, and stops if it finds one. Afterwards run `npm test`, and look at the new PDF yourself.

Keep private copies in `reference`. Git ignores PDFs there.

## Test it

```powershell
npm test
```

```powershell
npm run build
```

`npm run build` also fails if any page could load more than 150 KB of compressed JavaScript.

The browser tests need the browsers once:

```powershell
npx playwright install firefox webkit
```

Then, after a build:

```powershell
npm run test:e2e
```

They use your installed Chrome. `bash scripts/test-all.sh` runs every check at the same time.

Other useful scripts, run while `npx astro preview --port 4329` is open:

| Script | What it does |
|---|---|
| `node scripts/lighthouse.mjs 3` | Scores every page with phone settings, three runs each |
| `node scripts/smoothness.mjs` | Measures the animation on a slowed-down processor |
| `node scripts/render-audio.mjs out` | Saves the music as WAV files and checks the levels |
| `node scripts/share-image.mjs` | Redraws the share image and icons |

## Put it online

The build is a folder of plain files, `dist`. Any static host works.

### On Vercel

Import the GitHub repository. `vercel.json` holds the settings, and the site picks up its address from Vercel, so there is nothing to fill in. Every push to `main` then updates the live site. If you add your own domain, set `SITE_URL` to it in the project's environment variables.

### Anywhere else

1. Set the site's address, then build. Links in the sitemap and share previews need it.

   ```powershell
   $env:SITE_URL = "https://your-address.example"; npm run build
   ```

2. Upload the contents of `dist`. On Cloudflare Pages or Netlify, use `npm run build` as the build command, `dist` as the output folder, and add `SITE_URL` to the environment settings.
3. Set the host's "page not found" page to `404.html` if it doesn't pick it up by itself.

The site expects to be at the root of its address, not in a subfolder.

## How it is organised

- `src/lib/tuning`: the one place that knows the frequency. Dial, knob, scroll, keys and presets write to it. Everything else reads from it.
- `src/lib/scene`: the city, weather and wet glass.
- `src/lib/audio`: the theme and how each station changes its mix.
- `src/lib/ui`: connects the page to the parts above.
- `DESIGN.md`: colours, type and rules for new work.

There are three stations the site doesn't mention. They are described in the design document.
