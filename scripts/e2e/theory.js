// Browser end-to-end check of «Aprender teoría» (js/ui/theory.js, js/theory.js, Ludus.Profile.theory), at the size of an
// iPhone (375x812), in both languages, with normal and very large text.
//
// Playwright is NOT a project dependency and this script is not part of `npm test`. Run it by hand:
//
//   node scripts/dev/serve.js 5010 &
//   NODE_PATH=$(npm root -g) node scripts/e2e/theory.js
//
// Environment (all optional):
//   LUDUS_URL         page to test (default http://127.0.0.1:5010/)
//   LUDUS_CHROMIUM    chrome binary if Playwright has none of its own
//   LUDUS_E2E_SHOTS   directory for screenshots (none are saved when unset)
//
// The journey: home -> openings -> learn theory -> an opening -> learn a line with arrows (the first moves by touch, one by keyboard) ->
// the same line without help, with a slip, a move of another opening and a move shown -> tomorrow -> remove and undo -> Back
// and Forward -> search -> a due line on home and in the list -> clean review: points -> offline, from a cold start -> English.
// Fails on any console error, page error, sideways scroll or small button.

"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

let chromium;
try {
  ({ chromium } = require("playwright"));
} catch (error) {
  console.error("Playwright is not installed. Run with NODE_PATH=$(npm root -g) (see the header of this file).");
  process.exit(2);
}

const BASE_URL = process.env.LUDUS_URL || "http://127.0.0.1:5010/";
const SHOT_DIR = process.env.LUDUS_E2E_SHOTS || "";
const SCREEN = "#screen-theory";
const step = (message) => console.log(`  - ${message}`);

async function shot(page, name, options) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.waitForTimeout(250);
  await page.screenshot(Object.assign({ path: path.join(SHOT_DIR, `${name}.png`) }, options || {}));
}

async function fits(page, where) {
  const problems = await page.evaluate((selector) => {
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const out = wide > 1 ? [`scrolls sideways by ${wide}px`] : [];
    document.querySelectorAll(`${selector} button`).forEach((node) => {
      const box = node.getBoundingClientRect();
      if (!box.width) return;
      if (box.height < 43.9) out.push(`"${node.textContent}" is ${box.height}px tall`);
      if (box.right > innerWidth + 1 || box.left < -1) out.push(`"${node.textContent}" leaves the screen`);
      if (node.scrollWidth > node.clientWidth + 1) out.push(`"${node.textContent}" is cut`);
    });
    const opinar = document.querySelector("#app-header [data-feedback-open], header [data-feedback-open], [data-feedback-open]");
    if (!opinar || !opinar.getBoundingClientRect().width) out.push("the feedback button is not on the screen");
    return out;
  }, SCREEN);
  assert.deepStrictEqual(problems, [], where);
}

const say = (page) => page.locator(`${SCREEN} .practice-say`).innerText();
const square = (page, name) => page.locator(`${SCREEN} .square[data-square="${name}"]`);
const waitSay = (page, pattern) => page.waitForFunction(([selector, source]) => {
  const node = document.querySelector(`${selector} .practice-say`);
  return Boolean(node) && new RegExp(source).test(node.textContent);
}, [SCREEN, pattern.source]);

// The person's moves of the line on screen: [{ from, to }], and whether it is their turn.
const plan = (page) => page.evaluate((selector) => {
  const run = document.querySelector(`${selector} .practice`);
  const line = Ludus.Theory.line(run.dataset.line);
  const { Chess, sanToMove } = Ludus.chess;
  const chess = new Chess();
  return line.sans.map((san) => {
    const move = sanToMove(san, chess);
    const out = { side: chess.turn, from: Chess.indexToSquare(move.from), to: Chess.indexToSquare(move.to) };
    chess.makeMove(move);
    return out;
  });
}, SCREEN);

const yourTurn = (page, ply) => page.waitForFunction(([selector, from]) => {
  const cell = document.querySelector(`${selector} .square[data-square="${from}"]`);
  return cell && cell.querySelector(".bd-piece:not(.bd-leaving)") && !/^(Juega el rival|The other side is)/.test(document.querySelector(`${selector} .practice-say`).textContent);
}, [SCREEN, ply.from]);

