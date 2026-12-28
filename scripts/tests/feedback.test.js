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

function createEnv({ app = null, language = "es", langs = null } = {}) {
  const doc = new FakeDocument();
  const location = { hash: "", pathname: "/", search: "", href: "" };
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {}, Date, Math, JSON, Object, Array, String, Number, Promise, Map, Set, Intl, URL,
    document: doc, navigator: { languages: [language], language }, localStorage: createFakeLocalStorage(new Map()), location,
    LUDUS_CONFIG: { supportEmail: "help@example.com" },
  };
  sandbox.window = sandbox;
  if (langs) sandbox.LUDUS_LANG = langs;
  if (app) sandbox.LudusNative = { feedback: app };
  const context = vm.createContext(sandbox);
  ["js/ludus.js", "js/ui/kit.js", "js/ui/feedback.js"].forEach((rel) => vm.runInContext(read(rel), context, { filename: rel }));
  const { Ludus } = context;
  Ludus.i18n.setLanguage(language, { persist: false });
  Ludus.ui._setTimers({ setTimeout, clearTimeout, raf(fn) { fn(); }, now: () => Date.now() });
  Ludus.router.current = () => "game";
  Ludus.game = { isActive: () => true, offline: { job: () => null } };
  Ludus.Settings = { textScale: () => 1.3, get: () => "walnut" };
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
  const field = () => findAll(body(), (node) => node.tagName === "TEXTAREA")[0];
  const write = (value) => { const node = field(); node.value = value; node.dispatch("input", { target: node }); };
  const foot = () => Ludus.Feedback._state.foot;
  const settle = async () => { await new Promise((resolve) => setTimeout(resolve, 320)); await flush(); };
  return { Ludus, doc, location, events, body, press, field, write, foot, settle, open: async () => { Ludus.Feedback.open(); await flush(); } };
}

