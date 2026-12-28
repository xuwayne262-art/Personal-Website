# Wayne Xu, on a desk

A personal portfolio you explore as a white desk: an iPad, an iPhone, a small market display and AirPods. The devices are 3D objects, and their screens are real, usable interfaces.

Next.js 16, React 19, TypeScript, Three.js (React Three Fiber), Motion and Zustand. No database.

It is separate from UCSDPlans. It shows ucsdplans.com in a frame, and reads nothing from its database or accounts.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

```bash
npm run typecheck
npm run build && npm start
```

Node 20.9 or newer. No environment variables are needed.

## Change what it says

| What | Where |
| --- | --- |
| Name, intro, links, interests, skills | `src/config/site.ts` |
| LinkedIn | `links.linkedin` in `site.ts`. Empty hides the app and every button. |
| Résumé | `node tools/resume.mjs` prints it from `site.ts`. To use your own PDF, put it in `public/files` and set `links.resume`. Empty hides it. |
| Headshot | Put a 3:4 photo and a square crop in `public/img`, set `person.headshot` and `person.avatar`. Empty shows the WX monogram. |
| Wallpapers | `wallpapers` in `site.ts`. The first one is the default. Photos work too. |
| Companies | `watchlist` in `site.ts`. `rotate: true` puts one on the desk display. |
| News sources | `src/config/feeds.ts` |
| GitHub projects | Only the repositories named in `shown` in `app/api/github/route.ts` appear. Add a name there to show another. |
| Notes | `content/notes/<name>.en.md` and `<name>.zh.md`. A new file is a new note. Folders are in `src/content/folders.ts`. |
| Files app | `src/content/files.ts` |
| Calendar | `src/content/week.ts`. An illustrative week, labelled as one. Keep real plans out of it. |
| UCSDPlans case study | `src/content/case-study.ts` |
| Music | `src/lib/audio.ts` and `public/audio` |

Text is written in English and Chinese side by side.

## Market data

**With no key** the site embeds TradingView's free widget. Prices are delayed, and TradingView does not carry Korean listings, so SK hynix and Samsung show the exchange clock instead of a price.

**With `TWELVEDATA_API_KEY`** the site draws its own charts (1D to ALL) and the watchlist, home-screen widget and desk display show prices. `FINNHUB_API_KEY` is optional and adds US quotes and market capitalisation.

- Keys stay on the server, in `src/lib/server/market.ts`. The browser only sees this site's own `/api/market/*`.
- Answers are cached: quotes 15 minutes while a market is open, daily charts 6 hours and longer.
- Twelve Data's free plan is for internal use, not public display. Check that your plan allows display before adding a key to the public site. Korean stocks need a higher plan. Finnhub has similar terms.
- If a provider fails, the last good quote stays with its own time. If there never was one, the site says so. It never estimates a price.

## News

`/api/news` reads the publishers' own public RSS feeds every 15 minutes and shows a headline, a short summary, the source and the time, and links to the original. A feed that fails is skipped.

## UCSDPlans in Safari

`/api/embed` checks whether ucsdplans.com allows framing. If it does, Safari shows the live site. If it refuses or does not answer, Safari shows a picture of the home page with a working demo and a link. If you ever add `X-Frame-Options` or a CSP `frame-ancestors` to UCSDPlans, allow this site's address there or the demo takes over.

The demo (`public/data/courses.json`) holds 290 real courses copied from UCSDPlans' public data. It is a snapshot and does not update. RateMyProfessors ratings are left out.

## Deploy to Vercel

1. Push this folder to a new GitHub repository.
2. In Vercel choose Add New, Project, and import it. The defaults are right.
3. Add any variables from `.env.example` you want.
4. Deploy. Set `NEXT_PUBLIC_SITE_URL` once you have a custom domain.

Do not import it into the UCSDPlans project or point the ucsdplans.com domain at it.

## How it works

