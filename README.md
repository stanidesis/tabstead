<p align="center"><img src="extension/ui/logo.svg" alt="TabStead" width="360" /></p>

# TabStead

Workspaces for Chrome, Brave and other Chromium browsers: a tab manager where each window holds one workspace, with a quick finder, tab suspension, saved links, and optional sync through a server you run yourself. No account, no cloud service, no tracking. Also, farm animals.

![The new tab page: the finder, recent workspaces, and farm animals wandering over them](docs/screenshots/newtab.png)

TabStead is a personal project, built as a replacement for Workona (it can import a Workona export). It is not in the Chrome Web Store; you [install it from this repository](#install-the-extension), which takes about a minute. Your workspaces stay in your browser unless you set up your own sync server.

**Features:** [Workspaces](#workspaces) · [Unsaved windows](#unsaved-windows) · [Open / Find](#open--find) · [Closing things](#closing-things) · [Open tabs](#open-tabs) · [Look inside a workspace](#look-inside-a-workspace) · [Search engines](#search-engines) · [Move and save tabs](#move-and-save-tabs) · [Icons and names](#icons-and-names) · [Descriptions](#descriptions) · [Side panel by keyboard](#side-panel-by-keyboard) · [Tabs keep running](#tabs-keep-running) · [Sleeping tabs](#sleeping-tabs) · [New tab page](#new-tab-page) · [Weather](#weather) · [And the rest](#and-the-rest)

## Features

### Workspaces

<img align="right" src="docs/screenshots/panel.png" alt="The side panel: workspaces in sections, one expanded to its tabs and saved links" width="300" />

A window holds one workspace, and switching swaps the window's tabs. The side panel lists them all.

- **Sections** group workspaces. Drag to reorder.
- **Icons**: give a workspace any emoji, by typing it in front of the name or [searching for one](#icons-and-names).
- **Saved links**: each workspace keeps its own links in named groups, separate from its open tabs.
- **Tab groups and split views** are saved with the workspace and come back with it: a group's name, colour and collapsed state, and which two tabs were side by side. (A split's divider comes back in the middle; the browser doesn't tell extensions where it was.)
- **Archive** puts a workspace away with its tabs and links, until you restore it.
- **The dot** is filled when a workspace is open somewhere, hollow when it is closed.
- **Open in… and Save to…**: right-click a link to open it in any workspace, or keep it as a saved link there. Workspaces are listed as their windows are named, like "🧾 Money » Taxes" or "Unsaved » Mossy Orchard", in alphabetical order. Open in: an open workspace gets the link as a new tab in its window; a closed one opens where you are, as if you had gone to it, with the link in front. Save to: the link goes into the workspace's first section of saved links, named after its text on the page, and the toolbar button shows a ✓ for a moment. (The browser puts both under a TabStead item, as an extension with two menu items gets one.)

<br clear="right" />

### Unsaved windows

Any window you just start browsing in is kept too, as an unsaved workspace with a made-up name (its title reads like "🍎 Unsaved » Mossy Orchard" if you use the [window name helper](#install-the-extension)). Quit the browser and it is still there next time. Close its window yourself and it is thrown away. **Save workspace**, here or in Open / Find, or **Save** on the new tab page, gives it a name and a section. Unsaved workspaces stay on this browser and aren't synced.

<p>
  <img src="docs/screenshots/unsaved.png" alt="The side panel in an unsaved window, offering to save it" width="340" />
  <img src="docs/screenshots/unsaved-save.png" alt="Naming the workspace and choosing its section" width="340" />
</p>

### Open / Find

Press `⌘⇧2` (`Ctrl+Shift+2`) and type. One box finds workspaces, open tabs, saved links, bookmarks and pages you closed lately, opens addresses, and searches the web.

<img src="docs/screenshots/find.png" alt="Results for “acme”: the workspace, its open tabs and saved links each with its site, a bookmark, and a recently closed page" width="620" />

- Before you type, it lists your open workspaces (the one whose window you were in last comes first), the last 3 you had open, tabs you were on lately (up to 5 open ones and 3 you closed), then commands. The selection starts on the first workspace you aren't already in.
- An exact name always comes first. Then workspaces, open tabs, closed tabs and saved links, and bookmarks. Each row says what it is, and a tab, saved link or bookmark starts its second line with its site, as in "github.com · Work".
- Addresses are searched too, not only titles, and so are [descriptions](#descriptions): the first three results show a line of theirs.
- **Recently closed** pages come last, dimmed, and only if they aren't open, bookmarked or saved anywhere. They are read from the browser's own history (the last 30 days) when you open Open / Find; TabStead doesn't store or sync them.
- **Playing** tabs show small moving bars, and so does their workspace, with a count if more than one tab plays. This includes a closed workspace whose tab plays on in the background. Muted tabs show the bars grey and struck through. Before you type, playing tabs come first, and typing "playing" finds them.
- **What's playing**: a tab playing music or a video says what it is under its title, as in "♪ So What · Miles Davis", and so does its workspace. This works on sites that tell your computer's media controls what is playing, which most music and video sites do. Other sites just get the bars. **⌘P** (Ctrl+Shift+P on Windows and Linux) or the round button pauses the tab you're on. A paused tab stays in the list as "Paused" with a ▶ button to start it again. Typing the song or the artist finds the tab. Next and previous aren't there: only the browser's own media controls can press those.

<img src="docs/screenshots/find-home.png" alt="Before typing: the open workspaces, one playing “Morning Fields · The Hay Bales” with a pause button, then recent workspaces and tabs" width="620" />

- **Archived** results wait behind one row at the end, such as "4 archived results".
- `↵` opens. `⌘↵` / `Ctrl+↵` opens a workspace in a new window; on anything else it asks [which window](#choose-the-window).
- **Split view:** `⇧↵` opens a tab, saved link, bookmark, page or search on the right of the tab you are on, the two side by side. `⇧⇥` and then `↵` puts it on the left. An open tab is brought over from wherever it is, out of its workspace; anything else opens as a new tab. If your tab is already split, the new one takes its partner's place. On the new tab page, the new tab page is the other half.
- **Open new window** opens an empty one on the screen you are looking at. **Open new private window** does the same with a private one. TabStead keeps nothing of private windows: they aren't workspaces, and aren't saved or synced.
- `⌘C` / `Ctrl+C` copies the link of the highlighted row (`⌘L` / `Ctrl+L` too, in the Open / Find window).
- The bar at the bottom says which keys work on the highlighted row.
- The shortcut can be changed, and made to work while another app is in front.
- Yes, those are animals walking along the title bar. They stay home if your system is set to reduce motion.

### Closing things

In Open / Find, **⌘⌫** (Ctrl+Backspace), or Delete with nothing typed, closes what the highlighted row is, and the list stays open on the next row:

- **An open tab** closes.
- **An open workspace** is saved and its window closes. It stays in the list, closed.
- **An unsaved window** takes a second press, since its tabs aren't kept anywhere.
- **A saved link** is removed from its workspace, wherever it is listed, such as when you [look inside](#look-inside-a-workspace) a workspace.

<img src="docs/screenshots/find-close.gif" alt="Closing a tab found by typing “staging” with ⌘⌫, bringing it back with ⌘Z, then typing “close” for the commands that close more" width="620" />

On other rows ⌘⌫ just edits what you typed. **⌘Z** (Ctrl+Z) brings back what was closed last, and again for the one before: a tab in its place (with its history, if it was one tab), a workspace in a window of its own, an unsaved window from the browser's recently closed, a saved link in its place in its section.

These commands close several things at once. Open / Find stays open after them, so ⌘Z can undo them too:

| Command | What closes |
| --- | --- |
| **Close other tabs** | Every tab in this window except the one you are on, the other half of its split view, and pinned tabs. |
| **Close duplicate tabs** | Tabs showing the same page as another in this window. The one you are on stays, else a pinned one, else the first. **Close duplicate tabs in every window** does it across windows, keeping the copy in the window you are in. |
| **Close tabs from a site…** | Lists the sites of your open tabs, the one with the most tabs first. Pick one to close its tabs, in every window. Or just type `close github.com` (or `close github`) anywhere in Open / Find. Pinned tabs stay. |
| **Close other workspaces** | The windows of your other workspaces, saved first. If some of them are unsaved windows, it asks whether to close those too. |
| **Archive workspace…** | Pick a workspace to archive. An open one's window closes. |

Each says how many tabs or windows it would close before you press ↵. TabStead won't close the last window, as that would quit the browser.

### Open tabs

Press `⌘⇧A` (`Ctrl+Shift+A`) for just the tabs that are open in your windows, in a taller Open / Find. The window you are in comes first, its tabs in the order they have there, then your other windows, the one you used last first, each under its workspace's name. Unsaved windows are in it too; minimized ones are not. Type to narrow it down, ↵ to go to a tab, and **⌘⌫** (Ctrl+Backspace), or Delete with nothing typed, to close one: the list stays open on the next tab, so you can close a few in a row, and ⌘Z brings them back. ⌘↵, ⌘C, ⌘P, ⇧↵ and ⇧⇥ work as they do in Open / Find. Press the shortcut again to close it.

<img src="docs/screenshots/tabs.png" alt="Open tabs: the tabs of this window under its workspace's name, then another window's, each with its site; some asleep, one playing" width="620" />

The browser uses `⌘⇧A` for its own tab search, so it may not hand the key to TabStead. If it doesn't, set it under **Open tabs** at `brave://extensions/shortcuts` (`chrome://extensions/shortcuts` in Chrome). A window on another macOS desktop (Space) still counts as open.

### Look inside a workspace

`Tab` on a workspace narrows the search to its tabs and saved links. `Tab` on **Bookmarks** does the same for everything you have kept: the browser's bookmarks and all saved links.

<img src="docs/screenshots/find-workspace.gif" alt="Typing “acme”, pressing Tab, then searching only that workspace" width="620" />

### Search engines

Type the start of an engine's name, press `Tab`, and type your query. Or use its keyword and a space: `eb`, `Space`, `vintage lamp`. If you meant the keyword as a word, `Backspace` puts it back. An engine wears its site's icon, in the list and in the box, once you have searched there, or been on its site: the browser keeps icons only for pages you have visited, so TabStead looks one up in your history. It keeps the icon in this browser, and looks again after a week. Twelve engines are set up. To add another, search for something on the site, copy the address, and paste it into **Add search engine…** in Open / Find. TabStead finds where your search goes in the address and drops the rest, reads the site's name from its page, and suggests a shortcut. You can type another shortcut, or a shortcut and then a name. Settings has the full list to edit.

To search in another window, press `⌘↵` / `Ctrl+↵` on the search: see [Choose the window](#choose-the-window).

<img src="docs/screenshots/find-engine.gif" alt="Typing “eba”, pressing Tab, then searching eBay for “vintage lamp”" width="620" />

### Choose the window

Press `⌘↵` / `Ctrl+↵` on a row, or hold the key and click it, to choose where it goes. While you hold the key, the row says what will happen:

- **A search, saved link, bookmark, closed tab, recently closed page or pasted address** opens there: “Search eBay for “vintage lamp” in…”, “Open “Seed catalogue” in…”. It opens in a new tab.
- **An open tab** moves there: “Move “Seed catalogue” and switch to…”. It is the same tab, not reloaded, and it leaves the workspace it was in. This works in [Open tabs](#open-tabs) too.

Your open windows are listed, the one you used last first, then **New window** and the one you are in. For an open tab the window you are in comes first, so `⌘↵` `↵` brings the tab to you. Below them are your closed workspaces: choose one and it opens where you are, with the search, page or tab in front. Type to find any of them. You are taken to it. `⌫` goes back to the list.

### Move and save tabs

**Move tab** sends the tab you are on to another workspace, into a tab group if you like, and asks whether to go along. Choose **New window** instead to pop it out into a window of its own, or **New private window** to open it in a private one. A tab can't cross into a private window, so the page opens there anew (without what you typed into it or how far you scrolled) and the tab here closes. **Save tab** keeps it as a saved link, with the workspace you are in listed first. Type a name that doesn't exist yet to make a new workspace or group on the spot. `⌫` goes back a step.

<img src="docs/screenshots/find-move.gif" alt="Moving a tab to another workspace without touching the mouse" width="620" />

### Icons and names

**Set icon** (or **Update icon**) and **Rename workspace** work on the workspace you are in. Search about 1,900 emoji by name or by what they go with ("invoice", "recipes", "travel"), move over them with the arrow keys, or paste one. A few that fit the workspace's name are offered first. The side panel has the same picker: click a workspace's icon, or use its menu.

<img src="docs/screenshots/find-icon.gif" alt="Choosing a workspace's icon by searching for “paint”" width="620" />

### Descriptions

Many pages say in a sentence what they are about. TabStead notes that for your tabs and saved links, and you can search for it in Open / Find and in the side panel. Matches by description alone come after everything found by name or address.

Give a saved link a description of your own with **Add a description** in its `⋯` menu in the side panel (`↵` saves, `⇧↵` starts a new line). It goes before the page's; empty it to have the page's back.

A saved link's descriptions sync with it. Those of ordinary tabs stay on this browser, and only for pages that are open or in a workspace. Some pages have no description, and a tab has none until it has been loaded once.

### Side panel by keyboard

<img align="right" src="docs/screenshots/panel-keys.gif" alt="Walking through the side panel with the arrow keys, then filtering it" width="300" />

| Key | What it does |
| --- | --- |
| `↑` `↓` | Walk through workspaces, tabs and links, also from the filter box |
| `→` `←` | Expand or collapse a workspace |
| `↵` | Open it: an open tab is switched to, a link opens in this window |
| `⌘↵` / `Ctrl+↵` | Open it in a new window |
| `Esc` | Let go of the row, then clear the filter |

The filter box searches workspaces, tabs and links at once.

<br clear="right" />

### Tabs keep running

Switch workspaces, or move a tab to one that is closed, and the tabs stay as they are: typed text, scroll position, a playing song. Come back and you get the very same tabs, not reloaded ones.

Browsers don't let extensions hide tabs, so they wait in one minimized window, which shows in the Dock or taskbar. Closing it is safe: workspaces keep their list of tabs, and the pages load again when needed. Open / Find lists the waiting tabs too, marked **Running**, and **Playing** if they make sound. Tabs you haven't used for a while are still put to sleep (below). Closing a workspace's window closes its tabs as usual, and nothing keeps running across a browser restart.

Turn it off under Settings → Keep tabs running.

### Sleeping tabs

Tabs you haven't looked at for 30 minutes (changeable) are unloaded to free memory. They stay in the tab strip with a dimmed icon and a small moon, as in the side panel picture above, and load again when you click them. Tabs of a workspace that have to be opened anew start asleep too, all but the one you land on, so a big workspace opens quickly.

Tabs playing sound are left alone, and so are pinned tabs unless you say otherwise, and any site you list. **Suspend other tabs** in Open / Find does it right away.

Awake tabs whose page is one of your saved links, in any workspace that isn't archived, have a small bookmark in the same corner of their icon. A few sites don't allow their icon to be changed; their tabs look as usual.

### New tab page

The finder, your recent workspaces, and a farm under a sky that follows the real one: the sun where it is for you, dusk and dawn, stars, and the moon in its current phase. Your place is guessed from the computer's time zone; nothing is looked up.

`Tab` from the empty search box goes to the workspace cards. An unsaved one has a dashed border and a **Save** button, which asks for a name and a section right there.

The animals walk along the search box and the cards, graze, nap, and look at you. Pick one up and drop it somewhere. Double-click one for a young one of its kind, which grows up. Each wears one of 120 skins. **Hide animals** in the corner sends them away.

**Zen mode** in the corner leaves just the farm: the logo, the weather sign, the search box and your workspaces gently fade away. The weather itself stays, and animals that stood on the search box hop down. Start typing and it all comes back, with what you type in the search box; or click **Leave Zen mode**. New tabs open the way you last left the button.

From sunrise to sunset birds cross the sky now and then: bluebirds, robins and goldfinches in bouncy little groups, geese in a V, or a crow by itself. Geese pass mostly in autumn, and come back the other way in spring, when there are more robins about. Some of the small ones land on the fence, the barn or the search box, hop about and chirp, and are off when your pointer or an animal gets too close. One may settle on a grazing animal's back and ride along until the animal runs. The crow sits on the scarecrow's hat and minds nobody. At night a few are asleep on the fence and the barn; go near one and it opens an eye. An owl on top of the barn is awake: it blinks, turns its head all the way round, and watches your pointer. They sit out rain and snow.

<img src="docs/screenshots/birds.gif" alt="A bluebird, a robin and a goldfinch fly down to the fence, hop along it, and take off when the pointer comes near" width="700" />

<img src="docs/screenshots/ride.gif" alt="A robin lands on a grazing cow, rides along as it walks, flutters over it as it hops, and flies off when the pointer comes near" width="700" />

Double-click the barn when the crow is there and the rancher has a word with it, once he has cleared the field.

<img src="docs/screenshots/crow.gif" alt="The rancher shouts shoo at a crow on the scarecrow's hat, which only looks at him; at the second SHOO it flies off, and when he has gone it is back" width="700" />

<img src="docs/screenshots/owl.gif" alt="At night an owl on top of the barn looks left and right, turns its head all the way round, and follows the pointer" width="392" />

<img src="docs/screenshots/animals.gif" alt="Animals in knitted hats and scarves on the search box, in the snow" width="700" />

### Weather

Off by default. Turn it on in Settings, pick your city, and the farm gets its real weather, with a small forecast on a wooden sign.

| Snow | Thunderstorm | Clear night |
| --- | --- | --- |
| ![The farm in snow](docs/screenshots/weather-snow.png) | ![The farm in a thunderstorm](docs/screenshots/weather-storm.png) | ![The farm on a clear night](docs/screenshots/weather-night.png) |

The animals feel it: hats and scarves below 30 °F or in snow, shivering in the cold, shaking off the rain, sweating from 86 °F, and jumping at thunder.

The weather comes from [Open-Meteo](https://open-meteo.com/) (free for non-commercial use, CC BY 4.0). It is sent the city name you look up, then that city's position rounded to about 10 km, about every half hour while new tab pages are in use. Nothing is sent while the weather is off. To try any weather, add a WMO code and a temperature in °C to the page's address: `newtab.html?weather=75&temp=-4`.

### Holidays

On some days the farm dresses up for the occasion. So far, New Year's, Groundhog Day, Lunar New Year, Valentine's Day, Presidents' Day, St. Patrick's Day, April Fools' Day, Easter, Mother's Day, Memorial Day, Father's Day, Independence Day, Columbus Day, Halloween, Veterans Day, Thanksgiving, Hanukkah and Christmas.

- **December 31st:** the animals wear party hats (instead of their woolly ones in the cold) and the barn has the coming year on a string of pennants. A firework goes up now and then, more as the evening goes on, from behind the far hills. By day they leave puffs of smoke; under rain, snow or fog you only see the clouds light up.
- **Midnight:** the animals stop and look up for the last ten seconds, then a volley goes off and they jump. The rancher comes out to blow a party horn, and the show goes on for twenty minutes. Double-click the barn on the 31st or the 1st and he blows it for you before going after the animals.
- **January 1st:** the morning after. Confetti and a few dropped hats in the grass, and animals that nap until noon.

<img src="docs/screenshots/newyear.gif" alt="Midnight on New Year's Eve: the animals in party hats look up, fireworks go off over the farm, and the rancher comes out of the barn to blow a party horn" width="640" />

On **February 2nd** there is a burrow on the front field. At 7:25 in the morning (or once your sun is up) the animals gather round it, the rancher comes out in a top hat and knocks, and a groundhog pops up. If the sun casts its shadow it dives back in: six more weeks of winter, and the animals droop. If not, it climbs out to an early spring, the animals cheer and crocuses come up. With the weather turned on, the real sky at that hour decides; without it the sky is clear, so it's always winter. The sign by the burrow keeps the forecast for the rest of the day, and double-clicking the barn has the rancher read it out.

<img src="docs/screenshots/groundhog.gif" alt="Groundhog Day: the animals gathered round a burrow, the rancher in a top hat knocks, the groundhog pops up, sees its shadow and dives back in, and the rancher reads six more weeks of winter from a scroll" width="700" />

For **Lunar New Year**, from the Eve to the Lantern Festival, red lanterns hang from the barn with red strips by the door and 福 on it, upside down, and the year's animals wear a red collar. At midnight on the Eve the rancher lights a string of firecrackers that makes the animals jump, and red and gold fireworks go up. On New Year's Day every ten minutes he leads a parade across the field behind a lantern with the year's animal on it. The farm's own animal of the year walks just ahead of him and the rest follow. On the fifteenth day lanterns hang along the fence, and from dusk sky lanterns rise from the fields. The dates come from a table worked out from the moon, checked against the Hong Kong Observatory.

<img src="docs/screenshots/lunar.gif" alt="Lunar New Year's Day: the rancher carries a lantern on a pole with a goat painted on it across the field, the sheep in a red collar just ahead of him and the other animals following in a line" width="900" />

On **Valentine's Day** the animals wear red and pink bows and the barn has paper hearts on it. Two animals that meet nuzzle under a heart. Some are sweethearts: they go looking for each other, then walk off together. A second duck turns up on the pond. At noon the rancher takes the scarecrow a rose, and it holds it for the rest of the day.

<img src="docs/screenshots/valentine.gif" alt="Valentine's Day: the rancher holds out a rose to the scarecrow and a heart pops up, while a cow in a bow finds a sheep, they nuzzle under a heart and walk off together" width="900" />

On **Presidents' Day** the animals wear stovepipe hats, tricorns and the odd powdered wig, there is a sale on at the barn (everything must go), the flag flies over it and bunting hangs along the fence. Out on the skyline a mountain stands under a cloth. At noon the rancher comes out in his stovepipe to watch, the cloth drops, and there are four of the farm's own animals carved in the rock. He claps; they look up.

<img src="docs/screenshots/presidents.gif" alt="Presidents' Day at noon: the rancher in a stovepipe hat watches as a cloth slides off a mountain to show four animal faces carved in the rock, then claps, while animals in stovepipes and tricorns look up" width="900" />

On **St. Patrick's Day** the animals wear green, all but one who forgot. The others go over and pinch it, until at noon it turns up in the biggest hat on the farm. Clover grows in the grass, the pond is dyed green, and a rainbow comes down on a pot of gold that is gone as soon as anyone gets near. Double-click the barn and the rancher dives for it. At 3:17 pm (3/17) he brings out his fiddle and they step dance. One four-leaf clover is hidden in the grass, somewhere new each year; click it if you find it.

<img src="docs/screenshots/patrick.gif" alt="St. Patrick's Day: the rancher in a green bowler plays the fiddle while a row of animals in green hats and bow ties step dance in front of a rainbow, one of them in an enormous green top hat, then all take a bow" width="900" />

On **April Fools' Day** every animal has a straw hat, a big fake moustache and somebody else's voice, and five things on the farm aren't as they should be: the duck floats upside down, say, or a bale of hay is a doughnut. They are different ones each year; click one to put it right. Double-click the barn and it's the rancher who gets chased. At 4:01 pm (4/1) there are visitors. The jokes stay on the farm: search, your cards and the weather always work as usual.

<img src="docs/screenshots/fools.gif" alt="April Fools' Day: a cardboard flying saucer hovers over the field and lifts a cow in its beam while animals in straw hats and fake moustaches stare, then the rancher pops up on the barn roof holding it on a fishing rod" width="900" />

At **Easter** a rabbit comes on the Saturday evening as the sun gets low and hides painted eggs about the farm, freezing with one behind its back when an animal looks round. On the Sunday the animals wear bunny ears and flowered bonnets, daffodils are out, and there are a dozen eggs to find, in other places each year. Click one and a chick hatches and follows the nearest animal about; find all twelve and their mother comes out of the barn, counts them and marches them in. Double-click the barn for the rancher's idea of a rabbit. At a time that reads like the date (3:28 pm on March 28th) the animals line up on the far hill and roll eggs down to the front with their noses, and the winner gets a rosette.

<img src="docs/screenshots/easter.gif" alt="Easter: animals in bunny ears and straw bonnets roll painted eggs down the hills with their noses while the rancher waves a chequered flag by the barn" width="900" />

On **Mother's Day** some of the animals have little ones, who trail about after them in single file, the last one dawdling and running to catch up; the duck has six. A banner they painted hangs on the barn. Click any flower and the nearest little one fetches it for its mother, who wears it in her crown; five make a whole one, and she has a nuzzle for each of them. Double-click the barn and the rancher storms out after the animals as usual, until his own mother comes out after him. At a time that reads like the date (5:09 pm on May 9th) everyone lines up for a family portrait, which hangs on the barn for the rest of the day; click it for a better look.

<img src="docs/screenshots/mothers.gif" alt="Mother's Day: animals and their little ones line up while the rancher ducks under the cloth of an old camera on a tripod, there is a flash, and the framed photograph is held up and then hung on the barn" width="900" />

**Memorial Day** is a quiet one. Red poppies come up over the fields, and a flag flies beside the barn: at half-staff until noon, when the rancher comes out, takes off his hat and raises it slowly to the top. At three, the National Moment of Remembrance, everyone stops for a minute and faces it, the birds too. Click a poppy and one of the animals carries it over and lays it at the foot of the flagpole; double-click the barn and the rancher does the same. He takes the flag in at sunset.

<img src="docs/screenshots/memorial.gif" alt="Memorial Day: animals lay red poppies at the foot of a flagpole beside the barn, and the rancher, his hat over his heart, raises the flag from half-staff to the top" width="760" />

**Father's Day** belongs to the bulls: tall white socks, sandals, and reading glasses pushed up on the head (everyone else has a crooked necktie). Click one for a joke. Click the fence, the silo, a hay bale, the scarecrow, the apple tree or the barn door and a bull comes with his toolbox, hammers, and slaps it: "that's not going anywhere." It stays fixed like that all day. Double-click the barn and the rancher mows the lawn, in very white sneakers; keep off it. At 6:20 pm there is a cookout, one bull in charge of the grill and the others nodding, and corn on the cob for everybody.

<img src="docs/screenshots/fathers.gif" alt="Father's Day: bulls in socks and sandals stand round a grill with their arms folded, it flares up in the face of the one with the tongs, his eyebrows are gone when the smoke clears, and corn is tossed to the animals in line" width="760" />

**Independence Day** starts early: from July 1st there is bunting on the barn and the fence, and the silo is painted as a giant firecracker. On the 4th the animals wear straw boaters and starry bandanas. Click a slice of watermelon and one of them eats it and spits a seed; a flag marks the day's record. Click the sky for a firework, and double-click the barn for a very long declaration, which everyone who is still awake signs. After dark it is ear defenders, and the rancher sets off his own fireworks. The first is a dud. The last fuse isn't the one he thought it was.

<img src="docs/screenshots/independence.gif" alt="Independence Day, after dark: the rancher lights one last fuse, the spark runs to the silo, which is painted as a giant firecracker, it takes off, fireworks burst over the farm in the shapes of a cow and a pig, and the silo floats back down on a parachute and lands crooked" width="900" />

**Columbus Day** is about a brave explorer. The rancher is the captain, in a feathered hat and a cape, the animals are his crew in striped shirts and sailor caps, and the *Niña*, the *Pinta* and the *Santa María* lie on the pond. The map in the corner starts out blank: click the barn, the silo, the pond and so on, and one of the crew runs over with a spyglass and draws it in. After dark the ships have their lanterns lit, and a click on the sky joins the stars up into a ship, an anchor or a cow. Double-click the barn and he climbs on a barrel to ask who sails with him. At 10:12 am, for October 12, 1492, the farm turns into the ocean and they sail across it: fair winds, a storm, a crew that wants to turn back and a captain who doesn't, birds, and then somebody shouts "TIERRA!".

<img src="docs/screenshots/columbus.gif" alt="Columbus Day: three ships with red crosses on their sails ride out a storm on the ocean where the farm was, the captain points ahead and says three more days, land comes into sight, and he jumps ashore to plant his banner" width="760" />

**Halloween** starts a week early with pumpkins on the fence. Click one to carve it: the face is different each time and stays until the day, and after dark they glow. Any you leave, the animals carve, with hooves. On the 31st everyone is in costume (the sheep is a wolf, the dog is a hot dog, the horse is a unicorn with an elastic band under its chin), and the scarecrow is somewhere else each time you open a tab. Nobody mentions it. At dusk bats pour out of the barn and the animals go trick-or-treating from one of your workspaces to the next; the last house is the barn, where the rancher hands out turnips, so they toilet-paper it. Double-click the barn and he tries to scare them in a bedsheet. And at 10:31 pm the lights go out.

<img src="docs/screenshots/halloween.gif" alt="Halloween: animals in costume hop from one workspace card to the next with their pails, each card lighting up as candy flies out; they are given turnips at the barn and cover it in toilet paper; then, in the dark, the rancher looks for his scarecrow with a lantern while it stands right behind him, and it takes a bow once he has run off" width="760" />

**Veterans Day** thanks the living. It turns out the rancher served: he has his old uniform on, a bit tight in the middle, and the animals wear caps like his, each slightly wrong. The big flag is up from sunrise to sunset. Click the mailbox by the barn and one of the animals trots over to post him a thank-you letter; the pile grows all day, and a click on it lets you read them. At 11:00 he comes out to do his chores and finds everyone lined up for inspection, and the smallest has a medal for him. Then there is a flyover, of geese. Double-click the barn and he marches them across the hill. At sunset two of them help him fold the flag, which takes a few tries, and after dark an old friend from his unit drives over to sit by the fire and tell stories until every last animal is asleep.

<img src="docs/screenshots/veterans.gif" alt="Veterans Day: the rancher, in uniform, finds the animals lined up and saluting; the smallest gives him a medal made from a jar lid, he salutes, and their caps fly into the air; then, after dark, he and an old friend sit by a campfire telling stories to the animals" width="760" />

**Thanksgiving** brings hay bales, pumpkins and drifting leaves all week. On the day a turkey struts about, the animals wear paper feathers they made themselves, and it looks as if the rancher is after his dinner. Click the turkey and he runs after it with a net; it gets away differently each time. (If you spot a haystack with feet, say nothing.) At 4:00 the animals set a long table on the hill, with one chair empty, and it turns out what he has been trying to hand over all day: an invitation. Then they take turns saying what they're thankful for, which includes your tabs, until it is dark and everyone dozes off, full. Double-click the barn for a parade with a giant balloon of one of the animals. It gets away every year. And on Friday the turkey is asleep on the leftovers, in the rancher's hat.

<img src="docs/screenshots/thanksgiving.gif" alt="Thanksgiving: the rancher sneaks up on a turkey with a net and catches himself; at a long table on the hill he holds out a card, the turkey reads that it is invited to dinner and hops onto the empty chair; and late that evening everyone is asleep at the table and the turkey is wearing his hat" width="760" />

**Hanukkah** lasts all eight days. The animals have knitted themselves blue and white scarves and built a big menorah out of fence posts and lanterns, and at sundown every evening the rancher climbs a ladder and lights one more (a little early on Friday, after dark on Saturday). He takes the light from the barn's old lantern, which has oil for one more night. The next night it's still burning, and the next, and nobody likes to ask. On the eighth night everybody dances round the menorah. Click the dreidel in the grass to play three of the animals for chocolate coins; you keep yours until the end of the holiday, and the goat eats its own. Double-click the barn for the dreidel the rancher carved himself. It spins very well. He has trouble getting off.

<img src="docs/screenshots/hanukkah.gif" alt="Hanukkah: the rancher stands on a ladder, which one of the animals pushes along a menorah of lanterns while he lights three of them and the helper; he runs on top of a giant spinning dreidel until it throws him off; and on the eighth night, with every lamp lit, he finds the barn's old lantern has been dry since the first" width="760" />

**Christmas** starts on December 1st, with a tree. Click it once a day to hang one more ornament: there is one for each of the year's holidays, and one for each of the animals. At dusk the rancher switches on the lights, and nothing happens. (It's the goat.) If there's real snow the animals have built a snowman that looks like him; if there isn't, two sheep are standing on each other with a carrot. On the 24th at 12:24 he reads out everybody's letters to Santa. The pig wants to fly. After dark a sleigh lands on the barn, one reindeer short, and somebody has to fill in. At midnight the animals can speak, for one minute, in whole sentences. In the morning, click the presents: the rancher's mother has been knitting. One is for you. Give it a good shake. Double-click the barn on any of these days for a carol.

<img src="docs/screenshots/christmas.gif" alt="Christmas: a sleigh on the barn's roof, with a pig in front of it in place of a reindeer, drops off the roof, skims the field over the ducking animals and climbs away; the rancher drops his mug of cocoa as it passes over; at midnight a dog says it knows that it is only a ball; and in the morning the animals open sweaters under the tree" width="760" />

Holidays go by your computer's clock. In Settings you can turn them off, or show one whatever the date: pick it from the list, or go through them with ‹ and ›. Some have a moment to jump to, such as the countdown to midnight, the groundhog's forecast or the next parade. Pages already open change straight away. You can also put a time in the page's address: `newtab.html?at=2026-12-31T23:59:45`. What was decided for each of them is in [docs/holidays.md](docs/holidays.md).

### And the rest

| Feature | What it does |
| --- | --- |
| **Sync** | Optional, through [your own server](#run-the-server), with a username and password. Changes made in two browsers are merged. |
| **Import from Workona** | Takes Workona's JSON export: sections, workspaces, tabs, resources (as saved links) and archived workspaces. Notes and tasks are not brought over. |
| **Window names** | Names each window after its section and workspace, like "🧾 Money » Taxes" (macOS, needs a small helper). |
| **Backup** | Settings → Backup downloads everything as JSON. |
| **Light and dark** | Follows the system. |

## Install the extension

Needs Chrome 121 or newer, or a browser built on it (Brave, Edge, Vivaldi, Arc).

1. Get the code: `git clone https://github.com/stanidesis/tabstead.git`, or **Code → Download ZIP** on GitHub and unpack it.
2. Open `chrome://extensions` (`brave://extensions`, `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and pick the `extension/` folder.
3. Click the TabStead toolbar button to open the side panel. In a window with tabs, use **Save workspace**.
4. Shortcuts are at `chrome://extensions/shortcuts`. Set Open/Find to **Global** to use it from other apps.
5. Optional, macOS only: `sh install.sh` registers a small helper that names each window after its workspace. Everything else works without it.

To update, `git pull` (or download again) and press the reload button on the extension's card.

### What it asks for, and why

| Permission | Used for |
| --- | --- |
| Access to all sites, scripting | Giving a tab a sleeping icon and its saved title just before unloading it, and the bookmark on saved links' icons. Reading a page's [description](#descriptions), what it is playing (and pausing it), and a link's text for **Save to…**. Nothing read is sent anywhere |
| Bookmarks, history, recently closed tabs | Finding them in Open / Find. Read when you open it, never stored or synced. The one thing kept, in this browser only, is the icon of each search engine's site |
| Tabs, tab groups | Workspaces |
| Context menus | **Open in…** and **Save to…** when you right-click a link |
| Native messaging | The optional macOS window name helper |

It sends nothing anywhere except to the sync server you configure, if you configure one, and to Open-Meteo if you turn on the weather. Web searches go to the engine you pick, like any other.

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
| `extension/ui/` | Side panel, Open/Find window, new tab page, settings |
| `server/server.js` | Sync server: accounts, tokens, newest-version-wins record store |
| `native-host/host.py` | Sets a window's name through AppleScript |

How sync resolves conflicts: the server keeps the newest version of each record. Before pushing, the extension pulls; if a workspace's tabs changed on both sides it merges them (server's list, minus tabs closed here, plus tabs opened here). A workspace open in two browsers at once stays in step: tabs opened or closed in one are opened (unloaded) or closed in the other.

## Tests

```sh
npm test               # logic and server
npm install && npx playwright install chromium
npm run test:browser   # loads the extension into Chromium, and tests what your changes can affect
```

The browser tests for workspaces, tabs, sync and Open / Find always run. Those for the farm take much longer, so each holiday has a file of its own in `test/browser/farm` and is left out unless something it is made of has changed. To choose for yourself: `npm run test:browser -- easter finder` runs those files, `-- --core` all but the farm, `-- --all` everything (about 20 minutes).

`node scripts/make-emoji.mjs` rebuilds the list of emoji names (from [emojibase](https://emojibase.dev/), MIT). `node scripts/screenshots.mjs` retakes every picture in this README, from the real extension with made-up workspaces and made-up sites, served by a proxy in the script so nothing goes out (needs ffmpeg for the GIFs).

## Contributing

Bug reports and ideas are welcome as [issues](https://github.com/stanidesis/tabstead/issues). This is maintained in spare time, so replies may be slow. For a code change, open an issue first unless it is small; run `npm test` and `npm run test:browser` before sending a pull request. There is no build step: the extension is plain JavaScript modules.

## License

[MIT](LICENSE)
