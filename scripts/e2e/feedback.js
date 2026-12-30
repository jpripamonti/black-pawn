// Browser check of the feedback button (js/ui/feedback.js) over a timed round, with a stand-in for the iPhone's side: the
// clock stops and the board hides while the sheet is open, and both come back. Run it like the other checks:
//
//   node scripts/dev/serve.js 5010 &
//   NODE_PATH=$(npm root -g) node scripts/e2e/feedback.js
//
// Environment (optional): LUDUS_URL, LUDUS_CHROMIUM (see scripts/e2e/openings.js).

"use strict";

const assert = require("assert");
const { chromium } = require("playwright");

const BASE_URL = process.env.LUDUS_URL || "http://127.0.0.1:5010/";

(async () => {
  const browser = await chromium.launch(process.env.LUDUS_CHROMIUM ? { executablePath: process.env.LUDUS_CHROMIUM } : {});
  try {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 }, locale: "es-AR", serviceWorkers: "block" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      localStorage.setItem("ludus.firstRun.v1", "1"); // the very first session has no clock
      const answer = (value) => () => Promise.resolve(value);
      window.LudusNative = { keepAwake() {}, feedback: { status: answer({ mail: true, version: "1" }), record: answer({}), stop: answer({ seconds: 12 }), play: answer({}), stopPlaying: answer({}), discard: answer({}), removePicture: answer({}), freeze: answer({}), unfreeze: answer({}), takePicture: () => { window.seen = { sheet: getComputedStyle(document.querySelector(".fb-sheet")).visibility, board: getComputedStyle(document.getElementById("board")).visibility }; return Promise.resolve({ picture: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==" }); }, send: (mail) => { window.sentMail = mail; return Promise.resolve({ result: "sent" }); }, onEvent() {} } };
    });
    await page.goto(`${BASE_URL}#/home`);
    await page.waitForFunction(() => window.Ludus && Ludus.router.current() === "home");
    await page.evaluate(() => { Ludus.game.startSession({ kind: "classic", title: "Timed", positions: Ludus.Classics.positions(Ludus.Classics.list()[0].id, { count: 1 }), options: { clock: { mode: "timed", seconds: 90 } } }); });
    await page.waitForFunction(() => /^\d+:\d\d$/.test(document.getElementById("solo-clock-value").textContent) && document.body.classList.contains("playing-mode"), null, { timeout: 30000 });
    const clock = () => page.textContent("#solo-clock-value");
    const board = () => page.evaluate(() => getComputedStyle(document.getElementById("board")).visibility);
    const running = await clock();
    await page.waitForFunction((was) => document.getElementById("solo-clock-value").textContent !== was, running);

    await page.click("#play-header [data-feedback-open]");
    await page.waitForSelector(".fb-record");
    const stopped = await clock();
    assert.strictEqual(await board(), "hidden", "no free look at the position");
    await page.waitForTimeout(2300);
    assert.strictEqual(await clock(), stopped, "the clock waits");

    await page.click(".fb-record");
    await page.waitForFunction(() => /0:01/.test(document.querySelector(".fb-time").textContent));
    await page.fill("#fb-text", "Hola");
    await page.click(".fb-add");
    await page.waitForSelector(".fb-see img");
    assert.deepStrictEqual(await page.evaluate(() => window.seen), { sheet: "hidden", board: "visible" }, "the picture shows the screen, without the sheet");
    assert.strictEqual(await board(), "hidden", "and the board hides again");
    await page.click(".fb-stop");
    await page.waitForFunction(() => !document.querySelector(".fb-sheet"));
    assert.strictEqual(await page.evaluate(() => window.sentMail.audio && window.sentMail.picture && window.sentMail.body.startsWith("Hola")), true);
    assert.strictEqual(await board(), "visible");
    await page.waitForFunction((was) => document.getElementById("solo-clock-value").textContent !== was, stopped);
    assert.deepStrictEqual(errors, []);

    // On the website the email link opens over the page: no "leave site?" in the middle of a session.
    const web = await (await browser.newContext({ locale: "es-AR", serviceWorkers: "block" })).newPage();
    const dialogs = [];
    web.on("dialog", (dialog) => { dialogs.push(dialog.type()); void dialog.accept(); });
    await web.goto(`${BASE_URL}#/home`);
    await web.waitForFunction(() => window.Ludus && Ludus.router.current() === "home");
    await web.evaluate(() => { Ludus.game.startSession({ kind: "classic", title: "Web", positions: Ludus.Classics.positions(Ludus.Classics.list()[0].id, { count: 2 }), options: { clock: { mode: "untimed" } } }); });
    await web.waitForFunction(() => document.querySelector(".co-play").dataset.phase === "thinking" && !document.getElementById("skip-btn").disabled);
    await web.click("#skip-btn");
    await web.click("#skip-btn", { timeout: 2000 }).catch(() => {}); // it asks once more
    await web.waitForFunction(() => document.querySelector(".co-play").dataset.phase === "result", null, { timeout: 60000 });
    await web.click("#play-header [data-feedback-open]");
    await web.fill("#fb-text", "Hola");
    await web.click(".fb-send");
    await web.waitForTimeout(700);
    assert.deepStrictEqual(dialogs, []);
    console.log("feedback.js: ok");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
