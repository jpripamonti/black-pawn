// The Android app's web side: what scripts/build-android.js puts in it, its wording and its bridge (android/host.js).
"use strict";

const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const { build } = require("../build-android.js");
const { load, localScripts } = require("./_load.js");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const plain = (value) => JSON.parse(JSON.stringify(value));

(async () => {
  // ---------- build ----------
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "ludus-android-"));
  try {
    build(out);
    const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
    const order = ["config.js", "ios-texts.js", "texts.js", "host.js", "native.js", "js/ludus.js"].map((name) => html.indexOf(`src="${name}`));
    assert.ok(order.every((at, i) => at > (i ? order[i - 1] : 0)), "the app's own scripts run after config.js, in order, and before the app reads it");
    ["LICENSE", "THIRD_PARTY_NOTICES.md", "app.js", "host.js", "vendor/stockfish-18-lite-single.wasm"].forEach((name) => {
      assert.ok(fs.existsSync(path.join(out, name)), `${name} ships in the app`);
    });
    assert.ok(!fs.existsSync(path.join(out, "sw.js")), "no service worker in the app");
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }

  // ---------- bridge ----------
  class Storage {
    constructor() { this.map = new Map(); }
    get length() { return this.map.size; }
    key(i) { return [...this.map.keys()][i]; }
    getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
    setItem(k, v) { this.map.set(k, String(v)); }
    removeItem(k) { this.map.delete(k); }
  }
  const asked = [];
  let answer = {};
  function start(saved, before) {
    const calls = { saved: [], awake: [], ready: [] };
    const vibrate = () => true;
    const listeners = {};
    const win = {
      Storage, localStorage: new Storage(), sessionStorage: new Storage(), Object, JSON, Promise, console,
      LUDUS_CONFIG: { googleClientId: "web", googleIosClientId: "ios" },
      LudusPhone: { textScale: () => 1.3, savedProgress: () => saved, saveProgress: (text) => calls.saved.push(text), keepAwake: (on) => calls.awake.push(on), ready: (language) => calls.ready.push(language) },
      Capacitor: { nativePromise: (plugin, method, options) => { asked.push(plain([plugin, method, options])); return Promise.resolve(answer); } },
      navigator: { vibrate },
      setTimeout: () => 1,
      clearTimeout() {},
      addEventListener: (type, fn) => { listeners[type] = fn; },
      requestAnimationFrame: (fn) => fn(),
      document: { documentElement: { lang: "es" }, visibilityState: "visible", addEventListener: (type, fn) => { listeners[type] = fn; } },
    };
    win.window = win;
    Object.entries(before || {}).forEach(([key, value]) => win.localStorage.map.set(key, value));
    ["ios/texts.js", "android/texts.js", "android/host.js", "ios/native.js"].forEach((file) => vm.runInNewContext(read(file), win));
    return { win, calls, vibrate, load: () => listeners.load(), leave() { win.document.visibilityState = "hidden"; listeners.visibilitychange(); } };
  }

  const fresh = start(JSON.stringify({ "ludus.a": "1", "ludus.native.v1": "1" }));
  assert.strictEqual(fresh.win.localStorage.getItem("ludus.a"), "1", "a new installation gets the progress of Android's backup");
  assert.strictEqual(start(JSON.stringify({ "ludus.a": "old" }), { "ludus.native.v1": "1" }).win.localStorage.getItem("ludus.a"), null, "a phone that kept its storage does not");
  assert.strictEqual(start("").win.localStorage.length, 1, "with no backup, only the marker");
  assert.strictEqual(fresh.win.LUDUS_CONFIG.platform, "android");
  assert.strictEqual(fresh.win.LUDUS_CONFIG.googleClientId, "", "no Google sign-in: Google refuses it inside a web view");
  assert.deepStrictEqual(Object.keys(fresh.win.LudusNative).sort(), ["feedback", "keepAwake", "shareFile"], "neither iCloud nor Google is offered");
  assert.strictEqual(fresh.win.LUDUS_TEXT_SCALE, 1.3);
  assert.strictEqual(fresh.win.navigator.vibrate, fresh.vibrate, "the web view's own vibration stays");
  assert.deepStrictEqual(fresh.calls.awake, [false], "a page that starts lets the phone lock again");
  fresh.load();
  assert.deepStrictEqual(fresh.calls.ready, ["es"], "a page that finished loading takes away 'Abriendo Black Pawn…'");
  fresh.leave();
  assert.strictEqual(JSON.parse(fresh.calls.saved.pop())["ludus.a"], "1", "leaving the app saves the copy at once");

  await fresh.win.LudusNative.feedback.record(300);
  await fresh.win.navigator.share({ title: "T", text: "one", url: "two" });
  answer = { saved: false };
  assert.strictEqual(await fresh.win.LudusNative.shareFile("p.json", "{}"), false, "closing the screen is not an error");
  assert.deepStrictEqual(asked.filter(([, method]) => !["discard", "removePicture"].includes(method)), [
    ["Feedback", "record", { seconds: 300 }],
    ["Phone", "shareText", { title: "T", text: "one\ntwo" }],
    ["Phone", "saveFile", { name: "p.json", text: "{}" }],
  ]);

  // A translated language carries its own wording for each app: the one of this platform wins.
  const { createCore } = require("../../js/ludus.js");
  const LUDUS_LANG = { fr: { ui: { "account.sub": "web" }, data: {}, ios: { "account.sub": "iPhone" }, android: { "account.sub": "Android" } } };
  const core = createCore({ LUDUS_CONFIG: fresh.win.LUDUS_CONFIG, LUDUS_LANG });
  assert.strictEqual(core.i18n.t("account.sub", null, "fr"), "Android");
  const cover = read("android/app/src/main/java/io/github/jpripamonti/blackpawn/OpeningCover.java");
  core.i18n.supported.forEach((lang) => assert.ok(new RegExp(`case "${lang}": return "[^"]*Black Pawn[^"]*…";`).test(cover), `the opening words in ${lang}`));

  // Every method the page asks for exists on the native side.
  const java = "android/app/src/main/java/io/github/jpripamonti/blackpawn/";
  const feedback = read(`${java}Feedback.java`);
  [...read("ios/native.js").matchAll(/ask\("feedback", "(\w+)"/g)].forEach(([, method]) => {
    assert.ok(new RegExp(`@PluginMethod\\s+public void ${method}\\(PluginCall call\\)`).test(feedback), `Feedback.java has ${method}`);
  });

  // ---------- wording ----------
  const texts = plain(fresh.win.LUDUS_CONFIG.texts);
  const web = { es: {}, en: {} };
  const page = load({ scripts: ["js/ludus.js"] });
  const register = page.Ludus.i18n.register;
  const collect = (bundle) => ["es", "en"].forEach((lang) => Object.assign(web[lang], bundle && bundle[lang]));
  page.Ludus.i18n.register = (bundle) => { collect(bundle); return register(bundle); };
  localScripts().filter((file) => !["config.js", "js/ludus.js"].includes(file)).forEach((file) => page.run(read(file), file));
  collect(page.run("TRANSLATIONS"));
  // Never shown here: the install card and everything about iCloud, which this app does not offer.
  const NOT_IN_APP = /^(account\.install|auth\.error\.icloud|account\.icloud|account\.cloud\.synced|account\.where\.(icloud|fromICloud|oneCloud))/;
  const tokens = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
  ["es", "en"].forEach((lang) => {
    assert.ok(web[lang]["feedback.denied"] && web[lang]["account.sub"], "the texts of the screens are all here");
    Object.keys(web[lang]).filter((key) => !NOT_IN_APP.test(key)).forEach((key) => {
      const shown = texts[lang][key] || web[lang][key];
      assert.ok(!/iPhone|iPad|iCloud|App Store|Apple\b/.test(shown), `android/texts.js (${lang}) needs its own "${key}": ${shown}`);
    });
    Object.keys(texts[lang]).forEach((key) => {
      assert.ok(web[lang][key], `"${key}" (${lang}) is still a text of the website`);
      assert.strictEqual(tokens(texts[lang][key]), tokens(web[lang][key]), `"${key}" (${lang}) keeps its tokens`);
    });
  });

  // ---------- project ----------
  const gradle = read("android/app/build.gradle");
  const swift = read("ios/App/CapApp-SPM/Package.swift");
  const version = /com\.capacitorjs:core:([\d.]+)/.exec(gradle)[1];
  assert.ok(swift.includes(`"${version}"`), "both apps use the same Capacitor");
  const config = JSON.parse(read("android/app/src/main/assets/capacitor.config.json"));
  assert.strictEqual(config.zoomEnabled, true, "the app can be pinched to zoom");
  assert.ok(gradle.includes(`applicationId = '${config.appId}'`));
  assert.ok(read("android/app/src/main/AndroidManifest.xml").includes("android.permission.ACCESS_NETWORK_STATE"), "the page knows when there is no connection");
  ["backup_rules", "data_extraction_rules"].forEach((name) => {
    const included = read(`android/app/src/main/res/xml/${name}.xml`).match(/<include [^>]*>/g);
    assert.ok(included.every((line) => line.includes('path="progress-backup.json"')), "Android's backup takes the copy of the progress and nothing else");
  });

  // ---------- docs/GOOGLE_PLAY.md: the lengths Google allows, and no words of the iPhone ----------
  const play = read("docs/GOOGLE_PLAY.md");
  [["Name (30)", 30], ["Short description (80)", 80]].forEach(([field, most]) => {
    const row = play.split("\n").find((line) => line.startsWith(`| ${field} |`)).split("|").slice(2, 4).map((cell) => cell.trim());
    row.forEach((text) => assert.ok(text && text.length <= most, `${field} is ${text.length} long: ${text}`));
  });
  const descriptions = [...play.matchAll(/```text\n([\s\S]*?)\n```/g)].map((match) => match[1]);
  assert.strictEqual(descriptions.length, 2, "Spanish and English");
  descriptions.forEach((text) => assert.ok(text.length <= 4000 && !/iPhone|iPad|iCloud|App Store|Apple\b/.test(text), "a description for Android"));

  console.log("android-app tests passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
