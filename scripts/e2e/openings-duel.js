// Browser end-to-end check of the duel of openings, at the size of an iPhone (375x812): openings -> the duel dialog with
// "Openings" chosen -> five positions with the real engine: a theory move is worth 10 for whoever plays it, another move is
// scored by the engine, the idea of the theory is told -> the summary -> a rematch with other positions.
//
//   node scripts/dev/serve.js 5010 &
//   NODE_PATH=$(npm root -g) node scripts/e2e/openings-duel.js
//
// Environment (all optional): LUDUS_URL, LUDUS_CHROMIUM, LUDUS_LANG (es), LUDUS_WIDTH (375), LUDUS_E2E_SHOTS (directory for screenshots).
"use strict";

const assert = require("assert");
const path = require("path");
const { chromium } = require("playwright");

const LANG = process.env.LUDUS_LANG || "es";
const SHOTS = process.env.LUDUS_E2E_SHOTS || "";

async function main() {
  const browser = await chromium.launch(process.env.LUDUS_CHROMIUM ? { executablePath: process.env.LUDUS_CHROMIUM } : {});
  const page = await (await browser.newContext({ viewport: { width: Number(process.env.LUDUS_WIDTH) || 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage();
  const problems = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("pageerror", (error) => problems.push(error.message));
  const shot = async (name) => {
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(wide <= 1, `${name} scrolls sideways by ${wide}px`);
    if (!SHOTS) return;
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOTS, `duel-${LANG}-${name}.png`) });
  };
  const uncover = async () => {
    await page.waitForFunction(() => document.querySelector('[data-phase="handoff"]'));
    await page.locator("#handoff-overlay").click();
    await page.waitForFunction(() => document.querySelector('[data-phase="thinking"]'));
  };
  const play = async (uci) => {
    await page.locator(`#board .square[data-square="${uci.slice(0, 2)}"]`).click();
    await page.locator(`#board .square[data-square="${uci.slice(2, 4)}"]`).click();
    const confirm = page.locator("#confirm-btn");
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
  };
  try {
    await page.goto(process.env.LUDUS_URL || "http://127.0.0.1:5010/");
    await page.waitForFunction(() => window.Ludus && Ludus.router && Ludus.router.current());
    await page.evaluate(async (lang) => {
      await Ludus.i18n.setLanguage(lang);
      Ludus.Settings.set("clock.mode", "untimed");
      Ludus.router.show("openings");
    }, LANG);
    await page.locator('#screen-openings [data-openings="duel"]').waitFor();
    await shot("1-openings");
    await page.locator('#screen-openings [data-openings="duel"]').click();
    assert.strictEqual(await page.locator('.modal input[value="openings"]').isChecked(), true);
    await page.locator('.modal input[value="5"]').check({ force: true });
    await shot("2-dialog");
    await page.locator(".modal .btn-primary").click();
    await page.waitForFunction(() => STATE.session && STATE.session.kind === "openings" && STATE.positions.length === 5);
    const first = await page.evaluate(() => STATE.positions.map((position) => position.id));
    for (let round = 0; round < 5; round += 1) {
      const { theory, other } = await page.evaluate(() => {
        const position = STATE.positions[STATE.index];
        const chess = new Ludus.chess.Chess(position.fen);
        const square = Ludus.chess.Chess.indexToSquare;
        const legal = chess.generateMoves().filter((move) => !move.promotion).map((move) => square(move.from) + square(move.to));
        return { theory: position.gameMoveUci, other: legal.find((uci) => /^[ah]/.test(uci) && !position.theory.ucis.includes(uci)) || legal.find((uci) => !position.theory.ucis.includes(uci)) };
      });
      await uncover();
      if (round === 0) await shot("3-thinking");
      const starter = await page.evaluate(() => STATE.duel.currentPlayer);
      if (round === 0) { // the hint is about the theory move, not the engine's, and costs 30%
        await page.locator("#hint-btn").click();
        assert.strictEqual(await page.evaluate(() => STATE.hint.uci), theory);
      }
      await play(starter === 0 ? theory : other);
      await uncover();
      await play(starter === 0 ? other : theory);
      await page.waitForFunction(() => STATE.resultView.visible && STATE.resultView.context && STATE.resultView.context.answers, null, { timeout: 60000 });
      const answers = await page.evaluate(() => STATE.resultView.context.answers.map((answer) => ({ uci: answer.uci, points: answer.assessment.points, accepted: answer.assessment.accepted })));
      const right = answers.find((answer) => answer.uci === theory);
      const wrong = answers.find((answer) => answer.uci === other);
      assert.deepStrictEqual([right.points, right.accepted, wrong.accepted], [round === 0 ? 7 : 10, true, false]);
      assert.ok(wrong.points <= 5, `another move earns at most half: ${wrong.points}`);
      console.log(`  - position ${round + 1}: theory ${right.points}, another move ${wrong.points}`);
      assert.ok(await page.locator(".co-quote").count(), "the idea of the theory is told");
      await shot(`4-result-${round + 1}`);
      if (round === 0) {
        await page.locator(".co-compare").scrollIntoViewIfNeeded();
        await shot("5-compare");
      }
      await page.locator("#next-btn").click();
    }
    await page.locator(".co-sum-duelist").first().waitFor();
    await shot("6-summary");
    await page.evaluate(() => replaySession());
    await page.waitForFunction((ids) => STATE.session.kind === "openings" && !STATE.session.completed && STATE.positions.length === 5 && STATE.positions.every((position) => !ids.includes(position.id)), first);
    assert.deepStrictEqual(problems, []);
    console.log(`openings duel (${LANG}): ok`);
  } catch (error) {
    await shot("error").catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
