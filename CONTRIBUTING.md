# Contributing

[简体中文](CONTRIBUTING.zh.md)

## Setup

Use Node.js 24 and npm, then run `npm ci` and `npm run dev`.

## Adding a widget

Run `npm run widget:new <kind>` to create a working widget, then follow the
[widget guide](docs/WIDGETS.en.md). Local widgets can go straight to a pull
request. For widgets that use the network, open a
[widget proposal](https://github.com/dingxiaopi/perch-tab/issues/new?template=widget_proposal.yml)
first.

## Changes

- Keep changes focused and explain user-visible behavior in the pull request.
- Add or update tests for date, storage, and interaction behavior.
- Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and `npm run test:e2e` (install Chromium with `npx playwright install chromium` first).
- Use Conventional Commits, for example `feat: add local countdowns`.

## Pull requests

Describe the problem, the chosen solution, test coverage, and any privacy or
permission changes. Include screenshots for visual changes.
