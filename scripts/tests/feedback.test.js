// Ludus.Feedback (js/ui/feedback.js): the message, the recording flow of the iPhone app and the written one of the website.
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { FakeDocument, findAll } = require("./_uidom.js");
const { createFakeLocalStorage } = require("./_fakedom.js");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const flush = async () => { for (let i = 0; i < 8; i += 1) await new Promise((resolve) => setTimeout(resolve, 0)); };
const text = (node) => node.textContent.replace(/\s+/g, " ").trim();

function createEnv({ app = null, language = "es" } = {}) {
  const doc = new FakeDocument();
  const location = { hash: "", pathname: "/", search: "", href: "" };
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {}, Date, Math, JSON, Object, Array, String, Number, Promise, Map, Set, Intl, URL,
    document: doc, navigator: { languages: [language], language }, localStorage: createFakeLocalStorage(new Map()), location,
    LUDUS_CONFIG: { supportEmail: "help@example.com" },
  };
  sandbox.window = sandbox;
  if (app) sandbox.LudusNative = { feedback: app };
  const context = vm.createContext(sandbox);
  ["js/ludus.js", "js/ui/kit.js", "js/ui/feedback.js"].forEach((rel) => vm.runInContext(read(rel), context, { filename: rel }));
  const { Ludus } = context;
  Ludus.i18n.setLanguage(language, { persist: false });
  Ludus.ui._setTimers({ setTimeout, clearTimeout, raf(fn) { fn(); }, now: () => Date.now() });
  Ludus.router.current = () => "game";
  const events = [];
  Ludus.bus.on("feedback:changed", (event) => events.push(event.open));
  Ludus.Feedback.mount();
  const body = () => Ludus.Feedback._state.body;
  const press = async (label) => {
    const target = findAll(body(), (node) => node.tagName === "BUTTON" && text(node).includes(label))[0];
    assert.ok(target, `there is a button "${label}" in: ${text(body())}`);
    target.click();
    await flush();
  };
  return { Ludus, doc, location, events, body, press, open: async () => { Ludus.Feedback.open(); await flush(); } };
}

function fakeApp(over) {
  const calls = [];
  const app = { calls, emit: null, onEvent(fn) { app.emit = fn; } };
  const answers = Object.assign({ status: { mail: true, version: "1.0 (3), iOS 26.0" }, record: {}, stop: { seconds: 42 }, play: {}, stopPlaying: {}, discard: {}, send: { result: "sent" }, share: { result: "shared" }, settings: {} }, over);
  Object.keys(answers).forEach((name) => {
    app[name] = (arg) => {
      calls.push([name, arg]);
      return answers[name] instanceof Error ? Promise.reject(answers[name]) : Promise.resolve(answers[name]);
    };
  });
  app.answers = answers;
  app.sent = (name) => calls.filter(([key]) => key === name);
  return app;
}

