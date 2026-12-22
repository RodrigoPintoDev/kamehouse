# Shelf

A personal hub: every Dragon Ball, One Piece and Naruto Funko Pop with Have and Want buttons, plus an AniList anime and manga list.

Live at https://shelf-eight-lac.vercel.app

Plain HTML, CSS and JavaScript. There is no build step.

## How the Pop list stays current

`.github/workflows/update-catalog.yml` runs `npm run update` every morning. It reads the Funko Wiki tables, the pages for each series on funko.com and the public product feeds of five shops, merges them into `data/pops.json` and commits any change. The site reads the list from this repo, so changes show up without a new deploy; the copy deployed with the site is the backup. If a source is down, the entries it supplied stay as they were.

Entries are never deleted and ids never change, so saved marks keep working.

## Where things are

| Folder | What it does |
| --- | --- |
| `js/lib` | Helpers every view shares: page elements, messages, browser storage, asking for recommendations |
| `js/pops` | The Pops view, one file per job, including collections added on the site |
| `js/lists` | Anime and manga, the AniList requests and suggested anime |
| `js/games` | The games list: finding games, editing them and describing them to an AI chat |
| `js/timer` | The voice timer. `cues.js` decides what is said, `track.js` turns it into one recording |
| `voice` | The recorded English numbers |
| `js/more` | Installing, backups and copying to another device |
| `css` | One file per part of the page. Shared pieces are in `components.css` |
| `catalog` | Cleans titles, recognises versions and merges records. Used by the daily update, the site and the API |
| `sources` | One reader per kind of source. Add a Shopify shop with one line in `index.mjs` |
| `api` | `anime.js` is the readable list at `/anime-list`, `collection.js` finds a collection by name, `games.js` searches Steam |
| `sw.js` | Lets the installed app open without a connection |

## Run it

```bash
npm test
npm run update
npx serve
```

Have and Want marks are kept in the browser. "Copy to another device" makes a link that carries them across.

Catalogue text from the Funko Wiki is CC BY-SA. Photos come from Funko and the shops; Pops none of them list show their box number instead.