function fakeApp(over) {
  const calls = [];
  const app = { calls, emit: null, onEvent(fn) { app.emit = fn; } };
  const answers = Object.assign({ status: { mail: true, version: "1.0 (3), iOS 26.0", model: "iPhone16,1" }, freeze: {}, takePicture: { picture: "data:image/jpeg;base64,AAAA" }, unfreeze: {}, removePicture: {}, record: {}, stop: { seconds: 42 }, play: {}, stopPlaying: {}, discard: {}, send: { result: "sent" }, share: { result: "shared" }, settings: {} }, over);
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
  "one tap to speak and one to finish: the email opens with the recording, and nothing is left": async () => {
    const app = fakeApp();
    const env = createEnv({ app });
    await env.open();
    assert.deepStrictEqual(env.events, [true], "the round clock is told");
    await env.press("Grabar un audio");
    assert.strictEqual(app.sent("record")[0][1], 300, "5 minutes at most");
    assert.ok(text(env.body()).includes("0:00 de 5:00"));
    await env.press("Listo");
    const mail = app.sent("send")[0][1];
    assert.strictEqual(mail.to, "help@example.com");
    assert.deepStrictEqual([mail.audio, mail.picture], [true, false]);
    assert.ok(mail.body.startsWith("Mi opinión está en el audio adjunto."));
    assert.strictEqual(app.sent("discard").length, 2, "at the start and once sent");
    assert.strictEqual(env.Ludus.Feedback.isOpen(), false);
    assert.deepStrictEqual(env.events, [true, false]);
  },
  "a cancelled or failed mail keeps the recording, the words and the picture": async () => {
    for (const result of ["cancelled", "failed"]) {
      const app = fakeApp({ send: { result } });
      const env = createEnv({ app });
      await env.open();
      env.write("Hola");
      await env.press("Agregar una captura");
      await env.settle();
      await env.press("Grabar un audio");
      await env.press("Listo");
      const mail = app.sent("send")[0][1];
      assert.ok(mail.audio && mail.picture && mail.body.startsWith("Hola\n"), "all in one message");
      assert.ok(env.Ludus.Feedback.isOpen() && text(env.body()).includes("Tu audio dura 0:42"));
      assert.strictEqual(text(env.body()).includes("No se pudo enviar"), result === "failed");
      assert.strictEqual(app.sent("discard").length, 1);
      assert.strictEqual(app.sent("removePicture").length, 1);
      await env.press("Enviar");
      assert.strictEqual(app.sent("send").length, 2);
    }
  },
  "a picture is taken only when asked for, seen first, and can be removed": async () => {
    const app = fakeApp();
    const env = createEnv({ app });
    await env.open();
    assert.strictEqual(env.foot().hidden, true, "nothing to send yet");
    assert.strictEqual(app.sent("takePicture").length, 0);
    await env.press("Agregar una captura");
    await env.settle();
    const order = app.calls.map(([name]) => name).filter((name) => /freeze|takePicture/.test(name));
    assert.deepStrictEqual(order, ["freeze", "takePicture", "unfreeze"]);
    assert.strictEqual(env.doc.documentElement.classList.contains("fb-aside"), false, "the sheet is back");
    assert.strictEqual(findAll(env.body(), (node) => node.tagName === "IMG").length, 1);
    assert.strictEqual(env.foot().hidden, false);
    await env.press("Quitar la captura");
    assert.strictEqual(findAll(env.body(), (node) => node.tagName === "IMG").length, 0);
    assert.strictEqual(env.foot().hidden, true);
    assert.strictEqual(app.sent("removePicture").length, 2, "at the start and now");
  },
  "a picture that fails brings the sheet back and says so": async () => {
    const app = fakeApp({ takePicture: new Error("gone") });
    const env = createEnv({ app });
    await env.open();
    await env.press("Agregar una captura");
    await env.settle();
    assert.ok(text(env.body()).includes("No se pudo hacer la captura"));
    assert.strictEqual(env.doc.documentElement.classList.contains("fb-aside"), false);
    assert.strictEqual(app.sent("unfreeze").length, 1);
  },
  "the email says where the message was begun, not where it was sent": async () => {
    const app = fakeApp({ send: { result: "cancelled" } });
    const env = createEnv({ app });
    ["home", "a", "b", "c", "openings"].forEach((id) => env.Ludus.bus.emit("screen:changed", { id }));
    await env.open(); // on the game screen
    env.write("Hola");
    env.Ludus.Feedback._state.handle.close();
    env.Ludus.router.current = () => "home";
    env.Ludus.bus.emit("screen:changed", { id: "home" });
    await env.open();
    await env.press("Enviar");
    const { body } = app.sent("send")[0][1];
    assert.ok(body.includes("Agregado por la app. Borrá lo que no quieras enviar:"));
    assert.ok(body.includes("Versión: 1.0 (3), iOS 26.0\niPhone: iPhone16,1\nPantalla: Partida\nÚltimas pantallas: a > b > c > "), body);
    assert.ok(body.includes("En curso: una sesión de entrenamiento\n"));
    assert.ok(body.includes("Tamaño del texto: 130% · Tablero: walnut"));
    env.write("");
    env.write("Otra cosa");
    await env.press("Enviar");
    assert.ok(app.sent("send")[1][1].body.includes("Pantalla: home"), "emptied: the next message begins here");
  },
  "recent problems go along, without anything of the person's": async () => {
    const app = fakeApp({ send: { result: "cancelled" } });
    const env = createEnv({ app });
    env.Ludus.ui.toast("No existe la cuenta de Pepe", { kind: "error" });
    env.Ludus.ui.toast(env.Ludus.i18n.t("feedback.error.record"), { kind: "error" });
    env.Ludus.ui.toast(env.Ludus.i18n.t("feedback.copied"), { kind: "success" });
    env.Ludus.Feedback._noteError(new TypeError("Pepe is not a function"), "https://x.test/js/a.js?v=1", 12);
    await env.open();
    env.write("Hola");
    await env.press("Enviar");
    const { body } = app.sent("send")[0][1];
    assert.strictEqual((body.match(/Problema anotado/g) || []).length, 2, body);
    assert.ok(body.includes("No se pudo grabar") && body.includes("TypeError a.js:12"));
    assert.ok(!body.includes("Pepe") && !body.includes("x.test"));
  },
  "typing keeps the field: only the button to send appears": async () => {
    const env = createEnv({ app: fakeApp() });
    await env.open();
    const field = env.field();
    env.write("H");
    assert.strictEqual(env.field(), field);
    assert.strictEqual(env.foot().hidden, false);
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
    assert.ok(text(env.body()).includes("Grabar un audio"));
  },
  "the iPhone ends it at 5 minutes": async () => {
    const app = fakeApp();
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    app.emit({ type: "recorded", seconds: 299.9 });
    assert.ok(text(env.body()).includes("Llegaste a los 5 minutos"));
    assert.strictEqual(app.sent("send").length, 0, "it opens nothing by itself");
  },
  "without permission: the way to the iPhone's settings, and writing": async () => {
    const app = fakeApp({ record: { error: "denied" } });
    const env = createEnv({ app });
    await env.open();
    await env.press("Grabar un audio");
    assert.ok(text(env.body()).includes("Abrir Ajustes del iPhone"));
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
    await env.press("Copiar la dirección y elegir app");
    assert.strictEqual(app.sent("share")[0][1].audio, true);
    assert.strictEqual(app.sent("send").length, 0);
  },
  "listening ends by itself": async () => {
    const app = fakeApp({ send: { result: "cancelled" } });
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
    assert.ok(!text(env.body()).includes("captura"), "nor a picture: mailto: cannot carry one");
    assert.strictEqual(env.foot().hidden, true);
    env.write("Hola & chau\n¿qué tal?");
    await env.press("Enviar");
    const url = new URL(env.location.href);
    assert.strictEqual(url.pathname, "help@example.com");
    assert.ok(url.searchParams.get("body").startsWith("Hola & chau\r\n¿qué tal?"));
    assert.strictEqual(env.Ludus.Feedback._state.text, "Hola & chau\n¿qué tal?");
  },
  "a translated language: its texts and its dates; English where it has none": async () => {
    const env = createEnv({ language: "fr", langs: { fr: { ui: { "feedback.title": "Que penses-tu de Black Pawn ?", "feedback.send": "Envoyer", "feedback.mail.time": "Heure : {time}" }, data: {} } } });
    await env.open();
    env.write("Bonjour");
    await env.press("Envoyer");
    const mail = new URL(env.location.href).searchParams.get("body");
    assert.ok(mail.startsWith("Bonjour") && mail.includes("Added by the app") && !mail.includes("Agregado"), mail);
    const today = new Date().toLocaleString("fr", { dateStyle: "medium" });
    assert.ok(mail.includes(`Heure : ${today}`), mail);
  },
  "both languages have the same texts, and the project is wired": async () => {
    const { TEXT } = createEnv().Ludus.Feedback;
    assert.deepStrictEqual(Object.keys(TEXT.es), Object.keys(TEXT.en));
    assert.strictEqual((read("index.html").match(/data-feedback-open/g) || []).length, 2, "the header and the play screen");
    assert.ok(read("ios/App/App/Info.plist").includes("NSMicrophoneUsageDescription"));
    const reason = JSON.parse(read("ios/App/App/InfoPlist.xcstrings")).strings.NSMicrophoneUsageDescription.localizations;
    createEnv().Ludus.i18n.supported.forEach((lang) => assert.ok(reason[lang] && reason[lang].stringUnit.value, `the microphone question in ${lang}`));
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
