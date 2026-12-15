<p align="center"><img src="extension/ui/logo.svg" alt="TabStead" width="360" /></p>

# TabStead

Workspaces for Chrome, Brave and other Chromium browsers: a tab manager where each window holds one workspace, with a quick finder, tab suspension, saved links, and optional sync through a server you run yourself. No account, no cloud service, no tracking.

![The new tab page: the finder, recent workspaces, and farm animals wandering over them](docs/screenshots/newtab.png)

<p>
  <img src="docs/screenshots/panel.png" alt="The side panel: workspaces in sections, with tabs and saved links" width="270" />
  <img src="docs/screenshots/palette-find.png" alt="Open/Find: workspaces first, then tabs, saved links and bookmarks" width="560" />
</p>

TabStead is a personal project, built as a replacement for Workona (it can import a Workona export). It is not in the Chrome Web Store; you install it from this repository, which takes about a minute. Everything stays in your browser unless you set up your own sync server.

## Features

- **Workspaces**: a window holds one workspace; switching swaps the window's tabs. Every tab but the one you land on comes back asleep: it is unloaded the moment its address is known, before its page runs, and shows its saved title and a sleeping icon. It loads when you click it.
- **Unsaved windows**: a window you just start browsing in gets an unsaved workspace under a made-up name ("🍎 Unsaved · Mossy Orchard" in the window's title), listed under Unsaved in the side panel. It stays on this browser and isn't synced. **Save workspace** (side panel, or Open/Find) gives it a name and a section. Quit the browser and it is still there next time; close its window yourself and it is thrown away.
- **Icons**: every workspace can have an emoji as its icon. Type one in front of the name, or pick one from the workspace's menu or by clicking the icon. Uses the system's own emoji. Names that already start with an emoji are converted.
- **Tab groups**: the browser's own tab groups are saved with the workspace (name, colour, collapsed or not), come back when you switch to it, and sync.
- **Split views**: two tabs shown side by side are saved as a pair with the workspace, come back as a pair when you switch to it, and sync. The divider comes back in the middle (the browser doesn't tell extensions where it was).
- **Saved links**: each workspace has its own list of links in named groups, separate from its open tabs. Save the current tab or type an address; a link opens as a tab in its workspace.
- **Archive**: archive a workspace to put it away with its tabs and links; restore it later from the Archived list at the bottom of the side panel.
- **Import from Workona**: Settings → Import from Workona takes Workona's JSON export and brings over sections, workspaces, tabs, resources (as saved links) and archived workspaces.
- **Side panel**: workspaces grouped into sections. Drag to reorder, expand a workspace to see its tabs.
- **Open / Find** (`⌘⇧2`, changeable, can be made global): jump to any workspace or tab, open an address, or search. Type the start of a search engine's name and press `Tab` (`eBa` → `Tab` → query), or use its keyword (`eb vintage lamp`).
- **Bookmarks in Open / Find**: results are ordered workspaces first, then tabs and saved links, with your bookmarks last, each labelled (Open tab, Closed tab, Saved link, Bookmark; a bookmarked page that is open shows both and choosing it goes to the tab). “Bookmarks” is itself a result, found by typing any part of the word and ranked with everything else; choose it (`↵` or `Tab`) to search only what you have kept: the browser's bookmarks and the links saved in your workspaces. Search also looks at addresses, not just titles, and shows the address when that is what matched. `⌘↵` / `Ctrl+↵` (or `⇧↵`) opens the choice in a new window; a workspace that is already open is switched to instead.
- **Move tab / Save tab**: in Open / Find, “Move tab” sends the tab you are on to another workspace and “Save tab” keeps it as a saved link in one. Both work from the keyboard: pick the workspace, then a section in it (a saved-links section for Save, a tab group or none for Move), or type a name to make a new one. Both name the tab they act on. A move ends by asking “Move only” or “Move and switch”, which takes you to that workspace, on the tab you moved. `⌫` goes back a step.
- **Recently closed**: Open/Find also looks through pages you were on in the last 30 days (the browser's recently closed list and its history). They come after everything else, dimmed and marked "Recently closed", and only if the page isn't open, bookmarked or kept in a workspace. This is read from the browser when you search; TabStead doesn't store or sync it.
- **Weather** (off by default): Settings → Weather on the new tab page. Pick your city and the farm gets its real weather (clouds, rain, snow, fog, thunder, wind), with the animals feeling it (hats and scarves below 30 °F or in snow, shivering, shaking off the rain, sweating from 86 °F, jumping at thunder), and with the sun and moon where they are over that city, and a small forecast on a wooden sign in the top right corner. Comes from [Open-Meteo](https://open-meteo.com/) (free for non-commercial use, CC BY 4.0), which is sent the city name you look up and then its position rounded to about 10 km, about every half hour while new tab pages are in use. Nothing is sent while it is off. `newtab.html?weather=75` shows any WMO weather code (add `&temp=34` for a temperature in °C).
- **New tab page**: the TabStead logo, the finder below it, your most recently used workspaces below it (tab and saved-link counts, and whether each is open here or in another window), on the icon's farm scene, under a sky that follows the real one: the sun crosses it through the day about where it is for you, with dawn, daylight, dusk, and stars and the moon in its phase at night. Your place is guessed from the computer's time zone (no location permission, nothing looked up), which is good to about half an hour. Farm animals drop in, walk along the search box and cards, step off onto whatever is below, and wander the field; they graze, nap, hop and look at you, and you can pick one up. Double-click one for a young one of its kind, which grows up; each animal wears one of 120 skins (coat, marking, something worn). "Hide animals" in the corner turns them off.
- **Tab suspension**: tabs you haven't looked at for a while are unloaded automatically. A tab TabStead unloads gets a dimmed icon with a small moon so you can see it is asleep; its own icon returns when it loads. (This is why the extension asks for access to all sites: it sets the icon in the page just before unloading it.)
- **Window names**: each window is named after its workspace (macOS, needs the helper below).
- **Sync**: optional. Username + password against your own server; changes made in two browsers are merged.

## Install the extension

Needs Chrome 121 or newer, or a browser built on it (Brave, Edge, Vivaldi, Arc).

1. Get the code: `git clone https://github.com/stanidesis/tabstead.git`, or **Code → Download ZIP** on GitHub and unpack it.
2. Open `chrome://extensions` (`brave://extensions`, `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and pick the `extension/` folder.
3. Click the TabStead toolbar button to open the side panel. In a window with tabs, use **Save as workspace**.
4. Shortcuts are at `chrome://extensions/shortcuts`. Set Open/Find to **Global** to use it from other apps.
5. Optional, macOS only: `sh install.sh` registers a small helper that names each window after its workspace. Everything else works without it.

To update, `git pull` (or download again) and press the reload button on the extension's card.

The extension asks for access to all sites. It uses that for one thing: giving a tab a sleeping icon and its saved title just before unloading it. It sends nothing anywhere except to the sync server you configure, if you configure one.

## Run the server

The server is one container, published as `stanleybogode/tabstead` on Docker Hub (amd64 and arm64). Take [`server/docker-compose.yml`](server/docker-compose.yml), set a username and password, and start it:

```sh
cd server
cp .env.example .env        # set TABSTEAD_USER and TABSTEAD_PASSWORD (8+ characters)
docker compose up -d
```

That is the whole setup. On every start the container:

- makes its data volume writable for itself, then drops root (to `PUID:PGID`, default 1000:1000),
- creates its database if there isn't one,
- creates the account from `TABSTEAD_USER` / `TABSTEAD_PASSWORD`, or updates the password if you changed it. A changed password signs every browser out; an unchanged one leaves them signed in.

It listens on port 8787 and keeps everything in one SQLite file in `/data`. Put it behind HTTPS for anything but local use. With Caddy that is:

```
tabs.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

Then, in the extension's settings, enter the server address, username and password. The password is not stored in the browser; the server hands back a token.

| Variable | What it does |
| --- | --- |
| `TABSTEAD_USER`, `TABSTEAD_PASSWORD` | The account. Applied at every start. |
| `PUID`, `PGID` | User the server runs as and owns `/data` as. Default 1000. |
| `CLIENT_IP_HEADER` | Header holding the real client address, e.g. `cf-connecting-ip` behind Cloudflare. Used to slow down password guessing per address. |
| `TRUST_PROXY=1` | Same purpose behind other proxies: use `X-Forwarded-For`. |
| `PORT`, `HOST`, `TABSTEAD_DB` | Listen port and address, database path. Already set in the image. |

Back up by copying the database file, or `GET /api/export`. Every signed-in browser also holds a full copy and re-sends it to an empty server.

Without Docker it needs only Node 22.13+: `TABSTEAD_USER=you TABSTEAD_PASSWORD=... node server/server.js`.

### Publishing a new image

```sh
npm version minor        # bumps package.json and creates the v* tag
git push --follow-tags   # the GitHub workflow tests, builds and pushes it
```

The workflow needs two repository secrets, `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`. To publish from your own machine instead, `docker login` and run `sh scripts/publish-image.sh`.

## How it fits together

| Path | What it does |
| --- | --- |
| `extension/background.js` | Listens to tab and window events, answers the pages |
| `extension/lib/workspaces.js` | Window ↔ workspace: snapshot, switch, apply remote changes |
| `extension/lib/sync.js` | Pull, merge, push |
| `extension/lib/model.js`, `search.js` | Pure logic (tab merging, layout, ranking) |
| `extension/ui/` | Side panel, Open/Find window, settings |
| `server/server.js` | Sync server: accounts, tokens, newest-version-wins record store |
| `native-host/host.py` | Sets a window's name through AppleScript |

How sync resolves conflicts: the server keeps the newest version of each record. Before pushing, the extension pulls; if a workspace's tabs changed on both sides it merges them (server's list, minus tabs closed here, plus tabs opened here). A workspace open in two browsers at once stays in step: tabs opened or closed in one are opened (unloaded) or closed in the other.

## Tests

```sh
npm test               # logic and server
npm install && npx playwright install chromium
npm run test:browser   # loads the extension into Chromium: switching, Open/Find, two-browser sync
```

## Contributing

Bug reports and ideas are welcome as [issues](https://github.com/stanidesis/tabstead/issues). This is maintained in spare time, so replies may be slow. For a code change, open an issue first unless it is small; run `npm test` and `npm run test:browser` before sending a pull request. There is no build step: the extension is plain JavaScript modules.

## License

[MIT](LICENSE)
