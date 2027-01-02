// Ludus.Daily: the positions of the daily challenge. Each one is a mistake that a well-known chess streamer made in a fast
// game, where several moves were good. The data is js/data/daily.data.js, written by scripts/build-daily.js (docs/DAILY_DATA.md).
//
//   Ludus.Daily.load()           lazy, idempotent -> Promise<void>; the rest gives null / 0 until then
//   Ludus.Daily.count()          how many positions there are: that many days go by before one comes back
//   Ludus.Daily.position(key)    the Position (docs/ARCHITECTURE.md section 9) of the day "YYYY-MM-DD", the same for everybody
//   Ludus.Daily.byFen(fen)       that position, or null (a notebook card only keeps the FEN)
//
// The list is the calendar: entry 0 is the challenge of FIRST_DAY, entry 1 the one of the next day. New positions go at
// the end, so they change no day until the list has been used up once.
(function (root, factory) {
  const api = factory(root);
  root.Ludus = root.Ludus || {};
  root.Ludus.Daily = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const DATA_PATH = "js/data/daily.data.js";
  const DATA_VERSION = 1;
  const DAY_MS = 86400000;
  const FIRST_DAY = Date.UTC(2027, 0, 1) / DAY_MS;
  // Whoever played against the streamer is not named.
  const OPPONENT = "(rival)";

  let loadPromise = null;

  const L = () => root.Ludus || {};

  function data() {
    const found = L().DailyData;
    return found && found.v === DATA_VERSION && Array.isArray(found.positions) && found.positions.length ? found : null;
  }

  function load() {
    if (data()) return Promise.resolve();
    if (!loadPromise) {
      const inPage = root.document && L().util && typeof L().util.loadScript === "function";
      loadPromise = (inPage ? L().util.loadScript(DATA_PATH) : Promise.resolve().then(() => { require("./data/daily.data.js"); })).then(() => {
        if (!data()) throw new Error("Daily.load: the data file is empty or from another version");
      }).catch((error) => {
        loadPromise = null; // a later call tries again
        throw error;
      });
    }
    return loadPromise;
  }

  const count = () => (data() ? data().positions.length : 0);

  function toPosition([account, year, speed, fen, uci, score, lines]) {
    const { Chess, uciToMove, moveToSan } = L().chess;
    const chess = new Chess(fen);
    const sanOf = (move) => moveToSan(chess, uciToMove(move, chess));
    const evalText = (value) => L().Scoring.formatEval(value, L().i18n.lang());
    const name = data().players[account];
    const reference = lines.map(([value, pv]) => {
      const moves = pv.split(" ");
      return { uci: moves[0], san: sanOf(moves[0]), score: value, pv: moves };
    });
    return {
      id: `daily:${L().util.hashString(fen)}`,
      fen,
      source: "daily",
      meta: {
        players: chess.turn === "w" ? `${name} vs ${OPPONENT}` : `${OPPONENT} vs ${name}`,
        event: `Chess.com, ${speed}`,
        year: String(year),
        moveNumber: Number(fen.split(" ")[5]),
        sideToMove: chess.turn,
      },
      gameMoveUci: uci,
      gameMoveSan: sanOf(uci),
      gameEvalText: evalText(score),
      bestMoveUci: reference[0].uci,
      bestMoveSan: reference[0].san,
      bestEvalText: evalText(reference[0].score),
      lossCp: reference[0].score - score,
      reference: { depth: data().depth, lines: reference, origin: "precomputed" },
      mistake: { name },
      tags: [],
    };
  }

  function position(key) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key));
    if (!data() || !match) return null;
    const day = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS - FIRST_DAY;
    return toPosition(data().positions[((day % count()) + count()) % count()]);
  }

  function byFen(fen) {
    const entry = data() && data().positions.find((item) => item[3] === fen);
    return entry ? toPosition(entry) : null;
  }

  return { DATA_PATH, load, count, position, byFen };
});