const tests = {
  "record, stop and send: the mail carries the recording, the version and the screen, and nothing is left": async () => {
    const app = fakeApp();
    const env = createEnv({ app });
    await env.open();
    assert.deepStrictEqual(env.events, [true], "the round clock is told");
    await env.press("Grabar un audio");
    assert.strictEqual(app.sent("record")[0][1], 300, "5 minutes at most");
    assert.ok(text(env.body()).includes("0:00 de 5:00"));
    await env.press("Listo");
    assert.ok(text(env.body()).includes("Tu audio dura 0:42"));
    await env.press("Enviar");
    const mail = app.sent("send")[0][1];
    assert.strictEqual(mail.to, "help@example.com");
    assert.strictEqual(mail.audio, true);
    assert.ok(mail.body.includes("1.0 (3), iOS 26.0") && mail.body.includes("Pantalla: Partida"));
    assert.strictEqual(app.sent("discard").length, 2, "at the start and once sent");
    assert.strictEqual(env.Ludus.Feedback.isOpen(), false);
    assert.deepStrictEqual(env.events, [true, false]);
  },
  "a cancelled or failed mail keeps the recording": async () => {
    for (const result of ["cancelled", "failed"]) {
      const app = fakeApp({ send: { result } });
      const env = createEnv({ app });
      await env.open();
      await env.press("Grabar un audio");
      await env.press("Listo");
      await env.press("Enviar");
      assert.ok(env.Ludus.Feedback.isOpen() && text(env.body()).includes("0:42"));
      assert.strictEqual(text(env.body()).includes("No se pudo enviar"), result === "failed");
      assert.strictEqual(app.sent("discard").length, 1);
    }
  },
  "closing while it records stops the microphone and keeps what was said": async () => {
    const app = fakeApp();
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    env.Ludus.Feedback._state.handle.close();
    await flush();
    assert.strictEqual(app.sent("stop").length, 1);
    await env.open();
    assert.ok(text(env.body()).includes("Tu audio dura 0:42"));
  },
  "closed while the iPhone asks for the microphone: nothing stays recording": async () => {
    const app = fakeApp();
    let allow;
    app.record = () => new Promise((resolve) => { allow = resolve; });
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    env.Ludus.Feedback._state.handle.close();
    allow({});
    await flush();
    assert.strictEqual(app.sent("discard").length, 2);
    await env.open();
    await env.press("Prefiero escribir");
  },
  "the iPhone ends it at 5 minutes": async () => {
    const app = fakeApp();
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    app.emit({ type: "recorded", seconds: 299.9 });
    assert.ok(text(env.body()).includes("Llegaste a los 5 minutos"));
  },
  "without permission: the way to the iPhone's settings, and writing": async () => {
    const app = fakeApp({ record: { error: "denied" } });
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    assert.ok(text(env.body()).includes("Abrir Ajustes del iPhone"));
    await env.press("Prefiero escribir");
    assert.strictEqual(findAll(env.body(), (node) => node.tagName === "TEXTAREA").length, 1);
  },
  "a bridge that fails is a message, not a dead sheet": async () => {
    const env = createEnv({ app: fakeApp({ record: new Error("gone") }) });
    await env.open();
    await env.press("Grabar un audio");
    assert.ok(text(env.body()).includes("No se pudo grabar"));
    await env.press("Grabar un audio");
  },
  "without an account in Mail: the address in sight and the share sheet": async () => {
    const app = fakeApp({ status: { mail: false, version: "1" } });
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    await env.press("Listo");
    assert.ok(text(env.body()).includes("help@example.com"));
    await env.press("Elegir con qué app enviarlo");
    assert.strictEqual(app.sent("share")[0][1].audio, true);
    assert.strictEqual(app.sent("send").length, 0);
  },
  "listening ends by itself": async () => {
    const app = fakeApp();
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    await env.press("Listo");
    await env.press("Escuchar");
    assert.ok(text(env.body()).includes("Detener"));
    app.emit({ type: "played" });
    assert.ok(text(env.body()).includes("Escuchar"));
  },
  "the website: only writing, an email with the text, and the draft is kept": async () => {
    const env = createEnv();
    await env.open();
    assert.ok(!/audio/i.test(text(env.body())), "no recording is offered");
    await env.press("Enviar");
    assert.ok(text(env.body()).includes("Escribí tu mensaje"));
    assert.strictEqual(env.location.href, "");
    env.Ludus.Feedback._state.text = "Hola & chau\n¿qué tal?";
    await env.press("Enviar");
    const url = new URL(env.location.href);
    assert.strictEqual(url.pathname, "help@example.com");
    assert.ok(url.searchParams.get("body").startsWith("Hola & chau\r\n¿qué tal?"));
    assert.strictEqual(env.Ludus.Feedback._state.text, "Hola & chau\n¿qué tal?");
  },
  "both languages have the same texts, and the project is wired": async () => {
    const { TEXT } = createEnv().Ludus.Feedback;
    assert.deepStrictEqual(Object.keys(TEXT.es), Object.keys(TEXT.en));
    assert.strictEqual((read("index.html").match(/data-feedback-open/g) || []).length, 2, "the header and the play screen");
    assert.ok(read("ios/App/App/Info.plist").includes("NSMicrophoneUsageDescription"));
    const reason = JSON.parse(read("ios/App/App/InfoPlist.xcstrings")).strings.NSMicrophoneUsageDescription.localizations;
    assert.ok(reason.es && reason.en);
    ["Feedback.swift in Sources", "InfoPlist.xcstrings in Resources"].forEach((name) => assert.ok(read("ios/App/App.xcodeproj/project.pbxproj").includes(name)));
  },
};

(async () => {
  for (const [name, fn] of Object.entries(tests)) {
    try {
      await fn();
    } catch (error) {
      console.error(`FAILED: ${name}\n${error.stack}`);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log(`feedback.test.js: ${Object.keys(tests).length} passed`);
})();
