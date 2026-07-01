/*
 * Ricochet - content script.
 *
 * Renders the floating "switch this search elsewhere" widget inside a Shadow
 * DOM (styles applied via adoptedStyleSheets so a strict page CSP can't block
 * them). Favicons and the lake artwork are inlined as data URIs, so everything
 * renders even on pages with a locked-down CSP. Navigation uses real <a>
 * elements so middle/Ctrl-click open a new tab natively.
 */
(function () {
  if (window.__ricochetInjected) return;
  window.__ricochetInjected = true;

  var HOST_ID = "ricochet-host";
  var Z = "2147483647";
  var FAVS = globalThis.RICOCHET_FAVICONS || {};
  var LAKE = globalThis.RICOCHET_LAKE || "";

  var config = null;
  var engines = [];
  var hostEl = null;
  var rootEl = null;
  var lastHref = location.href;
  var lastSignature = "";
  var outsideHandler = null;
  var dismissed = false;

  // Monochrome version of the app mark (tints with currentColor).
  var MARK_SVG =
    '<svg viewBox="0 0 128 128" width="22" height="22" aria-hidden="true">' +
    '<g fill="none" stroke="currentColor" stroke-width="12" ' +
    'stroke-linecap="round" stroke-linejoin="round">' +
    '<line x1="36" y1="34" x2="62" y2="82"/>' +
    '<polyline points="62,82 92,48"/>' +
    '<polyline points="76,48 93,47 92,64"/></g>' +
    '<rect x="22" y="90" width="84" height="12" rx="6" fill="currentColor"/></svg>';

  var CSS = [
    ":host{position:fixed!important;z-index:" + Z + "!important;top:auto;left:auto;",
    "right:auto;bottom:auto;margin:0;padding:0;width:auto;height:auto;color-scheme:light;}",
    ':host([data-corner="top-left"]){top:14px;left:14px;}',
    ':host([data-corner="top-right"]){top:14px;right:14px;}',
    ':host([data-corner="bottom-left"]){bottom:14px;left:14px;}',
    ':host([data-corner="bottom-right"]){bottom:14px;right:14px;}',
    ".rc{position:relative;display:inline-flex;line-height:1;",
    "font-family:'Avenir Next','Segoe UI',system-ui,-apple-system,sans-serif;}",
    ".rc.rc-proximity{opacity:0;pointer-events:none;transition:opacity .2s ease;}",
    ".rc.rc-proximity.rc-near{opacity:1;pointer-events:auto;}",
    ".rc.rc-dismissed{opacity:0;pointer-events:none;transition:opacity .2s ease;}",
    /* shared tile */
    ".rc-knob{width:36px;height:36px;border-radius:11px;display:inline-flex;",
    "align-items:center;justify-content:center;position:relative;border:none;",
    "padding:0;cursor:pointer;text-decoration:none;",
    "box-shadow:0 6px 18px rgba(20,16,40,.34);",
    "transition:transform .12s ease,box-shadow .15s ease;}",
    ".rc-knob:hover{transform:translateY(-1px) scale(1.03);",
    "box-shadow:0 9px 22px rgba(20,16,40,.42);}",
    ".rc-knob:focus-visible{outline:none;box-shadow:0 0 0 2px #fff,0 0 0 4px #7B6CF6;}",
    ".rc-brand{background:linear-gradient(135deg,#7B6CF6,#A93CEC);color:#fff;}",
    ".rc-brand .rc-mark{display:flex;}",
    ".rc-solo{background:#fff;border:1px solid rgba(20,16,40,.12);}",
    ".rc-count{position:absolute;bottom:-5px;right:-5px;min-width:16px;height:16px;",
    "padding:0 4px;border-radius:9px;background:#fff;color:#6a3cc0;font-size:10px;",
    "font-weight:800;display:flex;align-items:center;justify-content:center;",
    "box-shadow:0 2px 6px rgba(20,16,40,.3);}",
    /* dismiss button, revealed on hover */
    ".rc-close{position:absolute;top:-7px;right:-7px;width:17px;height:17px;",
    "border-radius:50%;border:none;padding:0;cursor:pointer;background:#fff;",
    "color:#4a3a6e;z-index:3;align-items:center;justify-content:center;",
    "opacity:0;transform:scale(.6);pointer-events:none;",
    "transition:opacity .13s ease,transform .13s ease;",
    "box-shadow:0 2px 7px rgba(20,16,40,.4);}",
    ".rc:hover .rc-close,.rc:focus-within .rc-close{opacity:1;transform:scale(1);",
    "pointer-events:auto;}",
    ".rc-close:hover{color:#111;background:#f0eefb;}",
    ".rc-fav{display:inline-flex;align-items:center;justify-content:center;}",
    ".rc-fav-img{display:block;border-radius:5px;}",
    ".rc-badge{display:inline-flex;align-items:center;justify-content:center;",
    "border-radius:6px;color:#fff;font-weight:700;}",
    /* flyout */
    ".rc-panel{position:absolute;min-width:214px;z-index:1;opacity:0;",
    "visibility:hidden;transform:translateY(-4px);",
    "transition:opacity .15s ease,transform .15s ease,visibility .15s;}",
    ':host([data-corner^="top"]) .rc-panel{top:100%;padding-top:9px;}',
    ':host([data-corner^="bottom"]) .rc-panel{bottom:100%;padding-bottom:9px;}',
    ':host([data-corner$="left"]) .rc-panel{left:0;}',
    ':host([data-corner$="right"]) .rc-panel{right:0;}',
    ".rc:hover .rc-panel,.rc:focus-within .rc-panel,.rc.rc-open .rc-panel{",
    "opacity:1;visibility:visible;transform:translateY(0);}",
    ".rc-card{border-radius:14px;overflow:hidden;padding:7px;",
    "box-shadow:0 16px 40px rgba(20,16,40,.5);border:1px solid rgba(255,255,255,.12);",
    "background-image:linear-gradient(180deg,rgba(22,17,46,.5),rgba(22,17,46,.86)),",
    'url("' + LAKE + '");background-size:cover;background-position:center;}',
    ".rc-row{display:flex;align-items:center;gap:10px;padding:7px 9px;",
    "border-radius:9px;text-decoration:none;color:#fff;font-size:13px;",
    "font-weight:500;transition:background .12s ease;}",
    ".rc-row:hover,.rc-row:focus-visible{background:rgba(255,255,255,.17);outline:none;}",
    ".rc-row .rc-fav{background:#fff;border-radius:6px;padding:3px;}",
    ".rc-row .rc-name{flex:1 1 auto;white-space:nowrap;}",
    ".rc-row .rc-vert{font-size:10px;color:rgba(255,255,255,.62);",
    "border:1px solid rgba(255,255,255,.25);border-radius:5px;padding:1px 5px;}"
  ].join("");

  function badge(engine, size) {
    var b = document.createElement("span");
    b.className = "rc-badge";
    b.textContent = (engine.name || "?").trim().charAt(0).toUpperCase() || "?";
    b.style.backgroundColor = engine.color || "#64748b";
    b.style.width = size + "px";
    b.style.height = size + "px";
    b.style.fontSize = Math.round(size * 0.55) + "px";
    return b;
  }

  function favicon(engine, size) {
    var wrap = document.createElement("span");
    wrap.className = "rc-fav";
    var src = FAVS[engine.id] || engine.faviconUrl;
    if (src) {
      var img = document.createElement("img");
      img.className = "rc-fav-img";
      img.alt = "";
      img.width = size;
      img.height = size;
      img.src = src;
      img.addEventListener("error", function () {
        wrap.textContent = "";
        wrap.appendChild(badge(engine, size));
      });
      wrap.appendChild(img);
    } else {
      wrap.appendChild(badge(engine, size));
    }
    return wrap;
  }

  function verticalLabel(id) {
    return (
      (globalThis.RICOCHET_VERTICAL_LABELS &&
        globalThis.RICOCHET_VERTICAL_LABELS[id]) ||
      id
    );
  }

  function applyHref(anchor, target, current) {
    var built = RicochetCore.buildTargetUrl(
      target,
      current.vertical,
      current.query
    );
    if (!built) return null;
    anchor.href = built.url;
    if (config.openInNewTab) {
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
    }
    return built;
  }

  function buildSolo(target, current) {
    var a = document.createElement("a");
    a.className = "rc-knob rc-solo";
    var built = applyHref(a, target, current);
    a.appendChild(favicon(target, 22));
    var label = 'Search "' + current.query + '" on ' + target.name;
    label += built && built.usedFallback
      ? " (web, no " + verticalLabel(current.vertical) + " tab)"
      : " (" + verticalLabel(current.vertical) + ")";
    a.title = label;
    a.setAttribute("aria-label", label);
    return a;
  }

  function buildCluster(current) {
    var wrap = document.createElement("div");

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "rc-knob rc-brand";
    trigger.setAttribute("aria-haspopup", "menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", "Switch this search to another engine");
    var mark = document.createElement("span");
    mark.className = "rc-mark";
    mark.innerHTML = MARK_SVG;
    trigger.appendChild(mark);
    var count = document.createElement("span");
    count.className = "rc-count";
    count.textContent = String(current.targets.length);
    trigger.appendChild(count);
    wrap.appendChild(trigger);

    var panel = document.createElement("div");
    panel.className = "rc-panel";
    var card = document.createElement("div");
    card.className = "rc-card";
    card.setAttribute("role", "menu");

    current.targets.forEach(function (target) {
      var a = document.createElement("a");
      a.className = "rc-row";
      a.setAttribute("role", "menuitem");
      var built = applyHref(a, target, current);
      a.appendChild(favicon(target, 18));
      var name = document.createElement("span");
      name.className = "rc-name";
      name.textContent = target.name;
      a.appendChild(name);
      if (built && built.usedFallback) {
        var vert = document.createElement("span");
        vert.className = "rc-vert";
        vert.textContent = "web";
        vert.title = "No " + verticalLabel(current.vertical) + " tab, using web";
        a.appendChild(vert);
      }
      card.appendChild(a);
    });

    panel.appendChild(card);
    wrap.appendChild(panel);

    trigger.addEventListener("click", function (e) {
      e.preventDefault();
      var open = rootEl.classList.toggle("rc-open");
      trigger.setAttribute("aria-expanded", open ? "true" : "false");
    });

    return wrap;
  }

  function buildCloseButton() {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "rc-close";
    b.title = "Hide until you come back";
    b.setAttribute("aria-label", "Hide Ricochet until you return");
    b.innerHTML =
      '<svg viewBox="0 0 24 24" width="10" height="10" aria-hidden="true">' +
      '<path fill="none" stroke="currentColor" stroke-width="3.2" ' +
      'stroke-linecap="round" d="M5 5l14 14M19 5L5 19"/></svg>';
    b.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      dismiss();
    });
    return b;
  }

  function dismiss() {
    dismissed = true;
    if (!rootEl) return;
    rootEl.classList.remove("rc-open");
    if (visibilityMode() === "nearby") {
      rootEl.classList.remove("rc-near");
    } else {
      rootEl.classList.add("rc-dismissed");
    }
  }

  function ensureHost() {
    if (hostEl && document.documentElement.contains(hostEl)) return;
    hostEl = document.createElement("div");
    hostEl.id = HOST_ID;
    var shadow = hostEl.attachShadow({ mode: "open" });

    var adopted = false;
    if ("adoptedStyleSheets" in Document.prototype) {
      try {
        var sheet = new CSSStyleSheet();
        sheet.replaceSync(CSS);
        shadow.adoptedStyleSheets = [sheet];
        adopted = true;
      } catch (e) {
        adopted = false;
      }
    }
    if (!adopted) {
      var styleEl = document.createElement("style");
      styleEl.textContent = CSS;
      shadow.appendChild(styleEl);
    }

    rootEl = document.createElement("div");
    rootEl.className = "rc";
    shadow.appendChild(rootEl);
    (document.documentElement || document.body).appendChild(hostEl);
  }

  function removeHost() {
    if (hostEl && hostEl.parentNode) hostEl.parentNode.removeChild(hostEl);
    hostEl = null;
    rootEl = null;
    detachOutside();
  }

  function attachOutside() {
    if (outsideHandler) return;
    outsideHandler = function (e) {
      if (!hostEl) return;
      if (e.composedPath && e.composedPath().indexOf(hostEl) !== -1) return;
      if (rootEl) rootEl.classList.remove("rc-open");
    };
    document.addEventListener("pointerdown", outsideHandler, true);
  }

  function detachOutside() {
    if (!outsideHandler) return;
    document.removeEventListener("pointerdown", outsideHandler, true);
    outsideHandler = null;
  }

  function computeCurrent() {
    var engine = RicochetCore.detectEngine(location.href, engines);
    if (!engine) return null;
    var query = RicochetCore.extractQuery(location.href, engine);
    if (!query) return null;
    var vertical = RicochetCore.detectVertical(location.href, engine);
    var targets = RicochetCore.resolveTargets(engine, config);
    return { engine: engine, query: query, vertical: vertical, targets: targets };
  }

  function visibilityMode() {
    var m = config && config.visibility;
    if (m === "hidden" || m === "always" || m === "nearby") return m;
    return "nearby";
  }

  function signatureOf(current) {
    if (!current) return "none";
    return [
      config.position,
      config.openInNewTab ? "1" : "0",
      visibilityMode(),
      config.closeable ? "c1" : "c0",
      current.engine.id,
      current.vertical,
      current.query,
      current.targets
        .map(function (t) {
          return t.id;
        })
        .join(",")
    ].join("|");
  }

  function render() {
    if (!config || !config.enabled || visibilityMode() === "hidden") {
      removeHost();
      lastSignature = "";
      return;
    }
    var current = computeCurrent();
    if (!current || !current.targets.length) {
      removeHost();
      lastSignature = "";
      return;
    }

    var sig = signatureOf(current);
    if (sig === lastSignature && hostEl) return;
    lastSignature = sig;

    ensureHost();
    hostEl.dataset.corner = config.position || "top-left";
    rootEl.classList.remove("rc-open");
    rootEl.textContent = "";

    var prox = proximityActive();
    rootEl.classList.toggle("rc-proximity", prox);
    if (!prox) rootEl.classList.remove("rc-near");
    rootEl.classList.toggle("rc-dismissed", !prox && dismissed);

    if (current.targets.length === 1) {
      rootEl.appendChild(buildSolo(current.targets[0], current));
      detachOutside();
    } else {
      rootEl.appendChild(buildCluster(current));
      attachOutside();
    }
    if (config.closeable) rootEl.appendChild(buildCloseButton());
  }

  function goPrimary() {
    if (!config || !config.enabled) return;
    var current = computeCurrent();
    if (!current || !current.targets.length) return;
    var built = RicochetCore.buildTargetUrl(
      current.targets[0],
      current.vertical,
      current.query
    );
    if (!built) return;
    if (config.openInNewTab) window.open(built.url, "_blank", "noopener");
    else window.location.assign(built.url);
  }

  function parseShortcut(s) {
    if (!s || s === "Off") return null;
    var parts = s.split("+");
    var key = parts[parts.length - 1];
    return {
      alt: parts.indexOf("Alt") !== -1,
      shift: parts.indexOf("Shift") !== -1,
      ctrl: parts.indexOf("Ctrl") !== -1,
      meta: parts.indexOf("Meta") !== -1,
      code: "Key" + key.toUpperCase()
    };
  }

  function onKeydown(e) {
    var sc = parseShortcut(config && config.shortcut);
    if (!sc) return;
    if (
      e.altKey !== sc.alt ||
      e.shiftKey !== sc.shift ||
      e.ctrlKey !== sc.ctrl ||
      e.metaKey !== sc.meta ||
      e.code !== sc.code
    ) {
      return;
    }
    e.preventDefault();
    goPrimary();
  }

  function onMaybeNavigated() {
    if (location.href === lastHref) return;
    lastHref = location.href;
    lastSignature = "";
    render();
  }

  // Proximity reveal: keep the widget hidden until the cursor is near its
  // corner. Disabled on touch / hover-less devices so it can't get stuck.
  function proximityActive() {
    if (visibilityMode() !== "nearby") return false;
    try {
      return !window.matchMedia("(hover: none)").matches;
    } catch (e) {
      return true;
    }
  }

  var pendingMove = false;
  var mouseX = 0;
  var mouseY = 0;
  function onMouseMove(e) {
    mouseX = e.clientX;
    mouseY = e.clientY;
    if (pendingMove) return;
    pendingMove = true;
    requestAnimationFrame(updateProximity);
  }
  function updateProximity() {
    pendingMove = false;
    if (!rootEl || !rootEl.classList.contains("rc-proximity")) return;
    var knob = rootEl.querySelector(".rc-knob");
    if (!knob) return;
    var r = knob.getBoundingClientRect();
    var dx = Math.max(r.left - mouseX, 0, mouseX - r.right);
    var dy = Math.max(r.top - mouseY, 0, mouseY - r.bottom);
    var dist = Math.sqrt(dx * dx + dy * dy);
    var near =
      dist <= 130 ||
      rootEl.matches(":hover") ||
      rootEl.classList.contains("rc-open");
    if (near) {
      if (!dismissed) rootEl.classList.add("rc-near");
    } else {
      dismissed = false;
      rootEl.classList.remove("rc-near");
      rootEl.classList.remove("rc-open");
    }
  }

  // ---- wiring -------------------------------------------------------------
  chrome.storage.sync.get(globalThis.RICOCHET_DEFAULT_CONFIG, function (res) {
    config = res || globalThis.RICOCHET_DEFAULT_CONFIG;
    engines = RicochetCore.orderEngines(config);
    render();
  });

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== "sync" || !config) return;
      var touched = false;
      Object.keys(changes).forEach(function (key) {
        if (key in globalThis.RICOCHET_DEFAULT_CONFIG) {
          config[key] = changes[key].newValue;
          touched = true;
        }
      });
      if (!touched) return;
      engines = RicochetCore.orderEngines(config);
      lastSignature = "";
      render();
    });
  }

  document.addEventListener("keydown", onKeydown, true);
  document.addEventListener("mousemove", onMouseMove, { passive: true });
  window.addEventListener("popstate", onMaybeNavigated);
  window.addEventListener("hashchange", onMaybeNavigated);
  // SPA fallback: engines swap tabs (web -> images) via the history API from the
  // page world, which we can't hook directly, so poll.
  setInterval(onMaybeNavigated, 700);
})();
