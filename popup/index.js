/* Ricochet - popup logic. */
(function () {
  var DEFAULTS = globalThis.RICOCHET_DEFAULT_CONFIG;
  var FAVS = globalThis.RICOCHET_FAVICONS || {};
  var POSITIONS = ["top-left", "top-right", "bottom-left", "bottom-right"];
  var config = Object.assign({}, DEFAULTS);

  var SHORTCUTS = [
    "Off",
    "Alt+Shift+S",
    "Alt+Shift+D",
    "Alt+Shift+F",
    "Alt+Shift+G",
    "Alt+Shift+R",
    "Alt+Shift+E",
    "Alt+Shift+W",
    "Alt+Shift+Q"
  ];

  var powerEl = document.getElementById("power");
  var powerTitleEl = document.getElementById("powerTitle");
  var newtabEl = document.getElementById("newtab");
  var visibilityEl = document.getElementById("visibility");
  var closeableEl = document.getElementById("closeable");
  var rowPositionEl = document.getElementById("rowPosition");
  var rowNewtabEl = document.getElementById("rowNewtab");
  var rowCloseableEl = document.getElementById("rowCloseable");
  var rowVisibilityEl = document.getElementById("rowVisibility");
  var rowShortcutEl = document.getElementById("rowShortcut");
  var cornerEl = document.getElementById("corner");
  var shortcutEl = document.getElementById("shortcut");
  var enginesSummaryEl = document.getElementById("enginesSummary");
  var enginesCountTagEl = document.getElementById("enginesCountTag");
  var drawerCountTagEl = document.getElementById("drawerCountTag");
  var openEnginesBtn = document.getElementById("openEngines");
  var viewStackEl = document.getElementById("viewStack");
  var drawerEl = document.getElementById("drawer");
  var drawerBackBtn = document.getElementById("drawerBack");
  var enginesEl = document.getElementById("engines");
  var dragEl = null;

  function save(partial) {
    Object.assign(config, partial);
    chrome.storage.sync.set(partial);
  }

  function badge(engine) {
    var b = document.createElement("span");
    b.className = "badge";
    b.textContent = (engine.name || "?").trim().charAt(0).toUpperCase();
    b.style.backgroundColor = engine.color || "#64748b";
    return b;
  }

  function favicon(engine) {
    var wrap = document.createElement("span");
    wrap.className = "fav";
    var src = FAVS[engine.id];
    if (src) {
      var img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.src = src;
      img.addEventListener("error", function () {
        wrap.textContent = "";
        wrap.appendChild(badge(engine));
      });
      wrap.appendChild(img);
    } else {
      wrap.appendChild(badge(engine));
    }
    return wrap;
  }

  function isOff(id) {
    return (config.disabledEngines || []).indexOf(id) !== -1;
  }

  // --- power + basic toggles ---

  function renderControls() {
    powerEl.classList.toggle("on", !!config.enabled);
    powerEl.setAttribute("aria-pressed", config.enabled ? "true" : "false");
    powerTitleEl.textContent = "Ricochet is " + (config.enabled ? "on" : "off");
    newtabEl.checked = !!config.openInNewTab;
    visibilityEl.value =
      ["hidden", "nearby", "always"].indexOf(config.visibility) !== -1
        ? config.visibility
        : "nearby";
    closeableEl.checked = !!config.closeable;
    renderSegmented();
    updateFabLock();
    shortcutEl.value =
      SHORTCUTS.indexOf(config.shortcut) !== -1 ? config.shortcut : "Off";
    renderEnginesSummary();
  }

  function renderSegmented() {
    cornerEl.querySelectorAll(".segment").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.pos === config.position);
    });
    var thumb = cornerEl.querySelector(".segmented-thumb");
    var active =
      cornerEl.querySelector('.segment[data-pos="' + config.position + '"]') ||
      cornerEl.querySelector(".segment");
    if (thumb && active) {
      thumb.style.width = active.offsetWidth + "px";
      thumb.style.transform = "translateX(" + active.offsetLeft + "px)";
    }
  }

  function updateFabLock() {
    var off = !config.enabled;
    var fabHidden = config.visibility === "hidden";
    var subLocked = off || fabHidden;

    // Whole panel is locked while the extension is off.
    openEnginesBtn.classList.toggle("locked", off);
    openEnginesBtn.disabled = off;
    rowShortcutEl.classList.toggle("locked", off);
    shortcutEl.disabled = off;
    rowVisibilityEl.classList.toggle("locked", off);
    visibilityEl.disabled = off;

    // These three are also locked when the button is hidden entirely.
    [rowPositionEl, rowNewtabEl, rowCloseableEl].forEach(function (row) {
      if (row) row.classList.toggle("locked", subLocked);
    });
    newtabEl.disabled = subLocked;
    closeableEl.disabled = subLocked;
    cornerEl.querySelectorAll(".segment").forEach(function (btn) {
      btn.disabled = subLocked;
    });
  }

  function renderShortcutOptions() {
    SHORTCUTS.forEach(function (s) {
      var opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s === "Off" ? "Off" : s.replace(/\+/g, " + ");
      shortcutEl.appendChild(opt);
    });
  }

  function renderEnginesSummary() {
    var enabled = RicochetCore.orderEngines(config).filter(function (e) {
      return (config.disabledEngines || []).indexOf(e.id) === -1;
    });
    var names = enabled
      .slice(0, 3)
      .map(function (e) {
        return e.name;
      })
      .join(", ");
    var extra = enabled.length > 3 ? ", ..." : "";
    enginesSummaryEl.textContent = enabled.length ? names + extra : "None enabled";
    var count = enabled.length ? String(enabled.length) : "";
    enginesCountTagEl.textContent = count;
    drawerCountTagEl.textContent = count;
  }

  // --- drawer + engine list (changes apply instantly) ---

  function openDrawer() {
    renderEngines();
    viewStackEl.classList.add("drawer-open");
    drawerEl.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    viewStackEl.classList.remove("drawer-open");
    drawerEl.setAttribute("aria-hidden", "true");
  }

  function renderEngines() {
    enginesEl.textContent = "";
    RicochetCore.orderEngines(config).forEach(function (engine) {
      var off = isOff(engine.id);
      var row = document.createElement("div");
      row.className = "eng" + (off ? " off" : "");
      row.draggable = true;
      row.dataset.id = engine.id;

      var grip = document.createElement("span");
      grip.className = "grip";
      grip.textContent = "\u22ee\u22ee";
      row.appendChild(grip);

      row.appendChild(favicon(engine));

      var name = document.createElement("span");
      name.className = "ename";
      name.textContent = engine.name;
      row.appendChild(name);

      var label = document.createElement("label");
      label.className = "toggle sm";
      var input = document.createElement("input");
      input.type = "checkbox";
      input.checked = !off;
      input.addEventListener("change", function () {
        toggleEngine(engine.id, input.checked);
      });
      var slider = document.createElement("span");
      slider.className = "slider";
      label.appendChild(input);
      label.appendChild(slider);
      // Don't let toggling start a drag.
      label.addEventListener("pointerdown", function (e) {
        e.stopPropagation();
      });
      label.draggable = false;
      row.appendChild(label);

      enginesEl.appendChild(row);
    });
  }

  function toggleEngine(id, on) {
    var set = {};
    (config.disabledEngines || []).forEach(function (x) {
      set[x] = true;
    });
    if (on) delete set[id];
    else set[id] = true;
    save({ disabledEngines: Object.keys(set) });
    renderEnginesSummary();
    var row = enginesEl.querySelector('.eng[data-id="' + id + '"]');
    if (row) row.classList.toggle("off", !on);
  }

  function saveOrderFromDom() {
    var ids = [];
    enginesEl.querySelectorAll(".eng").forEach(function (r) {
      ids.push(r.dataset.id);
    });
    save({ order: ids });
    renderEnginesSummary();
  }

  function afterElement(y) {
    var rows = Array.prototype.slice.call(
      enginesEl.querySelectorAll(".eng:not(.dragging)")
    );
    var closest = null;
    var closestOffset = -Infinity;
    rows.forEach(function (row) {
      var box = row.getBoundingClientRect();
      var offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closestOffset) {
        closestOffset = offset;
        closest = row;
      }
    });
    return closest;
  }

  enginesEl.addEventListener("dragstart", function (e) {
    var row = e.target.closest(".eng");
    if (!row) return;
    dragEl = row;
    row.classList.add("dragging");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      // Firefox requires data to be set for a drag to start.
      e.dataTransfer.setData("text/plain", row.dataset.id);
    }
  });

  enginesEl.addEventListener("dragover", function (e) {
    if (!dragEl) return;
    e.preventDefault();
    var after = afterElement(e.clientY);
    if (after == null) enginesEl.appendChild(dragEl);
    else enginesEl.insertBefore(dragEl, after);
  });

  enginesEl.addEventListener("dragend", function () {
    if (!dragEl) return;
    dragEl.classList.remove("dragging");
    dragEl = null;
    saveOrderFromDom();
  });

  // --- wiring ---
  powerEl.addEventListener("click", function () {
    save({ enabled: !config.enabled });
    renderControls();
  });
  newtabEl.addEventListener("change", function () {
    save({ openInNewTab: newtabEl.checked });
  });
  visibilityEl.addEventListener("change", function () {
    save({ visibility: visibilityEl.value });
    updateFabLock();
  });
  closeableEl.addEventListener("change", function () {
    save({ closeable: closeableEl.checked });
  });
  cornerEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".segment");
    if (!btn) return;
    save({ position: btn.dataset.pos });
    renderSegmented();
  });
  shortcutEl.addEventListener("change", function () {
    save({ shortcut: shortcutEl.value });
  });
  openEnginesBtn.addEventListener("click", function (e) {
    if (e.target.closest(".info")) return;
    openDrawer();
  });
  drawerBackBtn.addEventListener("click", closeDrawer);

  window.addEventListener("resize", renderSegmented);

  renderShortcutOptions();
  chrome.storage.sync.get(DEFAULTS, function (res) {
    config = Object.assign({}, DEFAULTS, res || {});
    renderControls();
  });
})();
