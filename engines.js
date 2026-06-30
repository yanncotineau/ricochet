/*
 * Ricochet - built-in search engine catalog.
 *
 * Shared by the content script and the popup. It only defines globals, so it
 * is safe to load in either context.
 *
 * Each engine is described declaratively:
 *
 *   id          unique id
 *   name        display name
 *   color       brand color (used for the favicon letter-badge fallback)
 *   hostRegex   regex (string) tested against location.hostname to detect that
 *               we are currently on this engine
 *   queryParam  the URL search param that holds the typed query
 *   verticals   ordered { id, match } rules; the first match decides the
 *               current tab, otherwise "web". A match is one of:
 *                 { param, equals }  search param equals a value
 *                 { param }          search param is present
 *                 { pathRegex }      regex tested against location.pathname
 *                 { hostRegex }      regex tested against location.hostname
 *   build       map of vertical -> URL template. "{q}" is replaced with the
 *               URL-encoded query. "web" is required; the rest fall back to it.
 */
(function () {
  if (globalThis.RICOCHET_DEFAULTS) return;

  // Shared default configuration (stored in chrome.storage.sync).
  globalThis.RICOCHET_DEFAULT_CONFIG = {
    enabled: true,
    position: "top-left", // top-left | top-right | bottom-left | bottom-right
    openInNewTab: false,
    revealNearby: false, // only show the button when the cursor is near its corner
    order: [
      "google",
      "bing",
      "duckduckgo",
      "yandex",
      "brave",
      "ecosia",
      "qwant",
      "yahoo",
      "startpage"
    ], // order engines appear in the menu
    disabledEngines: [], // engine ids the user turned off entirely
    shortcut: "Alt+Shift+S" // quick-switch to the first target; "Off" disables
  };

  globalThis.RICOCHET_VERTICALS = [
    "web",
    "images",
    "videos",
    "news",
    "maps",
    "shopping"
  ];

  globalThis.RICOCHET_VERTICAL_LABELS = {
    web: "Web",
    images: "Images",
    videos: "Videos",
    news: "News",
    maps: "Maps",
    shopping: "Shopping"
  };

  globalThis.RICOCHET_DEFAULTS = [
    {
      id: "google",
      name: "Google",
      color: "#4285F4",
      hostRegex: "^(www\\.)?google\\.[a-z.]{2,}$",
      queryParam: "q",
      verticals: [
        { id: "images", match: { param: "tbm", equals: "isch" } },
        { id: "images", match: { param: "udm", equals: "2" } },
        { id: "videos", match: { param: "tbm", equals: "vid" } },
        { id: "videos", match: { param: "udm", equals: "7" } },
        { id: "news", match: { param: "tbm", equals: "nws" } },
        { id: "news", match: { param: "udm", equals: "12" } },
        { id: "shopping", match: { param: "tbm", equals: "shop" } },
        { id: "maps", match: { pathRegex: "^/maps" } }
      ],
      build: {
        web: "https://www.google.com/search?q={q}",
        images: "https://www.google.com/search?q={q}&udm=2",
        videos: "https://www.google.com/search?q={q}&udm=7",
        news: "https://www.google.com/search?q={q}&tbm=nws",
        shopping: "https://www.google.com/search?q={q}&tbm=shop",
        maps: "https://www.google.com/maps/search/{q}"
      }
    },
    {
      id: "bing",
      name: "Bing",
      color: "#0F8FDE",
      hostRegex: "^(www\\.|cn\\.)?bing\\.com$",
      queryParam: "q",
      verticals: [
        { id: "images", match: { pathRegex: "^/images/search" } },
        { id: "videos", match: { pathRegex: "^/videos/search" } },
        { id: "news", match: { pathRegex: "^/news/search" } },
        { id: "maps", match: { pathRegex: "^/maps" } }
      ],
      build: {
        web: "https://www.bing.com/search?q={q}",
        images: "https://www.bing.com/images/search?q={q}",
        videos: "https://www.bing.com/videos/search?q={q}",
        news: "https://www.bing.com/news/search?q={q}",
        maps: "https://www.bing.com/maps?q={q}"
      }
    },
    {
      id: "yahoo",
      name: "Yahoo",
      color: "#6001D2",
      hostRegex: "^(www\\.|images\\.|video\\.|news\\.)?search\\.yahoo\\.com$",
      queryParam: "p",
      verticals: [
        { id: "images", match: { hostRegex: "^images\\." } },
        { id: "videos", match: { hostRegex: "^video\\." } },
        { id: "news", match: { hostRegex: "^news\\." } }
      ],
      build: {
        web: "https://search.yahoo.com/search?p={q}",
        images: "https://images.search.yahoo.com/search/images?p={q}",
        videos: "https://video.search.yahoo.com/search/video?p={q}",
        news: "https://news.search.yahoo.com/search?p={q}"
      }
    },
    {
      id: "duckduckgo",
      name: "DuckDuckGo",
      color: "#DE5833",
      hostRegex: "^(start\\.|html\\.|lite\\.)?duckduckgo\\.com$",
      queryParam: "q",
      verticals: [
        { id: "images", match: { param: "ia", equals: "images" } },
        { id: "videos", match: { param: "ia", equals: "videos" } },
        { id: "news", match: { param: "ia", equals: "news" } }
      ],
      build: {
        web: "https://duckduckgo.com/?q={q}",
        images: "https://duckduckgo.com/?q={q}&iax=images&ia=images",
        videos: "https://duckduckgo.com/?q={q}&iax=videos&ia=videos",
        news: "https://duckduckgo.com/?q={q}&iar=news&ia=news"
      }
    },
    {
      id: "yandex",
      name: "Yandex",
      color: "#FC3F1D",
      hostRegex: "^(www\\.)?yandex\\.(com|ru|com\\.tr|by|kz|uz|eu)$",
      queryParam: "text",
      verticals: [
        { id: "images", match: { pathRegex: "^/images" } },
        { id: "videos", match: { pathRegex: "^/video" } },
        { id: "maps", match: { pathRegex: "^/maps" } }
      ],
      build: {
        web: "https://yandex.com/search/?text={q}",
        images: "https://yandex.com/images/search?text={q}",
        videos: "https://yandex.com/video/search?text={q}",
        maps: "https://yandex.com/maps/?text={q}"
      }
    },
    {
      id: "ecosia",
      name: "Ecosia",
      color: "#36A85B",
      hostRegex: "^(www\\.)?ecosia\\.org$",
      queryParam: "q",
      verticals: [
        { id: "images", match: { pathRegex: "^/images" } },
        { id: "videos", match: { pathRegex: "^/videos" } },
        { id: "news", match: { pathRegex: "^/news" } }
      ],
      build: {
        web: "https://www.ecosia.org/search?q={q}",
        images: "https://www.ecosia.org/images?q={q}",
        videos: "https://www.ecosia.org/videos?q={q}",
        news: "https://www.ecosia.org/news?q={q}"
      }
    },
    {
      id: "brave",
      name: "Brave",
      color: "#FB542B",
      hostRegex: "^search\\.brave\\.com$",
      queryParam: "q",
      verticals: [
        { id: "images", match: { pathRegex: "^/images" } },
        { id: "videos", match: { pathRegex: "^/videos" } },
        { id: "news", match: { pathRegex: "^/news" } }
      ],
      build: {
        web: "https://search.brave.com/search?q={q}",
        images: "https://search.brave.com/images?q={q}",
        videos: "https://search.brave.com/videos?q={q}",
        news: "https://search.brave.com/news?q={q}"
      }
    },
    {
      id: "qwant",
      name: "Qwant",
      color: "#5C7CFF",
      hostRegex: "^(www\\.)?qwant\\.com$",
      queryParam: "q",
      verticals: [
        { id: "images", match: { param: "t", equals: "images" } },
        { id: "videos", match: { param: "t", equals: "videos" } },
        { id: "news", match: { param: "t", equals: "news" } }
      ],
      build: {
        web: "https://www.qwant.com/?q={q}",
        images: "https://www.qwant.com/?q={q}&t=images",
        videos: "https://www.qwant.com/?q={q}&t=videos",
        news: "https://www.qwant.com/?q={q}&t=news"
      }
    },
    {
      id: "startpage",
      name: "Startpage",
      color: "#6573FF",
      hostRegex: "^(www\\.)?startpage\\.com$",
      queryParam: "query",
      verticals: [],
      build: {
        web: "https://www.startpage.com/sp/search?query={q}"
      }
    }
  ];
})();
