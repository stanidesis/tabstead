# Tabstead

Workspaces for Brave / Chrome, with sync through a server you run yourself.

- **Workspaces**: a window holds one workspace; switching swaps the window's tabs. Tabs come back unloaded and load when you click them.
- **Side panel**: workspaces grouped into sections. Drag to reorder, expand a workspace to see its tabs.
- **Open / Find** (`⌘⇧2`, changeable, can be made global): jump to any workspace or tab, open an address, or search. Type the start of a search engine's name and press `Tab` (`eBa` → `Tab` → query), or use its keyword (`eb vintage lamp`).
- **Tab suspension**: tabs you haven't looked at for a while are unloaded automatically.
- **Window names**: each window is named after its workspace (macOS, needs the helper below).
- **Sync**: optional. Username + password against your own server; changes made in two browsers are merged.

## Install the extension

1. `sh install.sh` — registers the window-naming helper (macOS; skip it and everything else still works).
2. Open `brave://extensions`, enable Developer mode, **Load unpacked**, pick the `extension/` folder.
3. Click the Tabstead toolbar button to open the side panel. In a window with tabs, use **Save as workspace**.
4. Shortcuts: `brave://extensions/shortcuts`. Set Open/Find to **Global** to use it from other apps.

## Run the server

Needs Node 22.13+ and nothing else (it uses Node's built-in SQLite).

```sh
node server/server.js adduser stanley     # asks for a password (8+ characters)
node server/server.js                     # listens on 127.0.0.1:8787
```

Or with Docker, from `server/`: put `TABSTEAD_USER` and `TABSTEAD_PASSWORD` in a `.env` file, then `docker compose up -d --build`.

The image is published as `stanleybogode/tabstead` on Docker Hub (amd64 and arm64). Pushing a `v*` tag runs the tests and publishes that version plus `latest`:

```sh
npm version patch        # bumps package.json and creates the tag
git push --follow-tags
```

The workflow needs two repository secrets, `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN`. To publish from your own machine instead (for example when GitHub Actions isn't available), `docker login` and run `sh scripts/publish-image.sh`. The container stores its database in `/data`, listens on 8787, runs as uid 1000 by default and works under any other uid that can write `/data`.

Put it behind HTTPS. With Caddy that is:

```
tabs.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

Then, in the extension's settings, enter the server address, username and password. The password is not stored in the browser; the server hands back a token. Running `adduser` again for an existing name changes the password and signs every browser out.

Settings: `PORT`, `HOST`, `TABSTEAD_DB` (database file, default `./data/tabstead.db`), `TRUST_PROXY=1` when behind a proxy, or `CLIENT_IP_HEADER=cf-connecting-ip` behind Cloudflare (used to slow down password guessing per address). Back up by copying the database file, or `GET /api/export`.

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
