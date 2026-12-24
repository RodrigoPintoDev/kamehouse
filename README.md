# Kame House

A personal hub: every Dragon Ball, One Piece, Naruto, Elder Scrolls and Elden Ring Funko Pop with Have and Want buttons, an AniList anime list, a games list and a voice timer.

Live at https://mykamehouse.vercel.app

Plain HTML, CSS and JavaScript. There is no build step.

## How the Pop list stays current

`.github/workflows/update-catalog.yml` runs `npm run update` every morning. It reads the Funko Wiki tables, the pages for each series on funko.com and the public product feeds of five shops, merges them into `data/pops.json` and commits any change. The site reads the list from this repo, so changes show up without a new deploy; the copy deployed with the site is the backup. If a source is down, the entries it supplied stay as they were.

`scripts/photos.mjs` then looks at the pixels of every new photo to tell figures from boxes, picks the cover, crops boxes away and searches three shops for missing and glow-in-the-dark photos.

Entries are never deleted and ids never change, so saved marks keep working.

## Saving and notifications

Everything is kept in the browser and copied to a private Vercel Blob store through `api/shelf.js`. A device makes a random key on its first change and only that key opens its shelf. "Use on another device" in Settings makes a link with the key in it.

The page compares Pops, games and anime premieres with the last visit and keeps the news under Alerts (`js/notices`). `api/daily.js` runs every morning after the list update and sends new Dragon Ball Pops, game releases and second-hand shipping offers (`data/deals.json`) to phones that turned notifications on.

Vercel holds the settings: `BLOB_READ_WRITE_TOKEN`, `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY` and `CRON_SECRET`.

A shared want list (`wants.html`) has its own random code, which only gives the wanted Pops. `api/daily.js` also copies the cover of every owned Pop into the store, for when a shop takes it down.

## Where things are

| Folder | What it does |
| --- | --- |
| `js/lib` | Helpers every view shares: page elements, messages, browser storage, asking for recommendations |
| `js/pops` | The Pops view, one file per job, including collections added on the site |
| `js/lists` | Anime and manga, the AniList requests and suggested anime |
| `js/games` | The games list: finding games, editing them and describing them to an AI chat |
| `js/timer` | The voice timer. `cues.js` decides what is said, `track.js` turns it into one recording |
| `voice` | The recorded English numbers |
| `js/notices` | What is new, the history and phone notifications |
| `js/menu` | Settings, installing, online backup and backup files |
| `css` | One file per part of the page. Shared pieces are in `components.css` |
| `catalog` | Cleans titles, recognises versions and merges records. Used by the daily update, the site and the API |
| `sources` | One reader per kind of source. Add a Shopify shop with one line in `index.mjs` |
| `api` | `anime.js` is the readable list at `/anime-list`, `collection.js` finds a collection by name, `games.js` searches Steam and older console games, `shelf.js` is the online backup, `wants.js` is the shared want list, `photo.js` the kept photos, `prices.js` the cheapest offers for a Pop (`server/market.mjs` searches second-hand sites live, `sources/offers.mjs` reads shops daily into `data/offers.json`), `push.js` and `finds.js` looks for very cheap Pops and good packs twice a day, `watch.js` the daily prices of wanted Pops and games on sale, `daily.js` send notifications |
| `server` | What the API files share |
| `data` | `pops.json` is updated daily. `consoles.json` is made by `scripts/update-consoles.mjs`, by hand when needed |
| `sw.js` | Lets the installed app open without a connection |

## Run it

```bash
npm test
npm run update
npx serve
```

Catalogue text from the Funko Wiki is CC BY-SA. The recorded voice was made with Kokoro (Apache 2.0). Older box art comes from libretro-thumbnails. Pop photos come from Funko and the shops; Pops none of them list show their box number instead.
