<p align="center"><a href="README.md">简体中文</a> | <strong>English</strong></p>

<p align="center"><img src="src/public/icon.svg" width="76" alt="Perch"></p>

<h1 align="center">栖点 Perch</h1>

<p align="center">A local-first new tab for your favorite sites, projects and daily focus.</p>

![Perch desktop with Glow icons, weather, calendar, headlines and to-dos](store/assets/en/01-home.png)

## Quick start

Perch (栖点) runs as a standalone web app and as a Chromium extension, both built from the same React and TypeScript codebase. You'll need Node.js 24 and npm.

```sh
git clone https://github.com/dingxiaopi/perch-tab.git
cd perch-tab
npm ci
npm run dev
```

Open the [local web app](http://localhost:3001/). Right-click an empty spot on the desktop to add widgets, and press `⌘ K` or `Ctrl K` to search and run commands.

### Install the browser extension

1. Run `npm run build`.
2. In Chrome, open `chrome://extensions` and turn on Developer mode.
3. Click **Load unpacked**, pick `.output/chrome-mv3`, then open a new tab.

### Deploy the web app

Run `npm run build:web` and publish `dist-web/` to any static host. To serve it from a subpath such as `/perch-tab/`, use `npm run build:web -- --base /perch-tab/`. The extension is built separately.

The repo ships with a [GitHub Pages workflow](.github/workflows/pages.yml). Pushes and pull requests only run checks; nothing gets published by accident. When you're ready to go live, choose GitHub Actions under Settings → Pages, then run **Publish web app to GitHub Pages** manually from the Actions tab on the `main` branch. The workflow picks up the deploy path from your Pages configuration.

## Features

- **Bulk add** Choose "Add in bulk" in the add panel, find it in the command palette, or paste several URLs into the custom icon's URL field. It accepts whitespace-separated HTTP(S) URLs, common bare domains and Markdown links. Mix sites from the library with pages saved in your projects, tick the ones you want, rename them, give text icons a shared color, and turn two or more into a folder. Duplicates already in the current group or its folders are skipped — paths, query strings and anchors all count as different. A single undo removes the whole batch. Project pages added to the desktop follow the desktop's sync settings.
- **Favorites and colors** Star any card in the widget or site gallery, then filter by "Favorites". Once you've picked a background for a custom icon, click "Save color" to reuse it for other icons and bulk adds.

- **Add panel** Click "+" on the desktop to switch between widgets, the site gallery and custom icons. While the panel is open, it remembers the target group, filters, size and icon draft. Click a widget preview to enlarge it and press Esc to go back. Previews marked "Sample" use demo data.
- **Sites and icons** [Glow](docs/perch-icons.png) is the default icon style. Preview [Frosted or Mono](docs/icon-styles.png) and Minimal under Settings → Icons & grid. Only automatic icons change. Custom images, text and backgrounds stay as set. Click "+" in the site gallery to add a site directly, or click its name to customize it first. Choose from quick styles, text icons, a dropped-in image, or a searchable offline icon library. Sites already in the group are marked as added; to add one again, confirm it from the custom icon panel.

- **Desktops and scenes** Open from a right-click on the desktop, from Settings or from the command palette. The Study, Development and Design templates each create a new group and leave your current desktop untouched. To-dos and the Pomodoro timer keep their existing data.
- **Free layout** On by default: drag tiles anywhere and they stay, snapped to the grid. Drop on a tile of the same size to swap. Narrow windows keep their own positions. Turn it off per group in Settings. In edit mode, marquee-select several tiles and move them together with the arrow keys or the arrows in the bottom bar; undo with `⌘Z` / `Ctrl Z` or "Undo desktop change" in the desktop's right-click menu. Narrow windows reflow temporarily. Turning it off restores the automatic layout, turning it back on brings your positions back, and "Close gaps" clears the saved positions.
- **Scheduled switching** Pick a group for every day, weekdays or weekends, based on local time. A new tab opens the latest rule that has already fired today; at the same time of day, a rule with a specific date range wins. A manual switch sticks until the next rule fires, and switching waits while you're editing or dragging. Delete all rules to turn it off.
- **Per-group wallpaper and colors** Each group can use a built-in gradient, or follow the global wallpaper and its daily rotation. With adaptive colors on, the accent is sampled locally and light backgrounds get a darker overlay. Videos, cross-origin images whose pixels can't be read, and backgrounds without a clear hue use the default accent.

- **Today**: Click "Today" in the sidebar to see overdue and current to-dos, the next 7 days, countdowns, your latest project, focus history and a random unread article on one screen. Move everything overdue to today at once, or push a single task to tomorrow.
- **Calendar subscriptions**: Open "Calendar subscriptions" from Today or the month view, then paste an ICS address from Google, iCloud or Outlook, or import an `.ics` file. Events show up in Today and the month view and refresh hourly. Addresses and events stay on this device. The extension asks for access only to the site you enter; most calendars block web pages, so the web app usually needs a file.
- **Custom data widget**: Enter an https address that returns JSON, pick the number, text or list to show, and it appears on your desktop, refreshed every 10 minutes. Content is shown as plain text and no outside code runs. The web app can only read APIs that allow cross-origin requests.
- **To-dos in plain language**: Type `report Friday`, `call mom tomorrow 3pm` or `water plants every Monday` in any to-do field or the command palette. Dates, times and repeats are recognized at the start or end of the text; click "Keep as text" if it guessed wrong. Completing a repeating task creates the next one.
- **Reminders**: Get a system notification when a timer ends or a timed to-do is due. Turn it on in Settings → General, or from the prompt the first time you need it. The extension reminds you even with every new tab closed; the web app needs an open tab.
- **Extension: useful outside the new tab**
  - Right-click a page, link or selected text to save it to Read later, the current project or your to-dos. `Alt+Shift+S` saves the current page
  - Click the toolbar icon (`Alt+Shift+P`) to open Perch. Save a page with the context menu or `Alt+Shift+S`.
  - Type `p` and a space in the address bar to open your sites, reading list and project pages, or enter `todo report Friday`
- **Pinyin search**: `weibo` and `wb` both find 微博, in the search box, the command palette and the address bar. Matching happens on your device.
- **AI news widget**: Picks, hot topics and the daily digest from [AIHOT](https://aihot.news/en), with category and keyword filters, a link to each original and Read later. It is on the default home page, refreshes every 15 minutes and stops when you remove it. See [usage terms](docs/API-COSTS.md).
- **Pick for me widget**: What to eat, who goes first: pick one at random from your own list. Each card keeps its own options, with no network use.
- **Off-work countdown**: Enter your monthly pay to see what you have earned today, and click the amount to hide it. Pay stays on this device and is left out of sync and plain backups.
- **Focus history**: The Pomodoro detail shows a 16-week heatmap, this week against last week, and time per project. Stored on this device only.
- **Tool widgets**: Translate (built-in on-device translation in desktop Chrome 138 or later), QR code (with shapes, colors and center text), calculator, unit converter, password generator and text tools (JSON, timestamps, Base64, URL encoding, word count). No account needed. Choosing web translation sends text to the selected site.
- **Feeds widget**: Enter a site or RSS address to see new posts from up to 20 sources, and save them for later. Most sites can only be read by the extension. Addresses stay on this device and are never synced.
- **Focus stats widget**: A heat map of Pomodoro focus time, with streaks and a yearly total.
- **Weekly review widget**: Sums up a week of completed to-dos, focus time, project notes and habits, and lets you page back through earlier weeks. Move unfinished tasks to next week, add a note and copy it all as a Markdown report. Also opens from Today or local search. To-dos you clear after completing stay in the review for a year, and you can delete those records at any time. Notes and records stay on this device and are never synced.
- **Bookmarks widget** (extension): Keeps one browser bookmark folder on your desktop and follows changes in the browser. Asks for the bookmarks permission on first use, and only reads.
- **Snippets widget**: Copies emails, addresses, replies and commands in one click. Stored locally, excluded from sync and included only in encrypted backups. Do not store passwords.
- **Project widget**: Shows a project’s next step, to-do progress and links. Follows the most recent project, or pin one.
- **Agenda widget**: Shows subscribed calendars, to-dos and countdowns for the next 7 days on the desktop. Check off to-dos right on the card, or click it to open Today.
- **Recently closed tabs** (extension): Open it from the command palette or the desktop context menu to reopen a page or a whole window. It asks for permission on first use, reads this device only, stores and uploads nothing, and access can be removed at any time.
- **Switch workspaces** (extension): "Switch to this" in a project saves the pages in the current window to a project you choose, closes their tabs, then opens the target project. Pages are saved before anything closes, tabs stay if a page fails to open, and pinned tabs are left alone. Unsubmitted content in those pages is lost.
- **Pick up where you left off**: The "Projects" sidebar keeps web pages, a next step, notes and to-dos for each project, and archives each wrap-up note in a progress log. Leave a note when you start a focus session, pause or wrap up, and the most recent project appears under the search box in your next new tab. Projects live on this device, are included in JSON backups, and are not synced across devices.
- **Tab stash**: Both the web app and the extension accept a paste of several URLs. In the extension, "Collect tabs from this window" asks for tab permission only when you click it, lets you review and tick tabs before saving, and never closes the originals. Only HTTP(S) pages are stashed, and paths, query strings and anchors are kept when deduplicating. With permission granted, the extension skips pages already open in the current window; in the web app, opening many links at once may be limited by the browser's pop-up settings. Backups contain full URLs, so watch for private information in links.
- **Local search**: Press `/`, or start your query with `/` in the search box. Nothing is sent for suggestions and nothing is saved to search history. It finds sites, groups, desktop widgets, to-dos, note text, read-later links, countdowns and projects (including next steps, page titles and URLs). In the command palette or local search, type `todo Send draft Friday` to jot a to-do, `25 min` to start a focus session, or `(128+32)*3` to calculate and press Enter to copy.
- **Start-up group**: Settings → General → New tab can remember the last group. Off by default.

- **Icon desktop**: Sites, folders and widgets share one auto-arranged grid; use multiple groups and switch with the scroll wheel or `Alt+↑↓`
- **Drag and drop**: Drag to reorder while other icons glide out of the way; hover over an icon to make a folder; drop onto a sidebar group to move it there;
  drag out of a folder to remove it; `Esc` cancels a drag and `⌘/Ctrl+Z` undoes
- **Command palette**: `⌘K` / `Ctrl K` searches every site across groups and folders, switches groups and runs actions (change wallpaper, minimal mode, import bookmarks…)
- **Bulk editing**: In edit mode, marquee-select or `⌘`-click to pick several items, then move them to another group or delete them; `⌘A` selects all and `Delete` removes
- **Import bookmarks**: The extension reads your browser bookmarks in one click (permission requested on demand); in the web app, drop in an exported bookmarks file. Bookmark folders become icon folders and duplicate URLs are skipped
- **Migrate from other new tab pages**: Import backups from Infinity (`.infinity`), iTab (`.itabdata`) and WeTab; the source is detected automatically. Their groups or pages become groups, folders are kept, text icons keep their name and color, and duplicate URLs and non-web links such as `javascript:` are skipped. Preview before importing and undo in one step afterwards
- **Countdowns and holidays** Each Countdowns card keeps its own events, with solar or lunar dates and yearly repeats. Past anniversaries show how many days have passed; several events scroll inside the card and can be pinned in the details. Existing cards keep their original list, and new cards start empty. The Holidays widget shows public holidays and make-up workdays separately.
- **Trending subscriptions** In the details, change subscriptions and move lists up or down; keyword filtering keeps the original ranks. Each card keeps its own subscription order and source. Trending lists and Rising on GitHub scroll inside the card and remember the last list or period you picked.
- **Read later** Click "Read later" in the sidebar or add the widget of the same name. Save links by right-clicking a desktop site, clicking the bookmark button in Trending and Rising on GitHub details, or pasting several URLs or Markdown links into the list. All cards share one list on this device, and the desktop shows unread items only. Search titles and URLs, rename items, mark them as read, or undo a removal. The list is included in JSON backups, is not synced to the cloud, and page content is never downloaded.
- **Calendar and to-dos** Pick a date in the calendar to add or tick off to-dos. A dot marks days with unfinished tasks. Click a task to open its details, where the calendar icon reschedules it or clears the date.
- **Calendar and countdowns** Once you add a Countdowns card, the month view marks every group's countdowns with an orange dot. Click a date in the calendar, choose the target card and press "+" to add one, or click an existing event to edit it.
- **Widget appearance** Right-click a card and choose "Customize widget" to preview and save its name, corner radius and material. Six gradient color schemes are available, and Countdowns and Holidays cards can change color too. Weather, Notes and Almanac keep their own backgrounds.
- **Subtasks** Click the subtask icon next to a task in the to-do details to add steps one by one, or paste a whole list. Cards, Today and projects show the progress. The next round of a repeating task starts unchecked.
- **To-dos and notes** Star a task in the to-do details to keep important unfinished tasks at the top. After deleting a to-do, clearing completed ones or deleting a countdown, click "Undo" within 5 seconds. Drag a note by its top edge, and click the top-right corner to expand it.
- **Widgets**: Weather, calendar (with lunar dates, public holidays and almanac hints), to-do, notes, countdowns (lunar dates supported), Pomodoro, quotes, time progress, analog clock,
  holiday schedule, almanac, end-of-workday countdown, world clock, exchange rates, trending lists (Weibo / Zhihu / Baidu / Toutiao / The Paper / Juejin / SSPAI / Bilibili / Douyin / V2EX / Hacker News and more), Rising on GitHub, Read later, Habits and Ambient sounds, each in several sizes. **Click a widget to open its details** (hourly and 7-day forecasts, recent station temperatures and [offline city search](docs/WEATHER.md),
  a converter for exchange rates, a larger editor for to-dos and notes)
- **Habits and ambient sounds**: Check off habits on the card or in Today and keep a streak going. Mix six sounds, set a stop timer or let them follow Pomodoro. They are generated on your device, with no network use
- **Games**: 2048, Minesweeper, Snake and Sudoku with a daily puzzle. Add them from the Games category, or press `/` and search by name. Play with the keyboard or touch. Progress and best scores stay on the device
- **Search**: The extension respects the browser default. Press `Tab` to switch to a site or use a prefix such as `gh ` or `yt `. The web app supports custom engines and optional Baidu suggestions. Both include local matches, direct navigation and history.
  start typing anywhere on the page to search
- **Wallpapers**: 12 built-in flowing gradients (instant and offline), 4 animated wallpapers (flow / starfield / aurora / snowfall, generated on the fly and offline),
  landscape photos, solid colors, your own image or video upload, or a video URL, with adjustable blur and dimming. Star built-in wallpapers to save them; with two or more saved, the daily rotation can cycle through them across categories. Picking a wallpaper by hand or shuffling pauses the rotation. Click the expand button at the top-left of a thumbnail to try it full screen, switch with the arrow keys or a swipe, and press Esc to discard the preview.
- **Standby**: After a period of inactivity (or on demand), switch to a full-screen clock with the date, lunar date and weather. Press any key to return; the clock drifts slowly to prevent burn-in
- **Appearance**: Icon size, corner radius, spacing and columns; widget material (frosted glass / light / dark); panel theme; minimal mode (double-click the desktop)
- **Site library**: 80+ popular sites one click away, with brand logos bundled locally — no network requests
- **Chinese and English**: Follows your browser language, or switch in Settings. English users get their own default layout (YouTube, Reddit, Gmail…) and holidays,
  and the lunar calendar library isn't loaded by default
- **Cross-device sync** (extension, optional): Uses your browser's built-in sync and never touches a Perch server; search history, focus history, weekly notes and local images stay on the device. Changes from two devices are merged item by item, and if both edit the same note, both versions are kept. Habit check-ins are merged day by day
- **Automatic backups**: One copy a day is saved on this device (the latest 7 are kept), plus one before each import, restore, layout reset or when sync is turned on. Restore them in Settings → Data. Clearing browser data removes them too, so still export important data now and then
- **Your data**: Plain JSON includes links and notes but excludes searches, snippets, pay, subscriptions and custom sources. Use encrypted backups for transfers. Keep wallpaper and calendar files separately. Reconnect restored sources individually. Changes sync between open new tabs.
- **Resilience**: Everything read from storage is validated and repaired, and a failing widget only affects itself. If the whole page ever crashes, a fallback screen lets you export a backup or reset to defaults in one click

### Features made for Chinese users

Perch started as a Chinese product, and some features are built specifically for users in mainland China. They're all still there in the English UI:

- **Lunar calendar**: The calendar, clock, standby screen and countdowns can show Chinese lunar dates. For English users this is off by default and the lunar library is only loaded once you turn it on or create a lunar countdown.
- **Almanac (黄历)**: A traditional Chinese almanac widget with the day's auspicious and inauspicious activities.
- **Holiday schedule (放假安排)**: China's official public holidays and make-up working days.
- **Trending lists**: Most sources are Chinese platforms (Weibo, Zhihu, Baidu, Toutiao, Bilibili and others); Hacker News, V2EX and GitHub are available too.

The default layout depends on the language. English users start with YouTube, Reddit, X, Gmail, Netflix, Spotify, Wikipedia and similar sites, with holidays and countdowns such as Christmas and Halloween. Chinese users start with Bilibili, Zhihu, Weibo, Xiaohongshu and other Chinese sites, along with Chinese holidays. Switching the language later doesn't replace a layout you already have.

## Development and testing

For a new development session, start with [the contributor and agent entry point](AGENTS.md) and [the project handoff](docs/HANDOFF.md). These notes cover release status, product decisions, source locations and regression tests.

```sh
npm run dev:ext
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

[Contributions](CONTRIBUTING.md) are welcome. Before reporting an issue, remove personal bookmarks, backup data and anything private from screenshots. For security issues, see the [security policy](SECURITY.md).

## Architecture

```
src/
  store/        zustand state: desktop (groups and icons), settings, data (widget data), ui (transient state)
                storage.ts: persistence (writes batched every 200ms; tells the user when storage is full instead of silently dropping data)
                cloud.ts: optional cross-device sync (chrome.storage.sync, compressed and chunked, three-way merge in lib/merge3.ts)
                bridge.ts: takes in the background inbox and mirrors searchable items
  entrypoints/  background.ts (context menus, address bar, reminders), newtab
  i18n/         translations: zh.ts is the single source of keys; en.ts fails to compile if a key is missing
  lib/layout.ts pure layout functions: move, merge, folder cleanup (unit tested)
  lib/schema.ts validation and repair of persisted data (unit tested)
  lib/backup.ts backup / restore / reset (independent of the store, so the crash screen can use it)
  components/
    shell/      desktop: grid, icons, drag engine (drag.ts), search, clock, sidebar, wallpaper
    overlays/   dialogs: add/edit icon, widget gallery, settings, calendar, folders, context menu
  widgets/      widgets (lazy-loaded), registered in registry.tsx
  data/         site library, wallpapers, default layouts, Glow artwork, brand paths
```

- **Layout model**: Each group holds an ordered list of sites, folders and widgets. Free layout stores grid positions separately.
  The default layout is arranged automatically with CSS Grid.
- **Drag and drop**: A custom Pointer Events engine rather than HTML5 DnD, for a ghost that tracks the pointer, make-way animations and hover-to-merge.
- **First paint**: `public/boot.js` paints a snapshot of the last wallpaper before any scripts load, so a new tab never flashes white.
- **Background and pages**: The background script cannot read localStorage, so the two sides exchange an inbox, a reminder list and a search mirror through `chrome.storage.local`. See `lib/bridge.ts`.
- **Bundle size**: Dialogs, widgets, the lunar library and the animation engine are all loaded on demand; the lunar library loads only when lunar dates are on or a lunar countdown exists.
- **Fault tolerance**: The root, every widget and every dialog have their own error boundary. If an extension update leaves an old page unable to load a chunk, it asks you to refresh instead of going blank.
- **Security**: Executable schemes such as `javascript:` and `data:` are blocked at input, on load and when opening links.

To add a widget, run `npm run widget:new <kind>` to create and register it, then follow the [widget guide](docs/WIDGETS.en.md).

To add UI text, add the key to `src/i18n/zh.ts` first, then to `en.ts` (a missing key fails the build), and use `t('key', { vars })` in code.
Don't call `t()` directly in module-level constants (it's evaluated only once at load time); use a getter or store the key instead.

## Data and privacy

- Perch needs no account. Your layout, notes, projects and the rest are stored in your browser by default. The web app, the extension and different domains each keep separate data. A standard JSON backup includes URLs, projects, notes and tasks. Use an encrypted backup to transfer search history, snippets and custom sources, which may contain private tokens. Keep the password separately. Lost passwords cannot be recovered.
- The extension encrypts widget data, projects, related caches and automatic backups locally. Anyone using the unlocked browser can still view them. This protection excludes layouts, settings, the background index, pending saves, reminders and web app storage.
- Browser sync uses `chrome.storage.sync` when enabled. Projects, search and focus history, snippets, calendar subscriptions, RSS, custom data and chart URLs, and local images are excluded.
- The toolbar opens a new tab. Saving from the context menu or keyboard shortcut may read the page title and URL. The extension injects no scripts. It requests bookmark, tab, recent session, notification and site permissions as needed. Revoke them in Settings → Data.
- For address bar search, the extension keeps a local copy of the titles and URLs of your sites, reading list and projects for the background script. It is never uploaded.
- The extension sends queries on submission. Optional suggestions in the web app send typed queries to Baidu and are off by default. Use `/` local search to look things up on your device. When the web app fetches an icon for a site that isn't built in, it sends the site's origin to Google.
- Online features call third-party services on demand, including MET Norway / Meteostat, Frankfurter, Baidu, Unsplash and trending-list providers. Built-in quotes, icons and gradient rotation work offline. See [API costs and licensing](docs/API-COSTS.md) before release. Weather requests send the location you chose. Availability and update frequency of these services may change.
- The extension asks for permission before fetching Chinese trending lists from [UAPI](https://uapis.cn/docs/api-reference/get-misc-hotboard?type=weibo); you can also point it at your own DailyHotApi instance. If a list is not connected or fails to load, the card links to the platform's own page. Rising on GitHub uses GitHub's official search API and ranks recently created repositories by total stars.

## License and credits

Perch is released under the [MIT License](LICENSE). Glow combines custom illustrations with brand paths from [Simple Icons](https://simpleicons.org) (CC0). Trademarks belong to their respective owners. The public release doesn't include third-party App Store icon packs. You can pick an icon for each site when editing it, or use images you have the right to use.

The trending-list APIs and data formats are based on [DailyHotApi](https://github.com/imsyy/DailyHotApi) (MIT, © imsyy).