- `src/scene` The desk. `layouts.json` places every object for four compositions: desktop and landscape iPad, portrait iPad, portrait iPhone, landscape iPhone.
- **Live screens.** The interfaces are ordinary HTML *behind* the canvas, matched to the 3D screens with a perspective matrix on every frame. The canvas draws only the glass reflection over them. That is why text stays sharp, links work and screen readers can read them.
- `src/os` The iPad and iPhone systems. Each window is one set of springs, so any movement can be interrupted by another.
- `src/spatial` The floating glass panels. A slab of refracting glass is drawn in the scene behind the HTML. "Real Glass" in Settings switches to a CSS version.
- **Phones.** The two phone layouts leave the rocket out, so the iPhone is the main thing on the desk. An object that is missing from a layout in `layouts.json` is not shown there, and the rocket's model is not downloaded.
- **Shadows.** Everything that stays put has its shade baked, once by day and once under the lamp (`public/img/shadow-*.webp`, `night-*.webp`). The car, the rocket's stages and the pencil move, so the desk's shader works theirs out live, from the same lamps: `src/scene/lights.json` is read by the page and by the bake. Change a lamp or a place in `layouts.json` and bake again.
- The canvas draws only when something moves.
- `?webgl=0` shows the version for browsers without 3D. `prefers-reduced-motion` is respected everywhere.

Addresses: `/`, `/ipad/<app>`, `/iphone/<app>`, `/market`, `/airpods`, `/work`.

## Rebuild the assets

Only needed if you change the objects. Models are procedural (`tools/models/build.py`) and need Python with `bpy`, `numpy`, `scipy`, `scikit-image` and `pillow`.

```bash
python tools/models/build.py models
npx gltf-transform optimize tools/models/desk-raw.glb public/models/desk.glb --compress meshopt --simplify false --join false --flatten false --instance false --palette false
python tools/models/rocket.py && python tools/models/build.py shadows wide   # the desk's light by day and under the lamp; also: tall, phone, land
npm run posters      # loading stills and link preview, from the running site (needs Chrome)
python tools/audio/compose.py
```

`tools/fixtures/server.mjs` serves invented prices and headlines for testing layouts offline. The site never uses it unless you point the test variables at it.

## Credits

The desk has a few objects that do things: drag the Ferrari to drive it (tap it to open the doors, front, engine cover and lamps), tap the Starship to launch it and watch both stages come back to the tower, pick up the pencil to draw on the desk, and use the moon button to turn the lights down. From the iPad you can go straight to the iPhone, and the app you were in comes with you.

The Ideas app is a brainstorming board: two topics make one question, visitors add their own notes, and the board can be put into an email they send themselves. Its questions, and the page on working with AI, are in `src/content/ideas.ts`.

Everything in `public` is addressed with a fingerprint of its contents (`src/lib/asset.ts`, filled in by `next.config.ts` on each build). Use `asset("/img/…")` for any new picture, model or sound, so visitors never see an old file on a new page.

Jobs are in `src/config/site.ts` and appear in About Me, LinkedIn, Quick View and the résumé. The résumé is the page `/resume`; after changing anything on it, run `node tools/resume.mjs` with the site running to print the PDF again.

The Starship is an original 1:500 model made from published dimensions (`tools/models/rocket.py`). It is unofficial and not connected with SpaceX.

Models (except the car), desk lighting, music, app icons and interface code were made for this project. The Ferrari F40 is LEGO set 10248 as an LDraw model by Magnus Forsberg, built from the LDraw Parts Library, both under CC BY 2.0; `tools/models/car.py` converts, colours and lights it. LEGO and Ferrari are marks of their owners. Instagram and Spotify logo paths: Simple Icons (CC0). The Spotify panel is Spotify's own embed. Fonts: Inter (OFL). Icons inside apps: Lucide (ISC). Charts without a key: TradingView.

An independent personal portfolio. Not affiliated with or endorsed by Apple Inc. or UC San Diego. Product names and marks belong to their owners. UCSDPlans is an independent, student-created website.
