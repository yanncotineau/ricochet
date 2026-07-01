# Ricochet

Send your current search to another engine, same query, same tab, in one click.

![Ricochet](icons/icon128.png)

## Features

- Floating button on search results pages that re-runs your query on another engine.
- Preserves the tab (web, images, videos, news) when the target supports it.
- Shows a favicon directly when one engine is enabled, or a small menu when several are.
- Drag to reorder engines and toggle them on or off from the popup.
- Optional keyboard shortcut to jump to your top engine.
- Optional "reveal only when nearby" mode so the button stays out of the way.
- One permission (`storage`). No tracking, no network calls.

## Built-in engines

Google, Bing, Yahoo, DuckDuckGo, Yandex, Ecosia, Brave, Qwant, Startpage.

## Install

No build step, load it directly.

**Chrome, Edge, Brave, Opera, Vivaldi**
1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click "Load unpacked" and select this folder.

**Firefox**
1. Open `about:debugging#/runtime/this-firefox`.
2. Click "Load Temporary Add-on" and pick `manifest.json`.

## Project layout

- `engines.js` - built-in engine catalog (host detection, query param, tab rules, URL templates).
- `core.js` - pure logic (no DOM, no browser APIs), covered by `test/core.test.js`.
- `index.js` - content script, renders the floating button.
- `popup/` - the only settings UI.
- `favicons.js`, `lake.js` - generated assets inlined as data URIs.

Run tests with `node test/core.test.js`.

## License

Personal project by [yanncotineau](https://github.com/yanncotineau).
