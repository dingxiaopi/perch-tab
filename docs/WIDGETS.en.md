# Widget guide

[简体中文](WIDGETS.md)

A widget is one folder plus one line in the registry. You don't need to touch the shared types, storage, sync or translation files.

## Quick start

```bash
npm run widget:new water-log
npm run dev
```

The first command creates a working widget and registers it. Open the [local web app](http://localhost:3001/), right-click an empty spot on the desktop and choose "Add widget" to find it.

Existing widgets to learn from:

| Widget                                   | Good example of                              |
| ---------------------------------------- | -------------------------------------------- |
| [Time progress](../src/widgets/progress) | The simplest display-only widget             |
| [Habits](../src/widgets/habit)           | Data saved per card, with a detail panel     |
| [Exchange rates](../src/widgets/fx)      | Network requests, caching and retry          |
| [2048](../src/widgets/game2048)          | A game whose progress is shared by all cards |

## Folder layout

```text
src/widgets/habit/
  index.ts        definition, metadata only
  Card.tsx        desktop card, required
  Panel.tsx       detail view, optional
  data.ts         config validation, logic and requests
  messages.ts     Chinese and English text
  habit.test.ts   unit tests for data.ts
```

Register it in `WIDGETS` in [registry.tsx](../src/widgets/registry.tsx). The key must match `kind`.

## Definition

```ts
export default defineWidget({
  kind: 'habit', // never rename after release: saved layouts refer to it
  category: 'efficiency', // efficiency, time, info or games
  icon: ListChecks,
  tint: 'linear-gradient(135deg,#5aa58c,#b7dcc4)',
  sizes: ['2x2', '4x2', '2x4'],
  defaultSize: '2x2',
  t, // from messages.ts, must include name and desc
  card: () => import('./Card'),
  panel: () => import('./Panel'),
  config: habitConfig,
});
```

Optional fields:

| Field           | Purpose                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| `sample`        | The preview shows demo data, so the gallery labels it "Sample"                                       |
| `standalone`    | Opens from local search without a card on the desktop. Needs a detail view and `shared` data         |
| `skins: false`  | Turns off gradient color schemes                                                                     |
| `surfaces`      | Materials the user can pick, all by default. Use an empty array if the widget has its own background |
| `panelWidth`    | Width of the detail dialog, 560 by default                                                           |
| `extensionOnly` | For widgets that rely on extension APIs. Hidden from the web app’s widget store                      |
| `langs: ['zh']` | For widgets that only make sense to Chinese users                                                    |
| `menu`          | Extra context menu actions                                                                           |
| `network`       | Required for networked widgets: origin, purpose and credit                                           |

## Saving data

Describe the data with `defineConfig` in `data.ts`, then read and write it with `useWidgetConfig`, which works like `useState`:

```ts
const [config, setConfig] = useWidgetConfig(habitConfig, id);
```

- `scope: 'instance'` keeps data per card. `'shared'` uses one copy for all cards.
- `read` turns unknown stored data into a valid config. Return `null` if it can't be recognized, and never throw.
- If you change the data of a released widget, `read` must still accept the old shape. Add a test with old data.
- Data stays on the device, is included in backups and updates across tabs. It isn't synced through the browser unless you set `sync: true` and add the `kind` to `SYNCED_KINDS` in [widgetData.ts](../src/lib/widgetData.ts). Sync storage is about 100 KB in total, so keep it small. Edits from two devices are merged by item `id`, and date lists are merged day by day.
- Never sync private content such as addresses or tokens.

## Rules

**Network and privacy**

- Make requests only in `data.ts`, through `useFeed`, over HTTPS, without cookies, cached for at least 10 minutes.
- The API must support CORS, allow this use and need no key. Don't add fixed host permissions.
- Don't load remote scripts, embed third-party pages or add analytics. The Chrome Web Store also forbids remote code in extensions.
- For a new data source, update the [privacy policy](../src/public/privacy/index.html), [API list](API-COSTS.md) and [review notes](../store/review.md).

**Interface**

- Wrap the card in `WidgetShell` and use the `--w-*` variables for text and lines, so it stays readable in the glass, light and dark styles. Pass `glass` for your own background.
- Every declared size must display properly. Truncate long content instead of overflowing.
- Networked widgets need four states: loading, stale after a failed update, failed with a retry, and empty.
- When `preview` is true, use fixed sample data, make no requests and write nothing.
- Buttons need accessible names and keyboard support. Add `data-no-drag` to buttons on the card so they don't start a drag.
- Respect reduced motion. Use `useNow` for timed updates.

**Sound**

- Play only after the user clicks, never on load or refresh. Always offer a stop button, and play in one tab at a time. See [Ambient sounds](../src/widgets/ambient).

**Games**

- Write the rules as pure functions in `data.ts` and pass in the random source, so they can be tested.
- Support both keyboard and touch with `useGameKeys`, `useSwipe` and `useLongPress` from [gameKit.tsx](../src/widgets/gameKit.tsx). Use `useGameClock` for timing and `seeded` for fixed puzzles.
- Real-time games pause when the user leaves the page. Leave Esc for closing the dialog.
- Don't use other people's artwork, trademarks or protected level designs.

## Checks

```bash
npm run typecheck && npm run lint && npm test && npm run test:e2e
```

The [contract tests](../src/widgets/registry.test.ts) and [browser tests](../e2e/widget-contract.spec.ts) pick up every registered widget automatically. They cover metadata, matching translations, damaged data, every size in all three styles, previews without requests or writes, and opening and closing the detail view. Text truncation and visual quality still need a person to look at screenshots.

## Ways to contribute

| Type             | Example                                        | Process                                                                                                                                                   |
| ---------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No code          | Point the Custom data widget at a JSON address | Share the address and the fields                                                                                                                          |
| Local widget     | Water log, small games                         | Open a pull request                                                                                                                                       |
| Networked widget | Stocks, parcel tracking                        | Open a [widget proposal](https://github.com/dingxiaopi/perch-tab/issues/new?template=widget_proposal.yml) first to agree on API terms, privacy and upkeep |

There is no runtime plugin store for third-party code. It would need remote code, permission isolation and security review, which doesn't fit extension store rules or the project's current capacity.

## Compatibility

- The 18 early widgets keep their `kind`, storage fields and sync behavior. Time progress and Exchange rates have moved to this structure. The others will move when they next need changes.
- A well-formed `kind` that this version doesn't know is kept as an "Unsupported widget" placeholder, along with its data. It can be moved or deleted. This way an older device never removes newer widgets through sync.
- Deleting a widget leaves its data on the device, because undo depends on it. Cleanup rules haven't been designed yet.
