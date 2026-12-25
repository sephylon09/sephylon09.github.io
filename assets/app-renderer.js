/* app-renderer.js — renders app cards, app selectors, and footer app links
   from the shared metadata in apps-data.js, and drives the privacy/support
   app switcher (hash navigation, keyboard support, accordion deep links).

   Without JavaScript the pages stay usable: the home page shows a <noscript>
   app list, and the privacy/support pages show every panel stacked. */
(function () {
  "use strict";

  var APPS = window.MFD_APPS || [];
  if (!APPS.length) return;

  /* ── Small DOM helpers ─────────────────────────────── */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function icon(app, size, lazy) {
    var img = document.createElement("img");
    img.src = app.optimizedLogo;
    img.alt = "";
    img.width = size;
    img.height = size;
    img.decoding = "async";
    if (lazy) img.loading = "lazy";
    return img;
  }

  function findApp(id) {
    for (var i = 0; i < APPS.length; i++) {
      if (APPS[i].id === id) return APPS[i];
    }
    return null;
  }

  /* ── Home page: app directory ──────────────────────── */

  function renderGrids() {
    const grid = document.querySelector("[data-app-grid]");
    if (!grid) return false;

    const filters = document.querySelector(".filters");
    const template = document.getElementById("tile");
    const dialog = document.getElementById("details");
    const buttons = Array.from(filters.querySelectorAll("button"));
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function details(app, action) {
      dialog.querySelector(".detail-icon").replaceChildren(icon(app, 84));
      dialog.querySelector("#detail-title").textContent = app.name;
      dialog.querySelector("#detail-copy").textContent = app.description;
      dialog.querySelector(".app-help").href = "support.html#" + app.supportHash;
      dialog.querySelector(".app-privacy").href = "privacy-policy.html#" + app.privacyHash;
      dialog.querySelector(".detail-action").replaceChildren(action.cloneNode(true));
      dialog.showModal();
    }

    dialog.addEventListener("click", function (event) {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });

    for (const app of APPS) {
      const tile = template.content.firstElementChild.cloneNode(true);
      tile.id = "app-" + app.id;
      tile.dataset.kind = app.kind;
      tile.style.setProperty("--tint", app.tint || "var(--accent)");
      tile.querySelector(".stage").append(icon(app, 104, false));
      tile.querySelector("h3").textContent = app.name;
      tile.querySelector("p").textContent = app.tagline || app.category;

      let action = tile.querySelector(".get");
      if (app.status === "published" && app.playUrl) {
        action.href = app.playUrl;
        action.setAttribute("aria-label", app.name + " on Google Play (opens in a new tab)");
      } else {
        const status = el("span", "in-progress", "In development");
        action.replaceWith(status);
        action = status;
        tile.classList.add("upcoming");
      }
      const info = tile.querySelector(".more");
      if (app.preview && window.MFD_PREVIEW) {
        info.setAttribute("aria-label", app.name + " trailer, screenshots and details");
        info.title = "Trailer and screenshots";
        info.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="12" cy="12" r="11" fill="#0b1021" stroke="#ffffff60"/><path d="M9 6.8v10.4l8.5-5.2z"/></svg>';
        info.addEventListener("click", () => window.MFD_PREVIEW(app, action));
      } else {
        info.setAttribute("aria-label", "About " + app.name + ", support and privacy");
        info.addEventListener("click", () => details(app, action));
      }
      grid.append(tile);
    }

    function filter(kind) {
      let count = 0;
      for (const button of buttons) {
        button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
      }
      for (const tile of grid.children) {
        tile.hidden = kind !== "all" && tile.dataset.kind !== kind;
        if (tile.hidden) continue;
        if (!motion.matches && tile.animate) {
          tile.animate([{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }],
            { duration: 330, delay: count * 36, easing: "ease-out", fill: "backwards" });
        }
        count++;
      }
      const unit = kind === "all" ? "titles" : kind + (count === 1 ? "" : "s");
      document.getElementById("result-count").textContent = count + " " + unit + " shown";
    }

    filters.hidden = false;
    for (const button of buttons) {
      button.addEventListener("click", () => {
        if (button.getAttribute("aria-pressed") !== "true") filter(button.dataset.kind);
      });
    }
    filter("all");
    function openPreviewLink() {
      if (location.hash !== "#arena-preview") return;
      const trigger = grid.querySelector("#app-ball-battle-arena .more");
      if (trigger && window.MFD_PREVIEW) trigger.click();
    }
    openPreviewLink();
    window.addEventListener("hashchange", () => {
      openPreviewLink();
      const target = document.getElementById(location.hash.slice(1));
      if (target && target.hidden && grid.contains(target)) {
        filter("all");
        target.scrollIntoView();
      }
    });
    return true;
  }

  /* ── Footer: per-app links ─────────────────────────── */

  function renderFooterApps() {
    var lists = document.querySelectorAll("[data-footer-apps]");
    for (var i = 0; i < lists.length; i++) {
      var list = lists[i];
      list.innerHTML = "";
      for (var j = 0; j < APPS.length; j++) {
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "/#app-" + APPS[j].id;
        a.textContent = APPS[j].name;
        li.appendChild(a);
        list.appendChild(li);
      }
    }
  }

  /* ── Privacy / Support: app switcher ───────────────── */

  function openAncestorDetails(node) {
    var cur = node;
    while (cur && cur !== document.body) {
      if (cur.tagName === "DETAILS") cur.open = true;
      cur = cur.parentElement;
    }
  }

  function initSwitcher(container) {
    var selector = container.querySelector("[data-app-selector]");
    var panels = container.querySelectorAll("[data-app-panel]");
    if (!selector || !panels.length) return;

    var panelIds = [];
    for (var i = 0; i < panels.length; i++) {
      panelIds.push(panels[i].getAttribute("data-app-panel"));
    }

    /* Build one tab per panel that exists on this page */
    selector.setAttribute("role", "tablist");
    var tabs = [];
    var mobile = container.querySelector(".mobile-app");
    selector.setAttribute("aria-orientation", "vertical");
    var related = container.querySelector("[data-related]");
    for (var t = 0; t < panelIds.length; t++) {
      var app = findApp(panelIds[t]);
      if (!app) continue;
      var tab = el("button", "app-select-tab");
      tab.type = "button";
      tab.id = "tab-" + app.id;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", app.id);
      panels[t].setAttribute("role", "tabpanel");
      panels[t].setAttribute("aria-labelledby", tab.id);
      tab.setAttribute("data-app", app.id);
      tab.setAttribute("aria-selected", "false");
      tab.setAttribute("tabindex", "-1");
      if (mobile) mobile.add(new Option(app.name, app.id));
      tab.appendChild(icon(app, 32, false));
      tab.appendChild(el("span", "app-select-name", app.name));
      selector.appendChild(tab);
      tabs.push(tab);
    }
    if (!tabs.length) return;

    function activate(appId, focusTab) {
      var app = findApp(appId);
      if (app && mobile) {
        mobile.value = app.id;
        container.querySelector(".current-icon").src = app.optimizedLogo;
      }
      if (related && app) {
        var support = related.dataset.related === "support";
        related.href = support ? "support.html#" + app.supportHash : "privacy-policy.html#" + app.privacyHash;
        related.textContent = app.name + (support ? " support" : " privacy policy");
      }
      for (var i = 0; i < tabs.length; i++) {
        var match = tabs[i].getAttribute("data-app") === appId;
        tabs[i].classList.toggle("active", match);
        tabs[i].setAttribute("aria-selected", String(match));
        tabs[i].setAttribute("tabindex", match ? "0" : "-1");
        if (match && focusTab) tabs[i].focus();
      }
      for (var j = 0; j < panels.length; j++) {
        panels[j].classList.toggle(
          "active",
          panels[j].getAttribute("data-app-panel") === appId
        );
      }
    }

    /* Resolve a location hash to an app id. The hash may be an app id
       (#letterforge) or the id of an element inside a panel (#lf-advertising). */
    function resolveHash() {
      var h = window.location.hash.replace("#", "");
      if (!h) return { app: panelIds[0], target: null };
      if (panelIds.indexOf(h) !== -1) return { app: h, target: null };
      var target = document.getElementById(h);
      if (target) {
        var panel = target.closest("[data-app-panel]");
        if (panel) {
          return { app: panel.getAttribute("data-app-panel"), target: target };
        }
      }
      return { app: panelIds[0], target: null };
    }

    function applyHash(scrollToTarget) {
      var where = resolveHash();
      activate(where.app, false);
      if (where.target) {
        openAncestorDetails(where.target);
        if (scrollToTarget) {
          where.target.scrollIntoView({ block: "start" });
        }
      }
    }

    /* Hide inactive panels only once JS is ready (CSS hooks on this class) */
    container.classList.add("switcher-ready");
    applyHash(true);

    function choose(id) {
      if (id === resolveHash().app) return;
      if (history.pushState) history.pushState(null, "", "#" + id);
      else window.location.hash = id;
      activate(id, false);
      // Keep the selected app in view when switching from a long, scrolled policy.
      var panel = document.getElementById(id);
      if (panel.getBoundingClientRect().top < 78) panel.scrollIntoView({block: "start"});
    }
    if (mobile) mobile.addEventListener("change", function () { choose(mobile.value); });

    for (var k = 0; k < tabs.length; k++) {
      (function (tab, idx) {
        tab.addEventListener("click", function () {
          choose(tab.getAttribute("data-app"));
        });
        tab.addEventListener("keydown", function (e) {
          var next = null;
          if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            next = (idx + 1) % tabs.length;
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            next = (idx - 1 + tabs.length) % tabs.length;
          } else if (e.key === "Home") {
            next = 0;
          } else if (e.key === "End") {
            next = tabs.length - 1;
          }
          if (next !== null) {
            e.preventDefault();
            tabs[next].focus();
          }
        });
      })(tabs[k], k);
    }

    window.addEventListener("hashchange", function () {
      if (location.hash === "#contact" || location.hash === "#main-content") return;
      applyHash(true);
    });
  }

  /* ── Init ──────────────────────────────────────────── */

  function init() {
    var renderedGrids = renderGrids();
    renderFooterApps();

    var containers = document.querySelectorAll("[data-switcher]");
    for (var i = 0; i < containers.length; i++) {
      initSwitcher(containers[i]);
    }

    /* If the home page was opened with an #app-… deep link, the anchor only
       exists after rendering, so scroll to it now. */
    if (renderedGrids && window.location.hash) {
      var target = document.getElementById(window.location.hash.slice(1));
      if (target) target.scrollIntoView({ block: "start" });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
