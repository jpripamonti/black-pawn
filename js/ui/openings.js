// Screen "openings" («Aperturas»): the one entry to everything about openings, with three options: learn theory (js/ui/theory.js),
// "where I left the book" (js/ui/book.js) and a duel of openings (the dialog of js/ui/home.js). Contract: docs/ARCHITECTURE.md section 19; styles in css/openings.css
// (prefix .openings-).
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Screens = root.Ludus.Screens || {};
  root.Ludus.Screens.openings = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const L = () => root.Ludus || {};
  const h = (...args) => L().util.h(...args);
  const t = (key, params) => L().i18n.t(key, params);

  const TEXT = {
    es: {
      "openings.title": "Aperturas",
      "openings.theory.title": "Aprender teoría",
      "openings.theory.body": "Elegí una apertura y aprendé sus jugadas de memoria, con las ideas que tienen detrás.",
      "openings.theory.due": "Tenés {n} líneas para repasar hoy.",
      "openings.theory.due.one": "Tenés 1 línea para repasar hoy.",
      "openings.book.title": "Donde me fui del libro",
      "openings.book.body": "Volvé a las posiciones de tus partidas donde dejaste la teoría y encontrá la jugada del libro.",
      "openings.duel.title": "Duelo de aperturas",
      "openings.duel.body": "Dos personas, un dispositivo: gana quien sepa más teoría.",
    },
    en: {
      "openings.title": "Openings",
      "openings.theory.title": "Learn theory",
      "openings.theory.body": "Pick an opening and learn its moves by heart, with the ideas behind them.",
      "openings.theory.due": "You have {n} lines to review today.",
      "openings.theory.due.one": "You have 1 line to review today.",
      "openings.book.title": "Where I left the book",
      "openings.book.body": "Go back to the positions of your games where you left theory and find the book move.",
      "openings.duel.title": "Openings duel",
      "openings.duel.body": "Two people, one device: whoever knows more theory wins.",
    },
  };
  if (L().i18n) L().i18n.register(TEXT);

  const state = { container: null, offs: [] };

  const OPEN = { duel: () => L().Screens.home.openDuelSetup({ source: "openings" }) };

  function option(id, iconName, body, due) {
    return h("li", null, h("button", { type: "button", class: "openings-option", "data-openings": id, onclick: OPEN[id] || (() => L().router.show(id)) },
      h("span", { class: "openings-option-icon", "aria-hidden": "true" }, L().ui.icon(iconName, { size: 26 })),
      h("span", { class: "openings-option-text" },
        h("span", { class: "openings-option-title" }, t(`openings.${id}.title`)),
        h("span", { class: "openings-option-body" }, body),
        due ? h("span", { class: "openings-option-due" }, due) : null),
      h("span", { class: "openings-option-go", "aria-hidden": "true" }, L().ui.icon("arrow-right", { size: 20 }))));
  }

  function render() {
    const { container } = state;
    if (!container) return;
    const active = root.document.activeElement;
    const key = active && active.getAttribute && container.contains(active) ? active.getAttribute("data-openings") : null;
    while (container.firstChild) container.removeChild(container.firstChild);
    const { due } = L().Profile.theory.counts();
    container.appendChild(h("div", { class: "openings" },
      h("h1", { class: "screen-title", "data-screen-title": "", tabindex: "-1" }, t("openings.title")),
      h("ul", { class: "openings-options" },
        option("theory", "lightbulb", t("openings.theory.body"), due ? t(due === 1 ? "openings.theory.due.one" : "openings.theory.due", { n: due }) : ""),
        option("book", "book", t("openings.book.body")),
        option("duel", "swords", t("openings.duel.body")))));
    const again = key && container.querySelector(`[data-openings="${key}"]`);
    if (again) again.focus({ preventScroll: true });
  }

  const screen = {
    titleKey: "openings.title",
    title: "openings.title",
    mount(container) {
      if (state.container === container) return;
      state.container = container;
      render();
      ["language:changed", "profile:changed"].forEach((name) => state.offs.push(L().bus.on(name, render)));
    },
    show: render,
    hide() {},
    render,
    destroy() {
      state.offs.splice(0).forEach((off) => off());
      state.container = null;
    },
    TEXT,
  };
  return screen;
});