async function move(page, ply) {
  await yourTurn(page, ply);
  await square(page, ply.from).click();
  await square(page, ply.to).click();
}

async function main() {
  const browser = await chromium.launch(process.env.LUDUS_CHROMIUM ? { executablePath: process.env.LUDUS_CHROMIUM } : {});
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "es-AR" });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console.error: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  const ready = () => page.waitForFunction(() => window.Ludus && Ludus.router && Ludus.router.current() === "home" && document.querySelector("#screen-home .home-mode"));

  try {
    console.log("scenario: opening theory");
    await page.goto(BASE_URL);
    await page.waitForFunction(() => window.Ludus && Ludus.router && Ludus.router.current());
    await page.evaluate(() => { Ludus.i18n.setLanguage("es"); Ludus.router.show("home"); });
    await ready();

    // "Ready to use without a connection" covers the top of the screen the first time.
    const toast = page.getByRole("button", { name: "Cerrar" });
    await toast.first().waitFor({ timeout: 15000 }).then(() => toast.first().click(), () => {});

    step("home, the openings, learn theory");
    await page.locator('#screen-home [data-mode="openings"]').click();
    await page.locator('#screen-openings [data-openings="theory"]').click();
    await page.locator(`${SCREEN} .theory-opening`).first().waitFor();
    assert.strictEqual(await page.locator(`${SCREEN} .theory-opening`).count(), 17);
    assert.deepStrictEqual(await page.locator(`${SCREEN} .theory-group h2`).allInnerTexts(), ["Lo que jugás vos", "Contra lo que juega el rival"]);
    assert.match(await page.title(), /Aprender teoría/);
    assert.strictEqual(await page.evaluate(() => location.hash), "#/theory");
    await fits(page, "list");
    await shot(page, "es-2-lista");

    step("an opening opens into its lines; the first one is learned with arrows");
    await page.locator(`${SCREEN} [data-family="Scotch Game"] .theory-opening-head`).click();
    const row = page.locator(`${SCREEN} [data-family="Scotch Game"] .theory-line`).first();
    await row.waitFor();
    assert.ok((await page.locator(`${SCREEN} .theory-opening-about`).innerText()).length > 40, "what the opening is for");
    await fits(page, "lines");
    await shot(page, "es-3-lineas");
    await row.locator("button").first().click();
    await page.locator(`${SCREEN} .practice[data-mode="learn"]`).waitFor();
    const moves = await plan(page);
    const mine = moves.filter((ply) => ply.side === "w");
    assert.strictEqual(await page.locator(`${SCREEN} .bd-arrow`).count(), 1, "the move has its arrow");
    assert.match(await say(page), /flecha: e4/);
    await page.waitForFunction((selector) => document.activeElement && document.activeElement.matches(`${selector} h1`), SCREEN);
    await fits(page, "learn");
    const seen = await page.evaluate((selector) => document.querySelector(`${selector} .board`).getBoundingClientRect().bottom <= innerHeight, SCREEN);
    assert.ok(seen, "the whole board is on the first screen");
    await move(page, mine[0]);
    await yourTurn(page, mine[1]);
    await shot(page, "es-4-aprender");
    await move(page, mine[1]);
    await yourTurn(page, mine[2]);
    assert.ok((await page.locator(`${SCREEN} .practice-note`).innerText()).length > 20, "2.d4 has its reason");
    // One move by keyboard: Enter on the piece, arrows, Enter on its square.
    await yourTurn(page, mine[2]);
    assert.deepStrictEqual([mine[2].from, mine[2].to], ["d2", "d4"]);
    await square(page, "d2").focus();
    for (const key of ["Enter", "ArrowUp", "ArrowUp", "Enter"]) await page.keyboard.press(key);
    for (const ply of mine.slice(3)) await move(page, ply);
    await page.locator(`${SCREEN} .practice-done-title`).waitFor();
    await page.waitForFunction((selector) => document.activeElement && document.activeElement.matches(`${selector} .practice-done-title`), SCREEN);
    await fits(page, "learned");
    assert.ok((await page.locator(`${SCREEN} .practice-plan p`).innerText()).length > 40, "how it goes on");
    assert.ok(await page.locator(`${SCREEN} .practice-plan-hint`).isVisible(), "the plan says it is a guide");
    await shot(page, "es-4b-aprendida");
    assert.strictEqual(await page.evaluate(() => Ludus.Profile.active() && Ludus.Profile.stats().level.xp), 0, "no points for learning");

    step("without help: no arrow, a slip, another opening's move, a move shown");
    await page.locator(`${SCREEN} .practice-panel .btn-primary`).click();
    await page.locator(`${SCREEN} .practice[data-mode="recall"]`).waitFor();
    assert.strictEqual(await page.locator(`${SCREEN} .bd-arrow`).count(), 0);
    assert.ok(!(await page.locator(`${SCREEN} .practice-note`).isVisible()), "no hint while it asks");
    await move(page, { from: "h2", to: "h4" });
    await page.waitForTimeout(50);
    await shot(page, "es-5-sin-ayuda");
    const first = await say(page);
    assert.ok(/no es la jugada|también es teoría/.test(first), first);
    await move(page, mine[0]);
    await yourTurn(page, mine[1]);
    await move(page, { from: "f2", to: "f4" });
    await waitSay(page, /también es teoría \(Gambito de Rey\)/i);
    await fits(page, "another book move");
    await shot(page, "es-6-tambien-teoria");
    await move(page, mine[1]);
    await yourTurn(page, mine[2]);
    await page.locator(`${SCREEN} .practice-panel button`).click();
    assert.strictEqual(await page.locator(`${SCREEN} .bd-arrow`).count(), 1);
    assert.ok(await page.locator(`${SCREEN} .practice-note`).isVisible(), "a move shown says why");
    await shot(page, "es-6b-mostrada");
    for (const ply of mine.slice(2)) await move(page, ply);
    await page.locator(`${SCREEN} .practice-done-title`).waitFor();
    const panel = await page.locator(`${SCREEN} .practice-panel`).innerText();
    assert.ok(/Recordaste \d de 6 jugadas/.test(panel) && /mañana/.test(panel) && /puntos/.test(panel), panel);
    await fits(page, "result");
    await shot(page, "es-7-resultado");

    step("Back returns to the list, Forward to the line; remove and undo");
    await page.goBack();
    await page.locator(`${SCREEN} .theory-mine .theory-line`).waitFor();
    await page.goForward();
    await page.locator(`${SCREEN} .practice`).waitFor();
    await page.locator(`${SCREEN} .practice-back`).click();
    await page.locator(`${SCREEN} .theory-mine .theory-line`).waitFor();
    await page.locator(`${SCREEN} .theory-mine .theory-line button`).last().click();
    await page.waitForFunction(() => Ludus.Profile.theory.counts().total === 0);
    await page.getByRole("button", { name: "Deshacer" }).click();
    await page.locator(`${SCREEN} .theory-mine .theory-line`).waitFor();

    step("search reaches the other lines and keeps the focus while typing");
    await page.locator("#theory-search").click();
    await page.keyboard.type("gambito de rey");
    assert.strictEqual(await page.locator("#theory-search").inputValue(), "gambito de rey");
    assert.match(await page.locator(`${SCREEN} .theory-found`).innerText(), /líneas/);
    await fits(page, "search");
    await shot(page, "es-8-buscar");
    await page.locator("#theory-search").fill("");

    step("a line that is due: on home and in the list; a clean review pays 10 points a move");
    await page.evaluate(() => {
      const id = Ludus.Profile.active().id;
      const key = `ludus.p.${id}.v1`;
      const data = JSON.parse(localStorage.getItem(key));
      data.theory.forEach((entry) => { entry.due = Date.now() - 1000; });
      localStorage.setItem(key, JSON.stringify(data));
    });
    await page.reload();
    await page.waitForFunction(() => window.Ludus && Ludus.router && Ludus.router.current() === "theory");
    await page.locator(`${SCREEN} .theory-due.is-due`).waitFor();
    await page.evaluate(() => Ludus.router.show("home"));
    assert.match(await page.locator('#screen-home [data-mode="openings"]').innerText(), /1 línea para repasar hoy/);
    await page.locator('#screen-home [data-mode="openings"]').scrollIntoViewIfNeeded();
    await shot(page, "es-9-inicio-con-repaso");
    await page.locator('#screen-home [data-mode="openings"]').click();
    assert.match(await page.locator('#screen-openings [data-openings="theory"]').innerText(), /1 línea para repasar hoy/);
    await shot(page, "es-9b-aperturas-con-repaso");
    await page.locator('#screen-openings [data-openings="theory"]').click();
    await shot(page, "es-10-lista-con-repaso");
    await page.locator(`${SCREEN} .theory-due .btn-primary`).click();
    for (const ply of mine) await move(page, ply);
    await page.locator(`${SCREEN} .practice-done-title`).waitFor();
    assert.strictEqual(await page.evaluate(() => Ludus.Profile.theory.list()[0].box), 2);
    assert.match(await page.locator(`${SCREEN} .practice-points`).innerText(), /\+60 puntos/);
    await shot(page, "es-11-recordada");

    step("English, and without a connection from a cold start");
    await page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready.then(() => true));
    await page.waitForTimeout(1500);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.Ludus && Ludus.router && Ludus.router.current() === "theory");
    await page.evaluate(() => Ludus.i18n.setLanguage("en"));
    await page.locator(`${SCREEN} .theory-opening`).first().waitFor();
    await fits(page, "English list");
    await shot(page, "en-1-list");
    await page.locator(`${SCREEN} .theory-side button`).last().click();
    await page.locator(`${SCREEN} [data-family="French Defense"] .theory-opening-head`).click();
    await shot(page, "en-2-lines");
    await page.locator(`${SCREEN} [data-family="French Defense"] .theory-line button`).first().click();
    const black = (await plan(page)).filter((ply) => ply.side === "b");
    await yourTurn(page, black[0]);
    await waitSay(page, /The other side played e4\. Now play e6/);
    await fits(page, "English line");
    await shot(page, "en-3-learn");
    for (const ply of black) await move(page, ply);
    await page.locator(`${SCREEN} .practice-done-title`).waitFor();
    await shot(page, "en-4-learned");
    await context.setOffline(false);
    assert.strictEqual(await page.evaluate(() => Ludus.Openings.displayName("Scotch Game: Meitner Variation", "es")), "Apertura Escocesa: Variante Meitner");

    step("text at 200%");
    await page.evaluate(() => { Ludus.Settings.set("a11y.textScale", 2); });
    for (const language of ["es", "en"]) {
      await page.evaluate((code) => { Ludus.i18n.setLanguage(code); Ludus.router.show("home"); Ludus.router.show("theory"); }, language);
      const head = page.locator(`${SCREEN} .theory-opening-head`).first();
      if ((await head.getAttribute("aria-expanded")) === "false") await head.click();
      await fits(page, `${language} list, large text`);
      await shot(page, `${language}-large-1-list`, { fullPage: true });
      await page.locator(`${SCREEN} .theory-opening .theory-line button`).first().click();
      await page.locator(`${SCREEN} .practice`).waitFor();
      await page.waitForTimeout(700);
      await fits(page, `${language} line, large text`);
      await shot(page, `${language}-large-2-line`);
    }

    step("a wide window: board and words side by side");
    await page.evaluate(() => Ludus.Settings.reset && Ludus.Settings.reset());
    await page.setViewportSize({ width: 1280, height: 860 });
    await fits(page, "desktop");
    await shot(page, "en-desktop");

    if (problems.length) throw new Error(`problems:\n${problems.join("\n")}`);
    console.log("theory: ok");
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
