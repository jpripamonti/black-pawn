// Browser end-to-end check of «Aperturas» (js/ui/openings.js) and its part «Donde me fui del libro» (js/ui/book.js), at the
// size of an iPhone (375x812), with the real Stockfish Worker and the Lichess request intercepted (the network is never touched).
//
// Playwright is NOT a project dependency and this script is not part of `npm test`. Run it by hand:
//
//   node scripts/dev/serve.js 5010 &
//   NODE_PATH=$(npm root -g) node scripts/e2e/openings.js
//
// Environment (all optional):
//   LUDUS_URL         page to test (default http://127.0.0.1:5010/)
//   LUDUS_CHROMIUM    chrome binary if Playwright cannot launch its own
//   LUDUS_E2E_SHOTS   directory for screenshots (none are saved when unset)
//
// The journey: home has one card -> the two options -> no games yet: the download, with its consent -> the list -> a
// position: the move of the game (not in the book), then a book move -> what they played with the engine's verdict, the book
// moves -> practise that opening in theory -> a position with the moves shown -> the end -> reload in a practice's address ->
// Back -> a second account -> English, text at 200%, a wide window. Fails on any console error, page error, failed request,
// sideways scroll, small or cut button.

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

async function launchBrowser() {
  const args = ["--no-sandbox"];
  try {
    return await chromium.launch({ args });
  } catch (firstError) {
    const explicit = process.env.LUDUS_CHROMIUM;
    if (!explicit || !fs.existsSync(explicit)) throw firstError;
    return chromium.launch({ executablePath: explicit, args });
  }
}

function step(message) {
  console.log(`  - ${message}`);
}

async function shot(page, name, options) {
  if (!SHOT_DIR) return;
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot(Object.assign({ path: path.join(SHOT_DIR, `${name}.png`) }, options || {}));
}

// TestUser's games: several openings with both colours, left on different moves by one side or the other. Four copies (different events) so that no
// fallback download is asked for.
function buildPgn() {
  const bodies = [
    ["Rival", "TestUser", "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0"],
    ["TestUser", "Rival", "1. f3 e5 2. g4 Qh4# 0-1"],
    ["TestUser", "Rival", "1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1"],
    ["Rival", "TestUser", "1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0"],
    ["Rival", "TestUser", "1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6 7. f4 Qb6 8. Qd2 Qxb2 9. Rb1 Qa3 1/2-1/2"],
    ["TestUser", "Rival", "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. a3 h6 0-1"],
    ["Rival", "TestUser", "1. e4 e5 2. Nf3 h5 3. Nxe5 1/2-1/2"],
  ];
  const games = [];
  for (let copy = 0; copy < 4; copy += 1) {
    bodies.forEach(([white, black, moves], index) => {
      const result = moves.slice(moves.lastIndexOf(" ") + 1);
      games.push([
        `[Event "E2E ${copy * bodies.length + index + 1}"]`, '[Site "https://lichess.org/e2e"]', `[Date "2026.10.${String(index + 1).padStart(2, "0")}"]`, '[Round "-"]',
        `[White "${white}"]`, `[Black "${black}"]`, `[Result "${result}"]`, '[TimeControl "600+0"]', "", moves, "",
      ].join("\n"));
    });
  }
  return `${games.join("\n")}\n`;
}

const SCREEN = "#screen-book";

async function fits(page, where, selector = SCREEN) {
  const problems = await page.evaluate((root) => {
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    const out = wide > 1 ? [`scrolls sideways by ${wide}px`] : [];
    document.querySelectorAll(`${root} button, ${root} summary, ${root} select, ${root} input`).forEach((node) => {
      const box = node.getBoundingClientRect();
      if (!box.width) return;
      if (box.height < 43.9) out.push(`"${node.textContent}" is ${box.height}px tall`);
      if (box.right > innerWidth + 1 || box.left < -1) out.push(`"${node.textContent}" leaves the screen`);
      if (node.tagName === "BUTTON" && node.scrollWidth > node.clientWidth + 1) out.push(`"${node.textContent}" is cut`);
    });
    const opinar = document.querySelector("[data-feedback-open]");
    if (!opinar || !opinar.getBoundingClientRect().width) out.push("the feedback button is not on the screen");
    return out;
  }, selector);
  assert.deepStrictEqual(problems, [], where);
}

