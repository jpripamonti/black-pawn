// Ludus.PracticeBoard: the board of the two parts of "Openings" (js/ui/theory.js and js/ui/book.js) with the words around
// it. It moves pieces and shows; what a move means is up to the screen. Styles: css/practice.css (prefix .practice-).
//
//   const board = Ludus.PracticeBoard.create({
//     color,            "w" | "b", the side at the bottom
//     attrs,            attributes of the root (data-…)
//     back: { label, onClick }, title, mode,      the heading
//     label,            the name of the board for a screen reader
//     onMove(from, to), a legal move the person made
//   });
//   board.el            the root, to put in the page before mount()
//   board.refs          { message, panel, note, count, moves }: the nodes the screen fills
//   board.mount()
//   board.paint({ fen, yours, lastMove, arrows: [{ from, to }] })      yours: the person may move
//   board.say(text, tone)   tone "" | "wrong" | "book"
//   board.feedback(move)    the sound and the vibration of a move just played (after paint)
//   board.destroy()
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.PracticeBoard = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const L = () => root.Ludus || {};
  const h = (...args) => L().util.h(...args);

  function create(options) {
    const { Chess } = L().chess;
    const { color, onMove } = options;
    const square = (index) => Chess.indexToSquare(index);
    let board = null;
    let position = null; // the last paint()
    let chess = null;
    let legal = [];
    let selected = null;

    const squares = h("div", { class: "board" });
    const arrowsEl = h("svg:svg", { class: "board-arrows", "aria-hidden": "true", focusable: "false" });
    const wrap = h("div", { class: "board-wrap practice-board" }, squares, arrowsEl);
    const refs = {
      message: h("p", { class: "practice-say", role: "status" }),
      panel: h("div", { class: "practice-panel" }),
      note: h("p", { class: "practice-note", role: "status" }),
      count: h("p", { class: "practice-count" }),
      moves: h("p", { class: "practice-played" }),
    };
    const el = h("div", Object.assign({ class: "practice" }, options.attrs),
      h("header", { class: "practice-head" },
        h("button", { type: "button", class: "btn btn-ghost practice-back", onclick: options.back.onClick }, L().ui.icon("chevron-left", { size: 18 }), h("span", { class: "btn-label" }, options.back.label)),
        h("h1", { class: "practice-title", "data-screen-title": "", tabindex: "-1" }, options.title),
        h("p", { class: "practice-mode" }, options.mode)),
      h("div", { class: "practice-stage" }, wrap),
      h("div", { class: "practice-aside" }, refs.message, refs.panel, refs.note, refs.count, refs.moves));

    const checkSquare = () => (chess.inCheck(chess.turn) ? square(chess.board.indexOf(chess.turn === "w" ? "K" : "k")) : null);

    function draw() {
      const arrows = position.arrows || [];
      board.render({
        pieces: position.fen, turn: chess.turn, interactive: position.yours, selected,
        targets: selected ? legal.filter((move) => move.from === selected).map((move) => ({ square: move.to, capture: move.capture })) : [],
        lastMove: position.lastMove, check: checkSquare(), hint: position.yours ? arrows[0] || null : null, marks: {},
        arrows: arrows.map((arrow) => Object.assign({ kind: "hint" }, arrow)),
        label: options.label, lang: L().i18n.lang(),
      });
    }

    function onSquare(name) {
      if (!position || !position.yours) return;
      if (selected && legal.some((move) => move.from === selected && move.to === name)) {
        onMove(selected, name);
        return;
      }
      selected = name !== selected && legal.some((move) => move.from === name) ? name : null;
      draw();
    }

    return {
      el,
      refs,
      mount() {
        board = L().Board.create({
          el: squares, arrowsEl, wrapEl: wrap, orientation: color,
          onSquare,
          onMove,
          onCancel: () => {
            selected = null;
            draw();
          },
          describe: (info) => (L().game && L().game.describeSquare ? L().game.describeSquare(info) : info.square),
        });
        board.build(color);
      },
      paint(next) {
        position = next;
        selected = null;
        chess = new Chess(next.fen);
        legal = next.yours ? chess.generateMoves().map((move) => ({ from: square(move.from), to: square(move.to), capture: Boolean(move.capture || move.enPassant) })) : [];
        draw();
      },
      say(text, tone) {
        refs.message.className = `practice-say${tone ? ` is-${tone}` : ""}`;
        if (refs.message.textContent !== text) refs.message.textContent = text;
      },
      feedback(move) {
        L().Board.feedback(L().Board.feedbackKind(move, Boolean(checkSquare())));
      },
      destroy() {
        if (board) board.destroy();
        board = null;
      },
    };
  }

  return { create };
});
