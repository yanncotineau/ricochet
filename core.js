/*
 * Ricochet - pure detection / building logic.
 *
 * No DOM and no chrome.* APIs, just functions over URLs and engine
 * definitions, so the same code runs in the content script and the popup and
 * stays easy to test.
 *
 * Exposes globalThis.RicochetCore.
 */
(function () {
  if (globalThis.RicochetCore) return;

  var QUERY_PARAM_FALLBACKS = [
    "q",
    "query",
    "text",
    "p",
    "wd",
    "search",
    "search_query",
    "kw"
  ];

  function safeUrl(href) {
    try {
      var u = new URL(href);
      if (u.protocol !== "http:" && u.protocol !== "https:") return null;
      return u;
    } catch (e) {
      return null;
    }
  }

  function matchTest(test, url) {
    if (!test) return false;
    if (typeof test.param === "string") {
      var val = url.searchParams.get(test.param);
      if (typeof test.equals === "string") return val === test.equals;
      return val !== null;
    }
    if (test.pathRegex) {
      try {
        return new RegExp(test.pathRegex).test(url.pathname);
      } catch (e) {
        return false;
      }
    }
    if (test.hostRegex) {
      try {
        return new RegExp(test.hostRegex).test(url.hostname);
      } catch (e) {
        return false;
      }
    }
    return false;
  }

  // Which engine (if any) does this URL belong to?
  function detectEngine(href, engines) {
    var url = safeUrl(href);
    if (!url) return null;
    for (var i = 0; i < engines.length; i++) {
      var e = engines[i];
      var re;
      try {
        re = new RegExp(e.hostRegex);
      } catch (err) {
        continue;
      }
      if (re.test(url.hostname)) return e;
    }
    return null;
  }

  // Which vertical (tab) is the user looking at on this engine?
  function detectVertical(href, engine) {
    var url = safeUrl(href);
    if (!url) return "web";
    var verticals = engine.verticals || [];
    for (var i = 0; i < verticals.length; i++) {
      if (matchTest(verticals[i].match, url)) return verticals[i].id;
    }
    return "web";
  }

  // Pull the typed query out of the current URL.
  function extractQuery(href, engine) {
    var url = safeUrl(href);
    if (!url) return "";
    var q = "";
    if (engine && engine.queryParam) {
      q = url.searchParams.get(engine.queryParam) || "";
    }
    if (!q) {
      for (var i = 0; i < QUERY_PARAM_FALLBACKS.length; i++) {
        var v = url.searchParams.get(QUERY_PARAM_FALLBACKS[i]);
        if (v) {
          q = v;
          break;
        }
      }
    }
    return q.trim();
  }

  // Build the destination URL on a target engine, preserving the vertical when
  // possible and falling back to web otherwise.
  function buildTargetUrl(engine, vertical, query) {
    var build = engine.build || {};
    var effective = build[vertical] ? vertical : "web";
    var tmpl = build[effective];
    if (!tmpl) return null;
    var encoded = encodeURIComponent(query);
    return {
      url: tmpl.split("{q}").join(encoded),
      vertical: effective,
      usedFallback: effective !== vertical
    };
  }

  // Engines ordered according to the user's preferred order, with any not yet
  // listed appended at the end.
  function orderEngines(config) {
    var all = (globalThis.RICOCHET_DEFAULTS || []).slice();
    var order = (config && config.order) || [];
    var pos = {};
    order.forEach(function (id, i) {
      pos[id] = i;
    });
    all.sort(function (a, b) {
      var pa = pos[a.id] === undefined ? 1000 : pos[a.id];
      var pb = pos[b.id] === undefined ? 1000 : pos[b.id];
      return pa - pb;
    });
    return all;
  }

  // Targets offered on a page: every enabled engine except the current one,
  // in the user's chosen order.
  function resolveTargets(sourceEngine, config) {
    config = config || {};
    var disabled = {};
    (config.disabledEngines || []).forEach(function (id) {
      disabled[id] = true;
    });
    return orderEngines(config).filter(function (e) {
      return e.id !== sourceEngine.id && !disabled[e.id];
    });
  }

  globalThis.RicochetCore = {
    safeUrl: safeUrl,
    detectEngine: detectEngine,
    detectVertical: detectVertical,
    extractQuery: extractQuery,
    buildTargetUrl: buildTargetUrl,
    orderEngines: orderEngines,
    resolveTargets: resolveTargets
  };
})();
