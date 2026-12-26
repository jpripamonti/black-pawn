// Screen "theory" («Teoría de aperturas»): learn opening lines by heart. The person picks a side and an opening of a short
// list (or searches the 3,865 named lines), the app shows each move with an arrow and they repeat it, and then the same line
// comes back without help, further and further apart. It says nothing about ideas or plans: the dataset (CC0) has names and
// moves only. Contract: docs/ARCHITECTURE.md section 19; styles in css/theory.css (prefix .theory-).
//
//   Ludus.Screens.theory.mount(el)   el = #screen-theory. Cheap: the lines are loaded in show().
//   Ludus.Screens.theory.show()      the list. A line being trained is a sub-state of the router ({ line, color, mode }), so
//                                    Back returns to the list and Forward starts that line again.
//   Ludus.Screens.theory.hide()      drops the line on the board and its timers.
//
// Lines and moves: Ludus.Theory (js/theory.js). What is due, boxes and points: Ludus.Profile.theory. Board: Ludus.Board.
// Pure helpers under `helpers`, for scripts/tests/theory.test.js.
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Screens = root.Ludus.Screens || {};
  root.Ludus.Screens.theory = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const L = () => root.Ludus || {};
  const h = (...args) => L().util.h(...args);
  const t = (key, params) => L().i18n.t(key, params);
  const lang = () => L().i18n.lang();
  const icon = (name, size) => L().ui.icon(name, { size: size || 18 });
  const tCount = (key, n, params) => t(n === 1 ? `${key}.one` : key, Object.assign({ n }, params));

  const REPLY_MS = 550; // before the other side's move, so that it is seen
  const SEARCH_MAX = 40;
  const MOVE_POINTS = 10; // THEORY_MOVE_XP of js/profile.js

  // ---------- Text ----------

  const TEXT = {
    es: {
      "theory.title": "Teoría de aperturas",
      "theory.sub": "Elegí una línea, mirá cada jugada y repetila. Después te la preguntamos sin ayuda, cada vez más espaciada, hasta que la sepas de memoria.",
      "theory.loading": "Cargando las aperturas…",
      "theory.error": "No pudimos cargar las aperturas. Probá de nuevo.",
      "theory.retry": "Probar de nuevo",
      "theory.due": "Tenés {n} líneas para repasar hoy.",
      "theory.due.one": "Tenés 1 línea para repasar hoy.",
      "theory.due.none": "No tenés nada para repasar hoy. La próxima línea vuelve {when}.",
      "theory.due.start": "Repasar",
      "theory.side": "¿Con qué piezas?",
      "theory.side.w": "Con blancas",
      "theory.side.b": "Con negras",
      "theory.search": "Buscar otra apertura",
      "theory.search.hint": "Hay {n} líneas con nombre. Por ejemplo: gambito de rey.",
      "theory.search.none": "Ninguna línea tiene ese nombre.",
      "theory.search.found": "{n} líneas",
      "theory.search.found.one": "1 línea",
      "theory.search.more": "Mostramos {shown} de {n} líneas. Escribí algo más para encontrar la tuya.",
      "theory.pick": "Elegí una apertura",
      "theory.lines": "{n} líneas",
      "theory.lines.one": "1 línea",
      "theory.known": "{n} en tus repasos",
      "theory.main": "Línea principal",
      "theory.learn": "Aprender",
      "theory.learn.aria": "Aprender {name}",
      "theory.again": "Ver con flechas",
      "theory.again.aria": "Ver con flechas {name}",
      "theory.review": "Repasar",
      "theory.review.aria": "Repasar {name}",
      "theory.practise": "Practicar",
      "theory.practise.aria": "Practicar {name}",
      "theory.status.due": "Para repasar hoy",
      "theory.status.later": "Vuelve {when}",
      "theory.when.today": "hoy",
      "theory.when.tomorrow": "mañana",
      "theory.when.days": "en {n} días",
      "theory.mine": "Tus líneas",
      "theory.remove": "Quitar",
      "theory.remove.aria": "Quitar {name} de tus repasos",
      "theory.removed": "La línea ya no vuelve en tus repasos.",
      "theory.undo": "Deshacer",
      "theory.storage": "No se pudo guardar en este dispositivo.",
      "theory.back": "Volver a la lista",
      "theory.mode.learn": "Aprender, con flechas",
      "theory.mode.recall": "Sin ayuda",
      "theory.board": "Tablero: {name}",
      "theory.say.start": "Te toca: hacé la primera jugada.",
      "theory.say.learn": "Hacé la jugada de la flecha: {san}.",
      "theory.say.wait": "Juega el rival…",
      "theory.say.turn": "El rival jugó {san}. Te toca.",
      "theory.say.turnLearn": "El rival jugó {san}. Ahora hacé {next}.",
      "theory.say.wrong": "{san} no es la jugada de esta línea. Probá otra vez.",
      "theory.say.wrongShown": "{san} no es la jugada de esta línea. Es {next}: seguí la flecha.",
      "theory.say.shown": "La jugada es {next}: seguí la flecha.",
      "theory.say.book": "{san} también es teoría ({name}), pero esta línea sigue con otra jugada. Buscala.",
      "theory.say.bookOther": "{san} también es teoría, pero esta línea sigue con otra jugada. Buscala.",
      "theory.reveal": "Mostrar la jugada",
      "theory.moves": "Jugadas",
      "theory.moves.count": "Jugada {n} de {total}",
      "theory.done.learn": "Ya viste toda la línea",
      "theory.done.learnBody": "Ahora hacela sin flechas.",
      "theory.done.learnPoints": "Cada jugada que recuerdes suma {n} puntos.",
      "theory.done.clean": "¡La recordaste entera!",
      "theory.done.partial": "Recordaste {n} de {own} jugadas",
      "theory.done.next": "Esta línea vuelve {when}.",
      "theory.done.early": "Todavía no tocaba repasarla: esta práctica no suma puntos. Vuelve {when}.",
      "theory.points": "+{n} puntos",
      "theory.streak": "+{n} por tu racha",
      "theory.now": "Ahora sin ayuda",
      "theory.next": "Siguiente línea",
      "theory.repeat": "Hacerla otra vez",
    },
    en: {
      "theory.title": "Opening theory",
      "theory.sub": "Pick a line, watch each move and repeat it. Then we ask you for it without help, further and further apart, until you know it by heart.",
      "theory.loading": "Loading the openings…",
      "theory.error": "We could not load the openings. Try again.",
      "theory.retry": "Try again",
      "theory.due": "You have {n} lines to review today.",
      "theory.due.one": "You have 1 line to review today.",
      "theory.due.none": "You have nothing to review today. The next line comes back {when}.",
      "theory.due.start": "Review",
      "theory.side": "Which pieces?",
      "theory.side.w": "With White",
      "theory.side.b": "With Black",
      "theory.search": "Find another opening",
      "theory.search.hint": "There are {n} named lines. For example: king's gambit.",
      "theory.search.none": "No line has that name.",
      "theory.search.found": "{n} lines",
      "theory.search.found.one": "1 line",
      "theory.search.more": "Showing {shown} of {n} lines. Type more to find yours.",
      "theory.pick": "Pick an opening",
      "theory.lines": "{n} lines",
      "theory.lines.one": "1 line",
      "theory.known": "{n} in your reviews",
      "theory.main": "Main line",
      "theory.learn": "Learn",
      "theory.learn.aria": "Learn {name}",
      "theory.again": "Watch with arrows",
      "theory.again.aria": "Watch {name} with arrows",
      "theory.review": "Review",
      "theory.review.aria": "Review {name}",
      "theory.practise": "Practice",
      "theory.practise.aria": "Practice {name}",
      "theory.status.due": "To review today",
      "theory.status.later": "Comes back {when}",
      "theory.when.today": "today",
      "theory.when.tomorrow": "tomorrow",
      "theory.when.days": "in {n} days",
      "theory.mine": "Your lines",
      "theory.remove": "Remove",
      "theory.remove.aria": "Remove {name} from your reviews",
      "theory.removed": "The line will not come back in your reviews.",
      "theory.undo": "Undo",
      "theory.storage": "It could not be saved on this device.",
      "theory.back": "Back to the list",
      "theory.mode.learn": "Learn, with arrows",
      "theory.mode.recall": "Without help",
      "theory.board": "Board: {name}",
      "theory.say.start": "Your turn: play the first move.",
      "theory.say.learn": "Play the move of the arrow: {san}.",
      "theory.say.wait": "The other side is playing…",
      "theory.say.turn": "The other side played {san}. Your turn.",
      "theory.say.turnLearn": "The other side played {san}. Now play {next}.",
      "theory.say.wrong": "{san} is not the move of this line. Try again.",
      "theory.say.wrongShown": "{san} is not the move of this line. It is {next}: follow the arrow.",
      "theory.say.shown": "The move is {next}: follow the arrow.",
      "theory.say.book": "{san} is theory too ({name}), but this line goes on with another move. Find it.",
      "theory.say.bookOther": "{san} is theory too, but this line goes on with another move. Find it.",
      "theory.reveal": "Show the move",
      "theory.moves": "Moves",
      "theory.moves.count": "Move {n} of {total}",
      "theory.done.learn": "You have seen the whole line",
      "theory.done.learnBody": "Now play it without arrows.",
      "theory.done.learnPoints": "Each move you remember is worth {n} points.",
      "theory.done.clean": "You remembered all of it!",
      "theory.done.partial": "You remembered {n} of {own} moves",
      "theory.done.next": "This line comes back {when}.",
      "theory.done.early": "It was not due yet: this practice pays no points. It comes back {when}.",
      "theory.points": "+{n} points",
      "theory.streak": "+{n} for your streak",
      "theory.now": "Now without help",
      "theory.next": "Next line",
      "theory.repeat": "Play it again",
    },
  };
  if (L().i18n) L().i18n.register(TEXT);

  // ---------- Pure helpers ----------

  // Calendar days from now to `due`, in the person's time zone; 0 when it is due already.
  function daysUntil(due, now) {
    const day = (ts) => {
      const date = new Date(ts);
      return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
    };
    return due <= now ? 0 : day(due) - day(now);
  }

  function whenText(due, now) {
    const days = daysUntil(due, now);
    return days <= 0 ? t("theory.when.today") : days === 1 ? t("theory.when.tomorrow") : t("theory.when.days", { n: days });
  }

  // ---------- State ----------

  const state = {
    container: null, visible: false, status: "idle", token: 0,
    color: "w", query: "", open: "",
    run: null, // { line, color, mode, game, selected, message, tone, board, refs, timer, outcome }
    returnTo: "", offs: [],
  };

  const store = () => L().Profile.theory;
  const theory = () => L().Theory;
  const display = (name) => L().Openings.displayName(name, lang());
  const san = (text) => L().chess.localizeSan(text, lang());

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function savedLine(line, color) {
    return store().list().find((entry) => entry.lineId === line.id && entry.color === color) || null;
  }

  // The saved lines that this version of the data still has.
  function savedLines() {
    return store().list().map((entry) => ({ entry, line: theory().line(entry.lineId) })).filter((item) => item.line);
  }

  const dueLines = () => savedLines().filter(({ entry }) => entry.due <= Date.now());

  async function load() {
    const token = (state.token += 1);
    if (theory().isLoaded()) {
      state.status = "ok";
      return;
    }
    state.status = "loading";
    render();
    try {
      await theory().load();
      if (token !== state.token) return;
      state.status = "ok";
    } catch (error) {
      if (token !== state.token) return;
      root.console.error("[Ludus.theory] the lines could not be loaded", error);
      state.status = "error";
    }
    render();
  }

  // ---------- The list ----------

  const button = (kind, label, iconName, onclick, attrs) => h("button", Object.assign({ type: "button", class: `btn btn-${kind}`, onclick }, attrs),
    iconName ? icon(iconName) : null, h("span", { class: "btn-label" }, label));

  // One line: what it is, its moves, when it comes back and what can be done with it. `full`: the name with its opening.
  function lineRow(line, color, options) {
    const { full, removable, area } = options;
    const entry = savedLine(line, color);
    const due = Boolean(entry) && entry.due <= Date.now();
    const name = display(line.name);
    const short = full ? name : name.includes(":") ? name.slice(name.indexOf(":") + 1).trim() : t("theory.main");
    const key = `${area}-${color}-${line.id}`;
    const act = (kind, text, mode, iconName) => {
      const fkey = `${key}-${mode}`;
      return button(kind, t(`theory.${text}`), iconName, () => openRun(line, color, mode, fkey), { "data-fkey": fkey, "aria-label": t(`theory.${text}.aria`, { name }) });
    };
    return h("li", { class: "theory-line", "data-line": line.id, "data-color": color },
      h("div", { class: "theory-line-text" },
        h("h3", { class: "theory-line-name" }, short),
        h("p", { class: "theory-line-moves" }, theory().movesText(line.sans, lang())),
        entry || removable ? h("p", { class: `theory-line-status${due ? " is-due" : ""}` },
          removable ? `${t(`theory.side.${color}`)}. ` : "",
          due ? t("theory.status.due") : t("theory.status.later", { when: whenText(entry.due, Date.now()) })) : null),
      h("div", { class: "theory-line-actions" },
        entry
          ? [act("secondary", due ? "review" : "practise", "recall", "play"), act("ghost", "again", "learn")]
          : act("secondary", "learn", "learn", "play"),
        removable ? button("ghost", t("theory.remove"), null, () => removeLine(line, color), { "aria-label": t("theory.remove.aria", { name }) }) : null));
  }

  function removeLine(line, color) {
    if (!store().remove(line.id, color)) {
      L().ui.toast(t("theory.storage"), { kind: "error" });
      return;
    }
    focusTitle(state.container);
    L().ui.toast(t("theory.removed"), {
      kind: "info",
      action: { label: t("theory.undo"), onClick: () => store().add(line.id, color) },
    });
  }

  function dueNode() {
    const mine = savedLines();
    if (!mine.length) return null;
    const due = dueLines();
    return h("section", { class: `theory-due${due.length ? " is-due" : ""}`, "data-theory-due": String(due.length) },
      h("p", { class: "theory-due-text" }, due.length ? tCount("theory.due", due.length) : t("theory.due.none", { when: whenText(mine[0].entry.due, Date.now()) })),
      due.length ? button("primary", t("theory.due.start"), "play", () => openRun(due[0].line, due[0].entry.color, "recall", "due"), { "data-fkey": "due" }) : null);
  }

  function sideNode() {
    return h("div", { class: "theory-side" },
      h("p", { class: "field-label", id: "theory-side-label" }, t("theory.side")),
      h("div", { class: "segmented", role: "group", "aria-labelledby": "theory-side-label" }, ["w", "b"].map((color) => h("button", {
        type: "button", "aria-pressed": String(state.color === color), "data-fkey": `side-${color}`,
        onclick: () => {
          state.color = color;
          state.open = "";
          render();
        },
      }, t(`theory.side.${color}`)))));
  }

  function openingNode({ family, color, lines }, index) {
    const open = state.open === family;
    const known = lines.filter((line) => savedLine(line, color)).length;
    const id = `theory-opening-${color}-${index}`;
    return h("li", { class: "theory-opening", "data-family": family },
      h("button", {
        type: "button", class: "theory-opening-head", "aria-expanded": String(open), "aria-controls": id, "data-fkey": `opening-${family}`,
        onclick: () => {
          state.open = open ? "" : family;
          render();
        },
      },
      h("span", { class: "theory-opening-name" }, display(family)),
      h("span", { class: "theory-opening-count" }, [tCount("theory.lines", lines.length), known ? t("theory.known", { n: known }) : ""].filter(Boolean).join(" · ")),
      h("span", { class: "theory-opening-mark", "aria-hidden": "true" }, icon("chevron-down", 20))),
      h("ul", { class: "theory-lines", id, hidden: !open }, open ? lines.map((line) => lineRow(line, color, { area: "pick" })) : null));
  }

  function resultsNodes() {
    if (!state.query.trim()) {
      return [
        h("h2", { class: "theory-h2" }, t("theory.pick")),
        h("ul", { class: "theory-openings" }, theory().featured(state.color).map(openingNode)),
      ];
    }
    const found = theory().search(state.query, state.color, SEARCH_MAX);
    const text = !found.total ? t("theory.search.none")
      : found.total > found.lines.length ? t("theory.search.more", { shown: found.lines.length, n: L().util.formatNumber ? L().util.formatNumber(found.total, lang()) : found.total })
        : tCount("theory.search.found", found.total);
    return [
      h("p", { class: "theory-found", role: "status" }, text),
      h("ul", { class: "theory-lines" }, found.lines.map((line) => lineRow(line, state.color, { full: true, area: "find" }))),
    ];
  }

  function searchNode(results) {
    const input = h("input", {
      id: "theory-search", class: "input", type: "search", autocomplete: "off", spellcheck: "false", enterkeyhint: "search", value: state.query, "data-fkey": "search",
      "aria-describedby": "theory-search-hint",
      oninput: (event) => {
        state.query = event.currentTarget.value.slice(0, 80);
        clear(results);
        resultsNodes().forEach((node) => results.appendChild(node));
      },
    });
    return h("div", { class: "field theory-search" },
      h("label", { for: "theory-search" }, t("theory.search")),
      input,
      h("p", { class: "field-hint", id: "theory-search-hint" }, t("theory.search.hint", { n: theory().count().toLocaleString(lang() === "en" ? "en-US" : "es-AR") })));
  }

  function listNode() {
    const parts = [h("header", { class: "theory-head" },
      h("h1", { class: "screen-title", "data-screen-title": "", tabindex: "-1" }, t("theory.title")),
      h("p", { class: "screen-sub theory-sub" }, t("theory.sub")))];
    if (state.status === "error") {
      parts.push(h("div", { class: "theory-error", role: "alert" }, h("p", null, t("theory.error")), button("secondary", t("theory.retry"), "refresh", () => void load())));
    } else if (state.status !== "ok") {
      parts.push(h("p", { class: "theory-loading", role: "status" }, t("theory.loading")));
    } else {
      const results = h("div", { class: "theory-results" }, resultsNodes());
      const mine = savedLines();
      parts.push(dueNode(), sideNode(), searchNode(results), results,
        mine.length ? h("section", { class: "theory-mine", "aria-labelledby": "theory-mine-title" },
          h("h2", { class: "theory-h2", id: "theory-mine-title" }, t("theory.mine")),
          h("ul", { class: "theory-lines" }, mine.map(({ entry, line }) => lineRow(line, entry.color, { full: true, removable: true, area: "mine" })))) : null);
    }
    return h("div", { class: "theory" }, parts);
  }

  // ---------- One line on the board ----------

  function go(sub, replace) {
    const router = L().router;
    if (!router || router.current() !== "theory") return;
    if (replace) router.replaceSub(sub);
    else router.pushSub(sub);
  }

  function openRun(line, color, mode, from) {
    state.returnTo = from || state.returnTo;
    go({ line: line.id, color, mode }, Boolean(state.run));
    startRun(line, color, mode);
  }

  function closeRun() {
    const router = L().router;
    if (router && router.subDepth() > 0 && router.popSub()) return; // Back: onSub(null) paints the list
    endRun();
    render();
    focusReturn();
  }

  function endRun() {
    if (!state.run) return;
    root.clearTimeout(state.run.timer);
    if (state.run.board) state.run.board.destroy();
    state.run = null;
  }

  function startRun(line, color, mode) {
    endRun();
    state.run = { line, color, mode, game: theory().createRun({ line, color, mode }), selected: null, message: "", tone: "", board: null, refs: {}, timer: null, outcome: null };
    render();
    if (typeof root.scrollTo === "function") root.scrollTo(0, 0);
    focusTitle(state.container);
    ask(null);
  }

  function say(message, tone) {
    state.run.message = message;
    state.run.tone = tone || "";
  }

  // The person's turn (after `reply`, the other side's move), the other side's, or the end.
  function ask(reply) {
    const run = state.run;
    const { game } = run;
    if (game.done()) {
      finish();
      return;
    }
    if (!game.yourTurn()) {
      say(t("theory.say.wait"));
      run.timer = root.setTimeout(() => {
        const played = game.reply();
        feedback(played.move);
        ask(played);
      }, REPLY_MS);
    } else {
      const shown = game.shown();
      if (reply) say(shown ? t("theory.say.turnLearn", { san: san(reply.san), next: san(shown.san) }) : t("theory.say.turn", { san: san(reply.san) }));
      else say(shown ? t("theory.say.learn", { san: san(shown.san) }) : t("theory.say.start"));
    }
    paint();
  }

  function feedback(move) {
    L().Board.feedback(L().Board.feedbackKind(move, Boolean(state.run.game.checkSquare())));
  }

  function play(from, to) {
    const run = state.run;
    const answer = run.game.play(from, to);
    run.selected = null;
    if (answer.kind === "right") {
      feedback(answer.move);
      ask(null);
      return;
    }
    const played = answer.san ? san(answer.san) : "";
    const shown = run.game.shown();
    if (answer.kind === "wrong") say(shown ? t("theory.say.wrongShown", { san: played, next: san(shown.san) }) : t("theory.say.wrong", { san: played }), "wrong");
    if (answer.kind === "book") say(answer.name ? t("theory.say.book", { san: played, name: display(answer.name) }) : t("theory.say.bookOther", { san: played }), "book");
    paint();
  }

  function onSquare(square) {
    const run = state.run;
    if (!run || !run.game.yourTurn()) return;
    const legal = run.game.legal();
    if (run.selected && legal.some((move) => move.from === run.selected && move.to === square)) {
      play(run.selected, square);
      return;
    }
    run.selected = square !== run.selected && legal.some((move) => move.from === square) ? square : null;
    paintBoard();
  }

  function finish() {
    const run = state.run;
    const result = run.game.result();
    const saved = run.mode === "learn" ? store().add(run.line.id, run.color) : store().record(run.line.id, run.color, result);
    run.outcome = { result, saved };
    if (!saved) L().ui.toast(t("theory.storage"), { kind: "error" });
    paint();
    const heading = run.refs.panel.querySelector("h2");
    if (heading) heading.focus({ preventScroll: true });
  }

  function outcomeNodes() {
    const { line, color, mode, outcome } = state.run;
    const { result, saved } = outcome;
    const heading = (text) => h("h2", { class: "theory-done-title", tabindex: "-1" }, text);
    const back = button("ghost", t("theory.back"), null, closeRun);
    if (mode === "learn") {
      const entry = savedLine(line, color);
      return [heading(t("theory.done.learn")), h("p", null, [t("theory.done.learnBody"), entry && entry.due <= Date.now() ? t("theory.done.learnPoints", { n: MOVE_POINTS }) : ""].filter(Boolean).join(" ")),
        h("div", { class: "theory-actions" }, button("primary", t("theory.now"), "play", () => openRun(line, color, "recall")), back)];
    }
    const next = dueLines().find((item) => item.line !== line || item.entry.color !== color);
    const points = saved ? [saved.xpGained ? t("theory.points", { n: saved.xpGained }) : "", saved.bonusXp ? t("theory.streak", { n: saved.bonusXp }) : ""].filter(Boolean).join(" · ") : "";
    return [
      heading(result.clean ? t("theory.done.clean") : t("theory.done.partial", { n: result.remembered, own: result.own })),
      points ? h("p", { class: "theory-points" }, points) : null,
      saved ? h("p", null, t(saved.wasDue || !result.clean ? "theory.done.next" : "theory.done.early", { when: whenText(saved.due, Date.now()) })) : null,
      h("div", { class: "theory-actions" },
        next ? button("primary", t("theory.next"), "arrow-right", () => openRun(next.line, next.entry.color, "recall")) : null,
        result.clean ? null : button(next ? "secondary" : "primary", t("theory.again"), "eye", () => openRun(line, color, "learn")),
        button("secondary", t("theory.repeat"), "refresh", () => openRun(line, color, "recall")),
        back),
    ];
  }

  // Built once per line; paint() changes only what moves, so the focus stays on the board.
  function runNode() {
    const run = state.run;
    const { refs } = run;
    const name = display(run.line.name);
    refs.board = h("div", { class: "board" });
    refs.arrows = h("svg:svg", { class: "board-arrows", "aria-hidden": "true", focusable: "false" });
    refs.wrap = h("div", { class: "board-wrap theory-board" }, refs.board, refs.arrows);
    refs.message = h("p", { class: "theory-say", role: "status" });
    refs.panel = h("div", { class: "theory-panel" });
    refs.moves = h("p", { class: "theory-played" });
    refs.count = h("p", { class: "theory-count" });
    refs.title = t("theory.board", { name });
    return h("div", { class: "theory-run", "data-mode": run.mode, "data-line": run.line.id },
      h("header", { class: "theory-run-head" },
        button("ghost", t("theory.back"), "chevron-left", closeRun, { class: "btn btn-ghost theory-back" }),
        h("h1", { class: "theory-run-title", "data-screen-title": "", tabindex: "-1" }, name),
        h("p", { class: "theory-run-mode" }, `${t(`theory.mode.${run.mode}`)} · ${t(`theory.side.${run.color}`)}`)),
      h("div", { class: "theory-stage" }, refs.wrap),
      h("div", { class: "theory-aside" }, refs.message, refs.panel, refs.count, refs.moves));
  }

  function mountBoard() {
    const run = state.run;
    const { refs } = run;
    run.board = L().Board.create({
      el: refs.board, arrowsEl: refs.arrows, wrapEl: refs.wrap, orientation: run.color,
      onSquare,
      onMove: (from, to) => play(from, to),
      onCancel: () => {
        run.selected = null;
        paintBoard();
      },
      describe: (info) => (L().game && L().game.describeSquare ? L().game.describeSquare(info) : info.square),
    });
    run.board.build(run.color);
  }

  function paintBoard() {
    const run = state.run;
    const { game } = run;
    const shown = game.shown();
    const arrow = shown && { from: shown.from, to: shown.to };
    run.board.render({
      pieces: game.fen(), turn: game.fen().split(" ")[1], interactive: game.yourTurn(), selected: run.selected,
      targets: run.selected ? game.legal().filter((move) => move.from === run.selected).map((move) => ({ square: move.to, capture: move.capture })) : [],
      lastMove: game.lastMove(), check: game.checkSquare(), hint: arrow, marks: {},
      arrows: arrow ? [Object.assign({ kind: "hint" }, arrow)] : [],
      label: run.refs.title, lang: lang(),
    });
  }

  function paint() {
    const run = state.run;
    const { refs, game } = run;
    paintBoard();
    refs.message.className = `theory-say${run.tone ? ` is-${run.tone}` : ""}`;
    refs.message.hidden = Boolean(run.outcome);
    if (refs.message.textContent !== run.message) refs.message.textContent = run.message;
    refs.count.textContent = t("theory.moves.count", { n: Math.min(Math.floor(game.ply() / 2) + 1, Math.ceil(run.line.sans.length / 2)), total: Math.ceil(run.line.sans.length / 2) });
    refs.moves.textContent = theory().movesText(run.line.sans.slice(0, game.ply()), lang());
    if (run.outcome) {
      clear(refs.panel);
      outcomeNodes().filter(Boolean).forEach((node) => refs.panel.appendChild(node));
    } else if (run.mode === "recall") {
      if (!refs.reveal) {
        refs.reveal = button("secondary", t("theory.reveal"), "eye", () => {
          if (!game.yourTurn()) return;
          game.reveal();
          say(t("theory.say.shown", { next: san(game.shown().san) }));
          paint();
        });
        refs.panel.appendChild(refs.reveal);
      }
      // Never `disabled`: the focus of the person who just pressed it would be lost.
      refs.reveal.setAttribute("aria-disabled", String(!game.yourTurn() || Boolean(game.shown())));
    }
  }

  // ---------- Painting and focus ----------

  function focusTitle(node) {
    const title = node && node.querySelector("[data-screen-title]");
    if (title) title.focus({ preventScroll: true });
  }

  // Back from a line: to the button that opened it, or to the title when it is gone.
  function focusReturn() {
    const nodes = Array.from(state.container.querySelectorAll("[data-fkey]"));
    const target = nodes.find((node) => node.getAttribute("data-fkey") === state.returnTo);
    if (target) {
      target.focus();
      if (typeof target.scrollIntoView === "function") target.scrollIntoView({ block: "center" });
    } else focusTitle(state.container);
  }

  function render() {
    if (!state.container) return;
    const active = root.document.activeElement;
    const key = active && active.getAttribute && state.container.contains(active) ? active.getAttribute("data-fkey") : null;
    clear(state.container);
    if (state.run) {
      state.container.appendChild(runNode());
      mountBoard();
      return;
    }
    state.container.appendChild(listNode());
    const again = key && Array.from(state.container.querySelectorAll("[data-fkey]")).find((node) => node.getAttribute("data-fkey") === key);
    if (again) again.focus({ preventScroll: true });
  }

  const screen = {
    titleKey: "theory.title",
    title: "theory.title",
    mount(container) {
      if (state.container === container) return;
      state.container = container;
      render();
      state.offs.push(L().bus.on("language:changed", () => {
        // A line in progress goes on, with its words in the other language.
        if (state.run) {
          const run = state.run;
          if (run.board) run.board.destroy();
          run.refs = {};
          const shown = run.game.shown();
          say(shown ? t("theory.say.learn", { san: san(shown.san) }) : run.game.yourTurn() ? t("theory.say.start") : t("theory.say.wait"));
          if (run.game.yourTurn() && !shown && run.game.lastMove()) say(t("theory.say.turn", { san: san(run.line.sans[run.game.ply() - 1]) }));
          render();
          paint();
        } else render();
      }));
      state.offs.push(L().bus.on("profile:changed", () => {
        if (state.visible && !state.run) render();
      }));
    },
    show() {
      state.visible = true;
      endRun();
      render();
      void load();
      if (state.status === "ok") render();
    },
    hide() {
      state.visible = false;
      state.token += 1;
      endRun();
    },
    // Back or Forward inside the screen: null is the list; a line starts again from its first move.
    async onSub(sub) {
      endRun();
      if (sub && !theory().isLoaded()) await theory().load().catch(() => {});
      if (!state.visible) return;
      const line = sub && theory().line(sub.line);
      if (line) {
        startRun(line, sub.color === "b" ? "b" : "w", sub.mode === "learn" ? "learn" : "recall");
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
    helpers: { daysUntil, whenText },
    TEXT,
  };
  return screen;
});
