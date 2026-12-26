// Screen "book" («Donde me fui del libro», one of the two parts of «Aperturas», js/ui/openings.js): the positions of the
// person's own downloaded games where they left the opening book themself, to find the book move. The list groups the games
// by colour and opening family; a practice is a series of those positions on the board. Leaving the book is not a mistake
// by itself (the book is a list of named lines, not all theory): the engine says apart what it thinks of what they played.
// Contract: docs/ARCHITECTURE.md section 19; styles in css/book.css (prefix .book-) and css/practice.css.
//
//   Ludus.Screens.book.mount(el)   el = #screen-book. Cheap: the games are read in show().
//   Ludus.Screens.book.show()      reads the saved games again (Ludus.game.openingsReport()). With games of more than one
//                                  account a selector picks one; the choice lasts for the session. A practice is a sub-state
//                                  of the router ({ family, color }), so Back returns to the list.
//   Ludus.Screens.book.hide()      drops the practice.
//
// Positions: Ludus.Openings.departures. Reviews and points: Ludus.Profile.theory (record, positions), as the lines of
// js/ui/theory.js. Verdict: Ludus.game.judgeMove. Board: Ludus.PracticeBoard. The opening names are shown in the page
// language, the English name is the key. Pure helpers under `helpers`, for scripts/tests/openings.test.js.
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Screens = root.Ludus.Screens || {};
  root.Ludus.Screens.book = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const L = () => root.Ludus || {};
  const h = (...args) => L().util.h(...args);
  const t = (key, params) => L().i18n.t(key, params);
  const lang = () => L().i18n.lang();
  const icon = (name, size) => L().ui.icon(name, { size: size || 18 });
  const tCount = (key, n, params) => t(n === 1 ? `${key}.one` : key, Object.assign({ n }, params));

  const PER_SESSION = 10;
  const TRIES = 2; // wrong moves before the book moves are shown
  const MOVES_SHOWN = 5; // the rest of the book moves wait behind "see all"
  const ARROWS = 3;

  // ---------- Text ----------

  const TEXT = {
    es: {
      "book.title": "Donde me fui del libro",
      "book.sub": "Son posiciones de tus partidas donde vos dejaste la teoría. Encontrá la jugada del libro.",
      "book.loading": "Leyendo tus partidas…",
      "book.error": "No pudimos leer tus partidas. Probá de nuevo en un rato.",
      "book.retry": "Probar de nuevo",
      "book.unavailable": "Esta parte no está disponible en este navegador.",
      "book.empty.title": "Primero necesitamos tus partidas",
      "book.empty.body": "Decinos tu usuario de Lichess o Chess.com. Bajamos tus partidas más nuevas y buscamos dónde te fuiste del libro.",
      "book.form.site": "Sitio",
      "book.form.user": "Tu usuario",
      "book.form.start": "Bajar mis partidas",
      "book.form.busy": "Bajando tus partidas…",
      "book.form.cancel": "Cancelar",
      "book.form.open": "Bajar partidas nuevas",
      "book.source": "{provider} · {user} · {games}",
      "book.account.label": "Cuenta",
      "book.account.option": "{provider} · {user}",
      "book.games": "{n} partidas",
      "book.games.one": "1 partida",
      "book.saved": "descargadas {when}",
      "book.count": "Te fuiste del libro en {n} de {games} partidas.",
      "book.count.none": "En estas {games} partidas nunca te fuiste del libro antes que tu rival.",
      "book.pending": "Hay {n} posiciones para practicar hoy.",
      "book.pending.one": "Hay 1 posición para practicar hoy.",
      "book.pending.none": "Ya practicaste todas las de hoy. La próxima vuelve {when}.",
      "book.train.all": "Practicar",
      "book.train.again": "Practicar igual",
      "book.train.aria": "Practicar {family}, {color}",
      "book.color.w": "Con blancas",
      "book.color.b": "Con negras",
      "book.results": "{w} ganadas, {d} tablas, {l} perdidas",
      "book.left": "Te fuiste del libro en {n} de {games}, más seguido en la jugada {move}",
      "book.left.none": "Nunca te fuiste del libro antes que tu rival",
      "book.variations": "Variantes",
      "book.variation.main": "Línea principal",
      "book.back": "Volver a la lista",
      "book.progress": "Posición {n} de {total}",
      "book.board": "Tablero: {name}",
      "book.ask": "En esta posición te fuiste del libro. ¿Qué jugada sigue la teoría?",
      "book.wrong": "{san} no está en el libro. Probá otra vez.",
      "book.wrongPlayed": "{san} es lo que jugaste en la partida, y no está en el libro. Buscá otra.",
      "book.reveal": "Mostrar las jugadas",
      "book.done.right": "Sí: {san} está en el libro",
      "book.done.weak": "Está en el libro porque tiene nombre, pero para el motor es floja. Conviene aprender otra.",
      "book.done.shown": "Esto es lo que sigue el libro",
      "book.points": "+{n} puntos",
      "book.streak": "+{n} por tu racha",
      "book.comesBack": "Esta posición vuelve {when}.",
      "book.early": "Todavía no tocaba repasarla: esta práctica no suma puntos. Vuelve {when}.",
      "book.played": "Lo que jugaste",
      "book.played.in": "{san}, contra {opponent}",
      "book.played.inYear": "{san}, contra {opponent} ({year})",
      "book.played.times": "{san}, en {n} partidas",
      "book.verdict.wait": "El motor la está revisando…",
      "book.verdict.fine": "Para el motor no fue un error: es otra jugada buena.",
      "book.verdict.worse": "Para el motor es algo peor, pero no llega a ser un error.",
      "book.verdict.bad": "Para el motor sí fue un error.",
      "book.verdict.badBy": "Para el motor sí fue un error: perdés {pawns} peones de ventaja.",
      "book.verdict.unknown": "El motor no pudo revisarla ahora.",
      "book.moves.title": "Jugadas del libro",
      "book.moves.all": "Ver las {n}",
      "book.note": "El libro es una lista de líneas con nombre, no toda la teoría. Salir de él no es un error por sí solo.",
      "book.next": "Siguiente posición",
      "book.finish": "Terminar",
      "book.theory": "Practicar esta apertura",
      "book.end.title": "Encontraste {n} de {total} a la primera",
      "book.end.points": "Sumaste {n} puntos.",
      "book.end.more": "Seguir con más",
      "book.storage": "No se pudo guardar en este dispositivo.",
    },
    en: {
      "book.title": "Where I left the book",
      "book.sub": "These are positions of your games where you left theory. Find the book move.",
      "book.loading": "Reading your games…",
      "book.error": "We could not read your games. Try again in a while.",
      "book.retry": "Try again",
      "book.unavailable": "This part is not available in this browser.",
      "book.empty.title": "First we need your games",
      "book.empty.body": "Tell us your Lichess or Chess.com username. We download your newest games and look for where you left the book.",
      "book.form.site": "Site",
      "book.form.user": "Your username",
      "book.form.start": "Download my games",
      "book.form.busy": "Downloading your games…",
      "book.form.cancel": "Cancel",
      "book.form.open": "Download new games",
      "book.source": "{provider} · {user} · {games}",
      "book.account.label": "Account",
      "book.account.option": "{provider} · {user}",
      "book.games": "{n} games",
      "book.games.one": "1 game",
      "book.saved": "downloaded {when}",
      "book.count": "You left the book in {n} of {games} games.",
      "book.count.none": "In these {games} games you never left the book before your opponent.",
      "book.pending": "There are {n} positions to practice today.",
      "book.pending.one": "There is 1 position to practice today.",
      "book.pending.none": "You have practiced all of today's. The next one comes back {when}.",
      "book.train.all": "Practice",
      "book.train.again": "Practice anyway",
      "book.train.aria": "Practice {family}, {color}",
      "book.color.w": "With White",
      "book.color.b": "With Black",
      "book.results": "{w} won, {d} drawn, {l} lost",
      "book.left": "You left the book in {n} of {games}, most often on move {move}",
      "book.left.none": "You never left the book before your opponent",
      "book.variations": "Variations",
      "book.variation.main": "Main line",
      "book.back": "Back to the list",
      "book.progress": "Position {n} of {total}",
      "book.board": "Board: {name}",
      "book.ask": "You left the book in this position. Which move follows theory?",
      "book.wrong": "{san} is not in the book. Try again.",
      "book.wrongPlayed": "{san} is what you played in the game, and it is not in the book. Find another one.",
      "book.reveal": "Show the moves",
      "book.done.right": "Yes: {san} is in the book",
      "book.done.weak": "It is in the book because it has a name, but for the engine it is weak. Better learn another one.",
      "book.done.shown": "This is how the book goes on",
      "book.points": "+{n} points",
      "book.streak": "+{n} for your streak",
      "book.comesBack": "This position comes back {when}.",
      "book.early": "It was not due yet: this practice pays no points. It comes back {when}.",
      "book.played": "What you played",
      "book.played.in": "{san}, against {opponent}",
      "book.played.inYear": "{san}, against {opponent} ({year})",
      "book.played.times": "{san}, in {n} games",
      "book.verdict.wait": "The engine is checking it…",
      "book.verdict.fine": "For the engine it was not a mistake: it is another good move.",
      "book.verdict.worse": "For the engine it is somewhat worse, but not a mistake.",
      "book.verdict.bad": "For the engine it was a mistake.",
      "book.verdict.badBy": "For the engine it was a mistake: you lose {pawns} pawns of advantage.",
      "book.verdict.unknown": "The engine could not check it now.",
      "book.moves.title": "Book moves",
      "book.moves.all": "See all {n}",
      "book.note": "The book is a list of named lines, not all theory. Leaving it is not a mistake by itself.",
      "book.next": "Next position",
      "book.finish": "Finish",
      "book.theory": "Practice this opening",
      "book.end.title": "You found {n} of {total} at the first try",
      "book.end.points": "You earned {n} points.",
      "book.end.more": "Go on with more",
      "book.storage": "It could not be saved on this device.",
    },
  };
  if (L().i18n) L().i18n.register(TEXT);

  // ---------- Pure helpers ----------

  const display = (name) => L().Openings.displayName(name, lang());
  const san = (text) => L().chess.localizeSan(text, lang());

  // A variation as the card lists it: the part after "Family: " (the family is the card's title).
  function variationLabel(name, family) {
    if (name === family) return t("book.variation.main");
    const text = display(name);
    const prefix = `${display(family)}: `;
    return text.startsWith(prefix) ? text.slice(prefix.length) : text;
  }

  // The positions of a practice, in order: the reviews that are due, then the ones never practised (most repeated first, as
  // `positions` comes), then nothing else unless none is left: then all of them, the first one to come back first.
  // reviews: [{ lineId, color, due }] of Ludus.Profile.theory.positions().
  function queueOf(positions, reviews, now) {
    const due = new Map(reviews.map((entry) => [`${entry.color}${entry.lineId}`, entry.due]));
    const dueOf = (item) => due.get(`${item.color}${item.id}`);
    const byDue = (a, b) => dueOf(a) - dueOf(b);
    const pending = [
      ...positions.filter((item) => dueOf(item) <= now).sort(byDue),
      ...positions.filter((item) => dueOf(item) === undefined),
    ];
    return { pending, all: pending.length ? pending : positions.slice().sort(byDue), nextDue: Math.min(...positions.map(dueOf).filter((ts) => ts > now)) };
  }

  // What the person played there, each move once with its games, the most repeated first.
  function playedMoves(item) {
    const found = new Map();
    item.games.forEach(({ san: move, uci, game }) => {
      if (!found.has(uci)) found.set(uci, { san: move, uci, games: [] });
      found.get(uci).games.push(game);
    });
    return Array.from(found.values()).sort((a, b) => b.games.length - a.games.length);
  }

  // ---------- State ----------

  const state = {
    container: null, visible: false, token: 0, offs: [],
    status: "idle", // idle | loading | error | empty | ok | unavailable
    report: null, groups: [], positions: [],
    account: null, // the person's choice for this session: { provider, username }
    form: null, // the download form: { provider, username, busy, error }; null: closed
    run: null, // { items, scope, index, tries, message, tone, outcome, remembered, points, ended, board, reveal }
    returnTo: "",
    verdicts: new Map(), // "fen uci" -> { verdict, lossCp }
  };

  const reviews = () => L().Profile.theory.positions();
  const whenText = (due) => L().Screens.theory.helpers.whenText(due, Date.now());
  const button = (kind, label, iconName, onclick, attrs) => h("button", Object.assign({ type: "button", class: `btn btn-${kind}`, onclick }, attrs),
    iconName ? icon(iconName) : null, h("span", { class: "btn-label" }, label));

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  async function load() {
    const game = L().game;
    const token = (state.token += 1);
    if (!game || !game.openingsReport) {
      state.status = "unavailable";
      render();
      return;
    }
    if (state.status !== "ok") state.status = "loading";
    render();
    try {
      const [report] = await Promise.all([game.openingsReport(state.account || undefined), L().Theory.load()]);
      if (token !== state.token) return;
      state.report = report;
      state.status = report.status;
      const games = report.status === "ok" ? report.games : [];
      if (state.account && games.length) state.account = { provider: report.provider, username: report.username };
      state.groups = L().Openings.groupByFamily(games);
      state.positions = L().Openings.departures(games);
    } catch (error) {
      if (token !== state.token) return;
      root.console.error("[Ludus.book] the games could not be read", error);
      state.status = "error";
    }
    render();
  }

  // The positions of one card (family and colour) or of all of them ("").
  function positionsOf({ family, color }) {
    if (!family) return state.positions;
    return state.positions.filter((item) => item.color === color && item.games.some(({ game }) => game.opening.family === family));
  }

  // ---------- The download ----------

  function openForm() {
    const last = L().game.offline ? L().game.offline.lastUser() : { provider: "lichess", username: "" };
    const { report } = state;
    state.form = report && report.status === "ok"
      ? { provider: report.provider, username: report.username, busy: false, error: "" }
      : { provider: last.provider, username: last.username, busy: false, error: "" };
  }

  async function download() {
    const { form } = state;
    if (form.busy) return;
    form.busy = true;
    form.error = "";
    render();
    focusKey("form-cancel");
    let result;
    try {
      result = await L().game.downloadGames({ provider: form.provider, username: form.username });
    } catch (error) {
      root.console.error("[Ludus.book] the download failed", error);
      result = { status: "failed", message: t("book.error") };
    }
    form.busy = false;
    if (result.status === "failed") form.error = result.message;
    if (result.status === "ready") {
      state.account = { provider: form.provider, username: form.username.trim() };
      state.form = null;
      state.status = "idle";
    }
    if (!state.visible) return;
    if (state.form) {
      render();
      focusKey(form.error ? "form-user" : "form-start");
      return;
    }
    await load();
    if (state.visible && !state.run) focusTitle();
  }

  function formNode() {
    const { form } = state;
    if (form.busy) {
      return h("div", { class: "book-form" },
        h("p", { role: "status" }, t("book.form.busy")),
        button("secondary", t("book.form.cancel"), null, () => L().game.cancelDownload(), { "data-fkey": "form-cancel" }));
    }
    const error = form.error ? h("p", { class: "field-error", id: "book-form-error", role: "alert" }, form.error) : null;
    return h("form", {
      class: "book-form",
      novalidate: "",
      onsubmit: (event) => {
        event.preventDefault();
        void download();
      },
    },
    h("div", { class: "book-form-site" },
      h("p", { class: "field-label", id: "book-form-site" }, t("book.form.site")),
      h("div", { class: "segmented", role: "group", "aria-labelledby": "book-form-site" }, ["lichess", "chesscom"].map((provider) => h("button", {
        type: "button", "aria-pressed": String(form.provider === provider), "data-fkey": `form-${provider}`,
        onclick: () => {
          form.provider = provider;
          form.error = "";
          render();
        },
      }, providerName(provider))))),
    h("div", { class: "field" },
      h("label", { for: "book-form-user" }, t("book.form.user")),
      h("input", {
        id: "book-form-user", class: "input", type: "text", value: form.username, maxlength: "120", "data-fkey": "form-user",
        autocomplete: "off", autocapitalize: "none", autocorrect: "off", spellcheck: "false", enterkeyhint: "go",
        "aria-invalid": error ? "true" : null, "aria-describedby": error ? "book-form-error" : null,
        oninput: (event) => {
          form.username = event.currentTarget.value;
        },
      }),
      error),
    h("button", { type: "submit", class: "btn btn-primary", "data-fkey": "form-start" }, icon("download"), h("span", { class: "btn-label" }, t("book.form.start"))));
  }

  // ---------- The list ----------

  const providerName = (provider) => (provider === "chesscom" ? "Chess.com" : "Lichess");
  const accountKey = (account) => `${account.provider}|${String(account.username).toLowerCase()}`;

  // Only with games of more than one account.
  function accountNode() {
    const { report } = state;
    if (report.accounts.length < 2) return null;
    const select = h("select", { class: "select book-account-select", id: "book-account", "data-fkey": "account" },
      report.accounts.map((account) => h("option", { value: accountKey(account) }, t("book.account.option", { provider: providerName(account.provider), user: account.username }))));
    select.value = accountKey(report);
    select.addEventListener("change", () => {
      const account = report.accounts.find((entry) => accountKey(entry) === select.value);
      state.account = { provider: account.provider, username: account.username };
      void load();
    });
    return h("div", { class: "book-account" }, h("label", { class: "field-label", for: "book-account" }, t("book.account.label")), select);
  }

  function summaryNode() {
    const { report, positions } = state;
    const games = report.games.length;
    const left = positions.reduce((sum, item) => sum + item.games.length, 0);
    const queue = queueOf(positions, reviews(), Date.now());
    const source = t("book.source", { provider: providerName(report.provider), user: report.username, games: tCount("book.games", games) });
    const when = report.fetchedAt ? t("book.saved", { when: L().util.formatRelativeDays(report.fetchedAt, lang()) }) : "";
    return h("section", { class: "book-summary" },
      h("p", { class: "book-lead" }, left ? t("book.count", { n: left, games }) : t("book.count.none", { games })),
      left ? h("p", { class: "book-pending" }, queue.pending.length ? tCount("book.pending", queue.pending.length) : t("book.pending.none", { when: whenText(queue.nextDue) })) : null,
      left ? button("primary btn-lg", t(queue.pending.length ? "book.train.all" : "book.train.again"), "play", () => openRun({ family: "", color: "" }, "train-all"), { "data-fkey": "train-all" }) : null,
      h("p", { class: "book-source" }, [source, when].filter(Boolean).join(" · ")),
      state.form ? formNode() : button("ghost", t("book.form.open"), "download", () => {
        openForm();
        render();
        focusKey("form-user");
      }, { "data-fkey": "form-open", class: "btn btn-ghost book-more" }));
  }

  // Won / drawn / lost as a bar whose segments carry their own numbers (never colour alone).
  function resultsBar(group) {
    const segment = (kind, n) => (n ? h("span", { class: `book-bar-seg book-bar-${kind}`, style: { flexGrow: String(n) } }, String(n)) : null);
    const words = t("book.results", { w: group.wins, d: group.draws, l: group.losses });
    return h("div", { class: "book-results" },
      h("div", { class: "book-bar", "aria-hidden": "true" }, segment("win", group.wins), segment("draw", group.draws), segment("loss", group.losses)),
      h("p", { class: "book-results-text" }, words));
  }

  function familyCard(group) {
    const { family, color } = group;
    const title = display(family);
    const fkey = `train-${color}-${family}`;
    return h("li", { class: "book-card card", "data-family": family, "data-color": color },
      h("div", { class: "book-card-head" },
        h("h3", { class: "book-card-title" }, title),
        h("span", { class: "book-card-games" }, tCount("book.games", group.games))),
      resultsBar(group),
      h("p", { class: "book-fact" }, group.leftByMe ? t("book.left", { n: group.leftByMe, games: group.games, move: group.leftMove }) : t("book.left.none")),
      h("div", { class: "book-vars" },
        h("h4", { class: "book-vars-title" }, t("book.variations")),
        h("ul", { class: "book-vars-list" }, group.variations.slice(0, 4).map((entry) => h("li", { class: "book-var" },
          h("span", { class: "book-var-eco" }, entry.eco),
          h("span", { class: "book-var-name" }, variationLabel(entry.name, family)),
          h("span", { class: "book-var-n" }, `×${entry.games}`))))),
      group.leftByMe ? h("div", { class: "book-card-foot" },
        button("secondary", t("book.train.all"), "play", () => openRun({ family, color }, fkey), { "data-fkey": fkey, "aria-label": t("book.train.aria", { family: title, color: t(`book.color.${color}`) }) })) : null);
  }

  function colorSection(color) {
    const groups = state.groups.filter((group) => group.color === color);
    if (!groups.length) return null;
    return h("section", { class: "book-color", "data-color": color, "aria-labelledby": `book-color-${color}` },
      h("h2", { class: "book-h2", id: `book-color-${color}` },
        h("span", { class: `book-swatch book-swatch-${color}`, "aria-hidden": "true" }),
        h("span", null, t(`book.color.${color}`)),
        h("span", { class: "book-h2-count" }, tCount("book.games", groups.reduce((sum, group) => sum + group.games, 0)))),
      h("ul", { class: "book-list" }, groups.map(familyCard)));
  }

  function listNode() {
    const parts = [h("header", { class: "book-head" },
      h("button", { type: "button", class: "btn btn-ghost book-up", onclick: () => L().router.show("openings") }, icon("chevron-left"), h("span", { class: "btn-label" }, t("openings.title"))),
      h("h1", { class: "screen-title", "data-screen-title": "", tabindex: "-1" }, t("book.title")),
      h("p", { class: "screen-sub book-sub" }, t("book.sub")))];
    if (state.status === "ok") {
      parts.push(accountNode(), summaryNode(), colorSection("w"), colorSection("b"), h("p", { class: "book-note" }, t("book.note")));
    } else if (state.status === "empty") {
      if (!state.form) openForm();
      parts.push(h("section", { class: "book-empty" }, h("h2", { class: "book-h2" }, t("book.empty.title")), h("p", null, t("book.empty.body")), formNode()));
    } else if (state.status === "error") {
      parts.push(h("div", { class: "book-error", role: "alert" }, h("p", null, t("book.error")), button("secondary", t("book.retry"), "refresh", () => void load())));
    } else {
      parts.push(h("p", { class: "book-loading", role: "status" }, t(state.status === "unavailable" ? "book.unavailable" : "book.loading")));
    }
    return h("div", { class: "book" }, parts);
  }

  // ---------- A practice ----------

  function openRun(scope, from) {
    state.returnTo = from || state.returnTo;
    const router = L().router;
    if (router && router.current() === "book") {
      if (state.run) router.replaceSub(scope);
      else router.pushSub(scope);
    }
    startRun(scope);
  }

  function closeRun() {
    const router = L().router;
    if (router && router.subDepth() > 0 && router.popSub()) return; // Back: onSub(null) paints the list
    endRun();
    render();
    focusReturn();
  }

  function endRun() {
    if (state.run && state.run.board) state.run.board.destroy();
    state.run = null;
  }

  function startRun(scope) {
    endRun();
    const items = queueOf(positionsOf(scope), reviews(), Date.now()).all.slice(0, PER_SESSION);
    if (!items.length) {
      render();
      return;
    }
    state.run = { items, scope, index: -1, remembered: 0, points: 0, ended: false, board: null };
    nextPosition();
  }

  function nextPosition() {
    const { run } = state;
    run.index += 1;
    if (run.index >= run.items.length) run.ended = true;
    else Object.assign(run, { tries: 0, message: () => t("book.ask"), tone: "", outcome: null });
    render();
    if (typeof root.scrollTo === "function") root.scrollTo(0, 0);
    focusTitle();
  }

  function play(from, to) {
    const { run } = state;
    const item = run.items[run.index];
    const { Chess, moveToSan, moveToUci } = L().chess;
    const chess = new Chess(item.fen);
    const move = chess.generateMoves().find((one) => Chess.indexToSquare(one.from) === from && Chess.indexToSquare(one.to) === to);
    if (run.outcome || !move) return;
    const uci = moveToUci(move);
    const found = L().Openings.continuations(item.fen).find((one) => one.uci === uci);
    if (found) {
      finishPosition(found, run.tries === 0);
      run.board.feedback(move);
      return;
    }
    run.tries += 1;
    if (run.tries >= TRIES) {
      finishPosition(null, false);
      return;
    }
    const played = moveToSan(chess, move);
    const inGame = item.games.some((game) => game.uci === uci);
    run.message = () => t(inGame ? "book.wrongPlayed" : "book.wrong", { san: san(played) });
    run.tone = "wrong";
    paint();
  }

  // found: the book move the person played, or null when the moves were shown. clean: at the first try.
  function finishPosition(found, clean) {
    const { run } = state;
    const item = run.items[run.index];
    const saved = L().Profile.theory.record(item.id, item.color, { own: 1, remembered: clean ? 1 : 0, clean });
    if (!saved) L().ui.toast(t("book.storage"), { kind: "error" });
    if (clean) run.remembered += 1;
    if (saved) run.points += saved.xpGained + saved.bonusXp;
    run.outcome = { found, saved };
    paint();
    const heading = run.board.refs.panel.querySelector("h2");
    if (heading) heading.focus({ preventScroll: true });
    void judge(item, found);
  }

  // The book moves of a position, the ones most lines go through first.
  function bookMoves(item) {
    const { Chess, sanToMove } = L().chess;
    return L().Openings.continuations(item.fen).map(({ uci, san: move }) => {
      const chess = new Chess(item.fen);
      chess.makeMove(sanToMove(move, chess));
      return Object.assign({ uci, san: move }, L().Theory.bookMove(item.sans.concat(move), chess.fen()));
    }).sort((a, b) => b.lines - a.lines);
  }

  // What the person played in their games and the book move they found now. One by one: there is one engine.
  async function judge(item, found) {
    for (const { uci } of playedMoves(item).concat(found || [])) {
      const key = `${item.fen} ${uci}`;
      if (!state.verdicts.has(key)) {
        const verdict = await L().game.judgeMove({ fen: item.fen, uci }).catch((error) => {
          root.console.error("[Ludus.book] the move could not be judged", error);
          return { verdict: "unknown", lossCp: 0 };
        });
        state.verdicts.set(key, verdict);
      }
      const { run } = state;
      if (!run || run.ended || run.items[run.index] !== item) return;
      const { panel } = run.board.refs;
      const node = panel.querySelector(`[data-verdict="${uci}"]`);
      if (node) node.textContent = verdictText(key);
      if (found && found.uci === uci) panel.querySelector(".book-weak").textContent = weakText(item, found);
    }
  }

  // The list has every line with a name, the bad ones too.
  function weakText(item, found) {
    const known = state.verdicts.get(`${item.fen} ${found.uci}`);
    return known && known.verdict === "bad" ? t("book.done.weak") : "";
  }

  function verdictText(key) {
    const known = state.verdicts.get(key);
    if (!known) return t("book.verdict.wait");
    // A loss of ten pawns or more is a mate or a lost queen: the number says nothing.
    if (known.verdict !== "bad" || !(known.lossCp < 1000)) return t(`book.verdict.${known.verdict}`);
    return t("book.verdict.badBy", { pawns: (known.lossCp / 100).toLocaleString(lang() === "en" ? "en-US" : "es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });
  }

  function playedNode(item) {
    return h("section", { class: "book-played" },
      h("h3", { class: "book-h3" }, t("book.played")),
      h("ul", null, playedMoves(item).map(({ san: move, uci, games }) => {
        const [{ opponent, year }] = games;
        const text = games.length > 1 || !opponent ? "book.played.times" : year ? "book.played.inYear" : "book.played.in";
        return h("li", null,
          h("strong", null, tPlayed(text, { san: san(move), n: games.length, opponent, year })),
          h("span", { class: "book-verdict", "data-verdict": uci, role: "status" }, verdictText(`${item.fen} ${uci}`)));
      })));
  }

  const tPlayed = (key, params) => (key === "book.played.times" && params.n === 1 ? params.san : t(key, params));

  function movesNode(item, found) {
    const rows = bookMoves(item).sort((a, b) => Number(Boolean(found) && b.uci === found.uci) - Number(Boolean(found) && a.uci === found.uci));
    const row = (move) => h("li", { class: found && move.uci === found.uci ? "is-yours" : null },
      h("strong", { "aria-label": L().Coach ? L().Coach.speakSan(move.san, lang()) : null }, san(move.san)),
      move.name ? h("span", null, display(move.name)) : null);
    return h("section", { class: "book-moves" },
      h("h3", { class: "book-h3" }, t("book.moves.title")),
      h("ul", null, rows.slice(0, MOVES_SHOWN).map(row)),
      rows.length > MOVES_SHOWN ? h("details", null, h("summary", null, t("book.moves.all", { n: rows.length })), h("ul", null, rows.slice(MOVES_SHOWN).map(row))) : null);
  }

  function outcomeNodes() {
    const { run } = state;
    const item = run.items[run.index];
    const { found, saved } = run.outcome;
    const points = saved ? [saved.xpGained ? t("book.points", { n: saved.xpGained }) : "", saved.bonusXp ? t("book.streak", { n: saved.bonusXp }) : ""].filter(Boolean).join(" · ") : "";
    const last = run.index === run.items.length - 1;
    return [
      h("h2", { class: "practice-done-title", tabindex: "-1" }, found ? t("book.done.right", { san: san(found.san) }) : t("book.done.shown")),
      found ? h("p", { class: "book-weak", role: "status" }, weakText(item, found)) : null,
      points ? h("p", { class: "practice-points" }, points) : null,
      h("div", { class: "practice-actions" },
        button("primary", t(last ? "book.finish" : "book.next"), "arrow-right", nextPosition),
        button("secondary", t("book.theory"), "lightbulb", () => L().Screens.theory.find(item.name, item.color))),
      playedNode(item),
      movesNode(item, found),
      h("p", { class: "book-note" }, t("book.note")),
      saved ? h("p", { class: "book-note" }, t(saved.wasDue || !found ? "book.comesBack" : "book.early", { when: whenText(saved.due) })) : null,
    ];
  }

  // Built once per position; paint() changes only what moves, so the focus stays on the board.
  function positionNode() {
    const { run } = state;
    const item = run.items[run.index];
    const name = display(item.name);
    if (run.board) run.board.destroy();
    run.board = L().PracticeBoard.create({
      color: item.color,
      attrs: { "data-position": item.id },
      back: { label: t("book.back"), onClick: closeRun },
      title: name,
      mode: `${t("book.progress", { n: run.index + 1, total: run.items.length })} · ${t(`book.color.${item.color}`)}`,
      label: t("book.board", { name }),
      onMove: play,
    });
    run.reveal = button("secondary", t("book.reveal"), "eye", () => finishPosition(null, false));
    run.board.refs.panel.appendChild(run.reveal);
    run.board.refs.moves.textContent = L().Theory.movesText(item.sans, lang());
    run.board.refs.count.hidden = true;
    return run.board.el;
  }

  function paint() {
    const { run } = state;
    const item = run.items[run.index];
    const { board, outcome } = run;
    const { Chess, sanToMove } = L().chess;
    const chess = new Chess(item.fen);
    const ends = (move) => ({ from: Chess.indexToSquare(move.from), to: Chess.indexToSquare(move.to) });
    let lastMove = null;
    if (item.sans.length) {
      const before = new Chess();
      item.sans.forEach((one) => {
        const move = sanToMove(one, before);
        lastMove = ends(move);
        before.makeMove(move);
      });
    }
    let arrows = [];
    if (outcome && outcome.found) {
      const move = sanToMove(outcome.found.san, chess);
      lastMove = ends(move);
      chess.makeMove(move);
    } else if (outcome) {
      arrows = bookMoves(item).slice(0, ARROWS).map((move) => ends(sanToMove(move.san, chess)));
    }
    board.paint({ fen: chess.fen(), yours: !outcome, lastMove, arrows });
    board.say(run.message(), run.tone);
    board.refs.message.hidden = Boolean(outcome);
    if (outcome) {
      clear(board.refs.panel);
      outcomeNodes().filter(Boolean).forEach((node) => board.refs.panel.appendChild(node));
    }
  }

  function endNode() {
    const { run } = state;
    const more = queueOf(positionsOf(run.scope), reviews(), Date.now()).pending.length > 0;
    return h("div", { class: "book-end" },
      h("h1", { class: "screen-title", "data-screen-title": "", tabindex: "-1" }, t("book.end.title", { n: run.remembered, total: run.items.length })),
      run.points ? h("p", { class: "practice-points" }, t("book.end.points", { n: run.points })) : null,
      h("div", { class: "practice-actions" },
        more ? button("primary", t("book.end.more"), "play", () => openRun(run.scope)) : null,
        button(more ? "secondary" : "primary", t("book.back"), null, closeRun)));
  }

  // ---------- Painting and focus ----------

  function focusTitle() {
    const title = state.container.querySelector("[data-screen-title]");
    if (title) title.focus({ preventScroll: true });
  }

  function focusKey(key) {
    const node = Array.from(state.container.querySelectorAll("[data-fkey]")).find((one) => one.getAttribute("data-fkey") === key);
    if (node) node.focus({ preventScroll: true });
    return node || null;
  }

  function focusReturn() {
    const node = focusKey(state.returnTo);
    if (!node) focusTitle();
    else if (typeof node.scrollIntoView === "function") node.scrollIntoView({ block: "center" });
  }

  function render() {
    if (!state.container) return;
    const active = root.document.activeElement;
    const key = active && active.getAttribute && state.container.contains(active) ? active.getAttribute("data-fkey") : null;
    clear(state.container);
    const { run } = state;
    if (run && !run.ended) {
      state.container.appendChild(positionNode());
      run.board.mount();
      paint();
      return;
    }
    state.container.appendChild(run ? endNode() : listNode());
    if (key) focusKey(key);
  }

  const screen = {
    titleKey: "book.title",
    title: "book.title",
    mount(container) {
      if (state.container === container) return;
      state.container = container;
      render();
      state.offs.push(L().bus.on("language:changed", render));
      state.offs.push(L().bus.on("profile:changed", () => {
        if (state.visible && !state.run) render();
      }));
    },
    show() {
      state.visible = true;
      state.form = state.form && state.form.busy ? state.form : null;
      endRun();
      void load();
    },
    hide() {
      state.visible = false;
      state.token += 1;
      endRun();
    },
    // Back or Forward inside the screen: null is the list; a practice starts again with what is left to practise.
    async onSub(sub) {
      endRun();
      if (sub && state.status !== "ok") await load();
      if (!state.visible) return;
      if (sub) {
        startRun({ family: String(sub.family || ""), color: sub.color === "b" ? "b" : sub.color === "w" ? "w" : "" });
        return;
      }
      render();
      focusReturn();
    },
    render,
    destroy() {
      screen.hide();
      state.offs.splice(0).forEach((off) => off());
      if (state.container) clear(state.container);
      state.container = null;
      state.status = "idle";
    },
    helpers: { queueOf, playedMoves, variationLabel },
    TEXT,
  };
  return screen;
});