// What the position on the board has: the move played in the game and the book moves, as [from, to].
const here = (page) => page.evaluate(async (root) => {
  const id = document.querySelector(`${root} .practice`).dataset.position;
  const report = await Ludus.game.openingsReport();
  const item = Ludus.Openings.departures(report.games).find((one) => one.id === id);
  const ends = (move) => [move.uci.slice(0, 2), move.uci.slice(2, 4)];
  return { played: ends(item.games[0]), book: Ludus.Openings.continuations(item.fen).map(ends) };
}, SCREEN);

async function move(page, [from, to]) {
  await page.locator(`${SCREEN} .square[data-square="${from}"]`).click();
  await page.locator(`${SCREEN} .square[data-square="${to}"]`).click();
}

const verdicts = (page) => page.waitForFunction((root) => {
  const nodes = Array.from(document.querySelectorAll(`${root} .book-verdict`));
  return nodes.length && nodes.every((node) => !/revisando|checking/.test(node.textContent)) && nodes.map((node) => node.textContent);
}, SCREEN, { timeout: 90000 }).then((handle) => handle.jsonValue());

async function main() {
  const browser = await launchBrowser();
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: "es-AR", serviceWorkers: "block" });
  await context.addInitScript(() => {
    if (window.localStorage.getItem("ludus.firstRun.v1") === null) window.localStorage.setItem("ludus.firstRun.v1", "1");
    if (window.localStorage.getItem("ludus.seen.v1") === null) window.localStorage.setItem("ludus.seen.v1", "1");
  });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console.error: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
  page.on("response", (response) => {
    if (response.status() >= 400) problems.push(`HTTP ${response.status()}: ${response.url()}`);
  });
  let lichessRequests = 0;
  await context.route("https://lichess.org/**", async (route) => {
    lichessRequests += 1;
    await route.fulfill({ status: 200, contentType: "application/x-chess-pgn", body: buildPgn() });
  });
  await context.route("https://api.chess.com/**", (route) => route.abort());
  const at = (name) => page.waitForFunction((id) => window.Ludus && Ludus.router && Ludus.router.current() === id, name);

  try {
    console.log("scenario: openings");
    await page.goto(BASE_URL);
    await at("home");
    await page.evaluate(() => Ludus.i18n.setLanguage("es"));

    step("home has one card for the openings, with two options inside");
    const card = page.locator('#screen-home .home-mode[data-mode="openings"]');
    assert.strictEqual(await page.locator('#screen-home .home-mode[data-mode="theory"]').count(), 0);
    assert.match(await card.innerText(), /^Aperturas/);
    await card.scrollIntoViewIfNeeded();
    await shot(page, "es-01-inicio");
    await card.click();
    await at("openings");
    assert.deepStrictEqual(await page.locator("#screen-openings .openings-option-title").allInnerTexts(), ["Aprender teoría", "Donde me fui del libro", "Duelo de aperturas"]);
    await fits(page, "the two options", "#screen-openings");
    await shot(page, "es-02-aperturas");

    step("no games yet: the download is right there, with its consent");
    await page.locator('#screen-openings [data-openings="book"]').click();
    await page.locator(`${SCREEN} .book-empty`).waitFor();
    assert.match(await page.title(), /Donde me fui del libro/);
    await fits(page, "no games");
    await shot(page, "es-03-sin-partidas");
    await page.locator("#book-form-user").fill("TestUser");
    await page.locator("#book-form-user").press("Enter");
    await page.locator("#consent-overlay-accept").click();
    await page.locator(`${SCREEN} .book-card`).first().waitFor({ timeout: 30000 });
    assert.strictEqual(await page.evaluate(() => Ludus.router.current()), "book", "the download does not leave the screen");
    assert.ok(lichessRequests >= 1, "the games came from the (intercepted) provider request");

    step("the list: by colour and opening");
    const cards = await page.locator(`${SCREEN} .book-card`).evaluateAll((nodes) => nodes.map((node) => `${node.dataset.color}|${node.dataset.family}`));
    assert.ok(cards.includes("b|Sicilian Defense") && cards.some((c) => c.startsWith("w|")), cards.join(", "));
    const summary = await page.locator(`${SCREEN} .book-summary`).innerText();
    assert.ok(/Te fuiste del libro en \d+ de 28 partidas/.test(summary) && /TestUser/.test(summary), summary);
    await fits(page, "the list");
    await shot(page, "es-04-lista");
    await shot(page, "es-04-lista-entera", { fullPage: true });

    step("a position: the move of the game is not in the book; a book move is right");
    await page.locator(`${SCREEN} [data-fkey="train-all"]`).click();
    await page.locator(`${SCREEN} .practice`).waitFor();
    await page.waitForFunction((root) => document.activeElement && document.activeElement.matches(`${root} h1`), SCREEN);
    assert.ok(await page.evaluate((root) => document.querySelector(`${root} .board`).getBoundingClientRect().bottom <= innerHeight, SCREEN), "the whole board is on the first screen");
    await fits(page, "a position");
    await shot(page, "es-05-posicion");
    const first = await here(page);
    await move(page, first.played);
    assert.match(await page.locator(`${SCREEN} .practice-say`).innerText(), /es lo que jugaste en la partida/);
    await shot(page, "es-06-lo-que-jugue");
    // 1.e4 e5 2.Nf3 h5 (first: the shortest of the ones repeated most): 2...f6 has a name and is weak.
    assert.deepStrictEqual(first.played, ["h7", "h5"]);
    assert.ok(first.book.some((ends) => ends.join() === "f7,f6"));
    await move(page, ["f7", "f6"]);
    await page.waitForFunction((root) => document.activeElement && document.activeElement.matches(`${root} .practice-done-title`), SCREEN);
    assert.match(await page.locator(`${SCREEN} .practice-done-title`).innerText(), /^Sí: .* está en el libro/, "any book move counts, not only the first of the list");
    const words = await verdicts(page);
    assert.ok(words.every((text) => /^Para el motor/.test(text)), words.join(" | "));
    assert.strictEqual(await page.locator(`${SCREEN} .practice-points`).count(), 0, "not at the first try: no points");
    await page.waitForFunction((root) => /floja/.test(document.querySelector(`${root} .book-weak`).textContent), SCREEN, { timeout: 90000 });
    await fits(page, "after the answer");
    await shot(page, "es-07-respuesta");
    await shot(page, "es-07-respuesta-entera", { fullPage: true });

    step("practise that opening in theory, and Back");
    const name = await page.locator(`${SCREEN} .practice-title`).innerText();
    await page.locator(`${SCREEN} .practice-actions .btn-secondary`).click();
    await at("theory");
    await page.locator("#screen-theory .theory-line").first().waitFor();
    assert.strictEqual(await page.locator("#theory-search").inputValue(), name.slice(0, 80));
    await shot(page, "es-08-a-la-teoria");
    await page.goBack();
    await at("book");

    step("the rest of the practice: right at the first try pays 10 points; the moves can be shown");
    await page.locator(`${SCREEN} .book-list, ${SCREEN} .practice`).first().waitFor();
    if (await page.locator(`${SCREEN} .practice`).count() === 0) await page.locator(`${SCREEN} [data-fkey="train-all"]`).click();
    await page.locator(`${SCREEN} .practice`).waitFor();
    assert.notStrictEqual((await here(page)).played.join(), first.played.join(), "a position done today does not come again");
    await move(page, (await here(page)).book[0]);
    assert.match(await page.locator(`${SCREEN} .practice-points`).innerText(), /\+10 puntos/);
    let shown = false;
    for (let guard = 0; guard < 12 && (await page.locator(`${SCREEN} .practice`).count()); guard += 1) {
      await page.locator(`${SCREEN} .practice-actions .btn-primary`).click();
      const reveal = page.locator(`${SCREEN} .practice-panel > .btn-secondary`);
      if (!(await page.locator(`${SCREEN} .practice`).count())) break;
      await reveal.click();
      assert.ok((await page.locator(`${SCREEN} .bd-arrow`).count()) >= 1, "the book moves have arrows");
      if (!shown) await shot(page, "es-09-mostradas");
      shown = true;
    }
    assert.ok(shown, "more than one position is left");
    await page.locator(`${SCREEN} .book-end`).waitFor();
    assert.match(await page.locator(`${SCREEN} .book-end h1`).innerText(), /Encontraste 1 de \d+ a la primera/);
    await fits(page, "the end");
    await shot(page, "es-10-final");
    await page.locator(`${SCREEN} .book-end .btn`).last().click();
    await page.locator(`${SCREEN} .book-pending`).waitFor();
    assert.match(await page.locator(`${SCREEN} .book-pending`).innerText(), /Ya practicaste todas/);

    step("the address still opens each screen, the old one the two options");
    for (const [hash, id] of [["#/openings", "openings"], ["#/book", "book"]]) {
      await page.evaluate((to) => { window.location.hash = to; }, hash);
      await at(id);
    }

    step("one account: no selector; a second saved account (Chess.com) adds it");
    await page.locator(`${SCREEN} .book-card`).first().waitFor();
    assert.strictEqual(await page.locator(`${SCREEN} .book-account`).count(), 0);
    await page.evaluate(async () => {
      const text = STATE.remotePgnSources[0].text;
      await writeCachedRemotePgn("chesscom|testuser|e2e", { provider: "chesscom", username: "TestUser", text, games: 28 });
      Ludus.router.show("home");
      Ludus.router.show("book");
    });
    await page.locator("#book-account").selectOption("chesscom|testuser");
    await page.waitForFunction((root) => /Chess\.com/.test((document.querySelector(`${root} .book-source`) || {}).textContent || ""), SCREEN);
    await fits(page, "two accounts");

    for (const large of [false, true]) {
      step(large ? "text at 200%" : "English");
      for (const language of large ? ["es", "en"] : ["en"]) {
        const tag = `${language}-${large ? "large-" : ""}`;
        await page.evaluate(([code, big]) => {
          if (big) Ludus.Settings.set("a11y.textScale", 2);
          Ludus.i18n.setLanguage(code);
          Ludus.router.show("home");
        }, [language, large]);
        await page.locator('#screen-home .home-mode[data-mode="openings"]').scrollIntoViewIfNeeded();
        await shot(page, `${tag}01-home`);
        await page.locator('#screen-home .home-mode[data-mode="openings"]').click();
        await at("openings");
        await fits(page, `${tag}options`, "#screen-openings");
        await shot(page, `${tag}02-openings`);
        await page.locator('#screen-openings [data-openings="book"]').click();
        await page.locator(`${SCREEN} .book-card`).first().waitFor();
        await fits(page, `${tag}list`);
        await shot(page, `${tag}04-list`);
        await page.locator(`${SCREEN} .book-card button`).first().click();
        await page.locator(`${SCREEN} .practice`).waitFor();
        await fits(page, `${tag}position`);
        await shot(page, `${tag}05-position`);
        const at1 = await here(page);
        await move(page, at1.book[0]);
        const said = await verdicts(page);
        if (language === "en") assert.ok(said.every((text) => /^For the engine/.test(text)), said.join(" | "));
        await fits(page, `${tag}answer`);
        await shot(page, `${tag}07-answer`, { fullPage: true });
      }
    }

    step("a wide window");
    await page.evaluate(() => { Ludus.Settings.reset(); Ludus.i18n.setLanguage("en"); });
    await page.setViewportSize({ width: 1280, height: 860 });
    await page.evaluate(() => { Ludus.router.show("home"); Ludus.router.show("book"); });
    await page.locator(`${SCREEN} .book-card`).first().waitFor();
    await fits(page, "wide list");
    await shot(page, "en-wide-list");
    await page.locator(`${SCREEN} [data-fkey="train-all"]`).click();
    await page.locator(`${SCREEN} .practice`).waitFor();
    await move(page, (await here(page)).book[0]);
    await verdicts(page);
    await fits(page, "wide answer");
    await shot(page, "en-wide-answer");

    if (problems.length) throw new Error(`problems:\n${problems.join("\n")}`);
    console.log("openings: ok");
  } finally {
    await context.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
