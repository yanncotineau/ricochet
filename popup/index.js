/* Ricochet - popup logic. */
(function () {
  var DEFAULTS = globalThis.RICOCHET_DEFAULT_CONFIG;
  var FAVS = globalThis.RICOCHET_FAVICONS || {};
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

  var enabledEl = document.getElementById("enabled");
  var newtabEl = document.getElementById("newtab");
  var nearbyEl = document.getElementById("nearby");
  var cornerEl = document.getElementById("corner");
  var shortcutEl = document.getElementById("shortcut");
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

  function renderControls() {
    enabledEl.checked = !!config.enabled;
    newtabEl.checked = !!config.openInNewTab;
    nearbyEl.checked = !!config.revealNearby;
    cornerEl.querySelectorAll(".corner").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.pos === config.position);
    });
    shortcutEl.value =
      SHORTCUTS.indexOf(config.shortcut) !== -1 ? config.shortcut : "Off";
  }

  function renderShortcutOptions() {
    SHORTCUTS.forEach(function (s) {
      var opt = document.createElement("option");
      opt.value = s;
      opt.textContent = s === "Off" ? "Off" : s.replace(/\+/g, " + ");
      shortcutEl.appendChild(opt);
    });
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
    var row = enginesEl.querySelector('.eng[data-id="' + id + '"]');
    if (row) row.classList.toggle("off", !on);
  }

  function saveOrderFromDom() {
    var ids = [];
    enginesEl.querySelectorAll(".eng").forEach(function (r) {
      ids.push(r.dataset.id);
    });
    save({ order: ids });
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
  enabledEl.addEventListener("change", function () {
    save({ enabled: enabledEl.checked });
  });
  newtabEl.addEventListener("change", function () {
    save({ openInNewTab: newtabEl.checked });
  });
  nearbyEl.addEventListener("change", function () {
    save({ revealNearby: nearbyEl.checked });
  });
  cornerEl.addEventListener("click", function (e) {
    var btn = e.target.closest(".corner");
    if (!btn) return;
    save({ position: btn.dataset.pos });
    renderControls();
  });
  shortcutEl.addEventListener("change", function () {
    save({ shortcut: shortcutEl.value });
  });

  renderShortcutOptions();
  chrome.storage.sync.get(DEFAULTS, function (res) {
    config = Object.assign({}, DEFAULTS, res || {});
    renderControls();
    renderEngines();
  });
})();
