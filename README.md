# Ricochet

Ricochet sends your current search to another engine, keeping the same query and
the same tab, in one click. Run a search on Google, don't find what you want, and
feel like retrying on Yandex or DuckDuckGo? Click the button Ricochet docks in
the corner of the page and you land there instantly, still on whatever tab you
were using (Web, Images, Videos or News).

![Ricochet](icons/icon128.png)

## Features

- One-click re-search. A floating button on every supported results page sends
  your query to your other engines.
- Keeps the tab. Searching from Google Images takes you to the other engine's
  Images tab, News stays News, and so on, with an automatic fall back to Web when
  an engine has no matching tab.
- Smart button. A single enabled engine shows its favicon directly. When several
  are enabled you get a button that opens a small lake-side menu on hover, focus
  or tap.
- Pick and arrange. Toggle engines on or off and drag them into the order you
  want. That order decides which favicon shows first and which engine the
  keyboard shortcut jumps to. The menu shows every enabled engine except the one
  you are on.
- Configurable quick-switch key. Choose Alt+Shift plus a letter (or turn it off)
  to jump straight to the first engine in your list. The combination is
  restricted on purpose so it does not clash with the browser or the page.
- Reveal only when nearby (optional). Keep the button hidden until your cursor
  comes close to its corner, so it stays out of your way.
- Same tab or new tab, and four corner positions.
- Private by design. One permission (storage). No tracking, no analytics and no
  network calls: engine favicons and artwork are bundled and inlined.

## Built-in engines

Google, Bing, Yahoo, DuckDuckGo, Yandex, Ecosia, Brave, Qwant and Startpage, each
with its real favicon. Turn any of them on or off from the popup.

## Install

This is an unpacked extension with no build step.

Chrome, Edge, Brave, Opera or Vivaldi:

1. Open chrome://extensions (or edge://extensions, and so on).
2. Enable Developer mode.
3. Click "Load unpacked" and select this ricochet folder.

Firefox:

1. Open about:debugging#/runtime/this-firefox.
2. Click "Load Temporary Add-on" and pick ricochet/manifest.json. Temporary
   add-ons are removed when Firefox restarts; a signed build is needed for a
   permanent install.

## Using it

- Search on any supported engine and click the corner button to send your query
  elsewhere. Middle-click or Ctrl/Cmd-click opens it in a new tab.
- Open the toolbar popup to enable or disable engines, drag them into order, set
  the button position, choose the quick-switch key, and toggle "open in a new
  tab" and "reveal only when nearby".

## How it works

- engines.js holds the built-in catalog: how to recognise each engine, read the
  query, detect the current tab, and build a URL on the target engine.
- core.js contains the pure logic, with no DOM and no browser APIs. It is covered
  by test/core.test.js, which you can run with `node test/core.test.js`.
- index.js renders the floating widget. favicons.js and lake.js are generated
  assets: the real engine favicons and the menu artwork, inlined as data URIs so
  they render even under a strict page Content-Security-Policy.
- The popup is the only settings surface; there is no separate options page.

## Notes

- Google and Yandex country domains are covered out of the box for a broad set,
  for example google.fr, google.co.uk and yandex.ru.
- If an icon ever fails to load, a colored letter badge is shown in its place.

## License

Personal project by yanncotineau (https://github.com/yanncotineau).
