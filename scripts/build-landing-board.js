// Draws assets/landing/board.svg, the diagram of the landing page: a mistake by ReyEnigma (2026, in data/daily/positions.json): 32.Qe4+,
// where the rook on h4 can take the queen, with the move and its mark. Usage: node scripts/build-landing-board.js (only when the pieces or the colours change).
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const FEN = "8/1pqb2pk/p6p/3Q4/3N3r/2P2Pb1/PP2R1P1/R5K1";
const S = 45; // the pieces are drawn on a 45 x 45 square
let squares = "";
let pieces = "";
FEN.split("/").forEach((row, y) => {
  let x = 0;
  for (const c of row) {
    if (/\d/.test(c)) { x += Number(c); continue; }
    const file = `${c === c.toUpperCase() ? "w" : "b"}${c.toUpperCase()}.svg`;
    const svg = fs.readFileSync(path.join(ROOT, "assets/pieces/cburnett", file), "utf8").replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, "");
    const inner = svg.slice(svg.indexOf(">", svg.indexOf("<svg")) + 1, svg.lastIndexOf("</svg>")).trim();
    pieces += `<g transform="translate(${x * S} ${y * S})">${inner}</g>`;
    x += 1;
  }
});
for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) if ((x + y) % 2) squares += `M${x * S} ${y * S}h${S}v${S}h-${S}z`;
const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360"><path fill="#fff" d="M0 0h360v360H0z"/><path fill="#b9c5ee" d="${squares}"/>`
  + `<path d="M157.5 157.5L196 196" stroke="#c2301c" stroke-width="8" fill="none"/><path d="M212 212l-9-31-22 22z" fill="#c2301c"/>${pieces}`
  // The mark ("??") sits on the corner of e4, the square the queen goes to.
  + `<g transform="translate(${5 * S - 4} ${4 * S + 4}) scale(.7)"><circle r="19" fill="#c2301c" stroke="#fff" stroke-width="3"/>${[-7, 7].map((x) => `<path d="M${x - 4}-5a4 4 0 1 1 6 3.500q-2 1.200-2 4" stroke="#fff" stroke-width="3" fill="none"/><circle cx="${x}" cy="8" r="2" fill="#fff"/>`).join("")}</g></svg>\n`;
fs.writeFileSync(path.join(ROOT, "assets/landing/board.svg"), out);
