#!/usr/bin/env node
"use strict";

// The translations of the app. Spanish and English are written in the code; every other language is a translation of the
// English text (with the Spanish one at hand), kept in data/i18n/<code>/ and published as js/lang/<code>.js, which only the
// people who read that language download.
//
// data/i18n/<code>/ has:
//   ui.json        { key: [English it was made from, translation] }   the texts registered with Ludus.i18n and app.js's own
//   data.json      { English: translation }     every { es: "...", en: "..." } pair of js/, the classic games and the openings
//   ios.json       like ui.json: what the iPhone app words its own way (ios/texts.js)
//   android.json   the same for Android (android/texts.js)
//   openings.json  names of openings: { families, parts, nouns, eponyms }, see openingNames()
//
// Usage:
//   node scripts/build-lang.js                      write js/lang/*.js
//   node scripts/build-lang.js --check              fail when a text has no translation, an old one, or a file is not up to date
//   node scripts/build-lang.js --todo fr <folder>   write what is missing in French: <folder>/fr-ui-1.json...: [{ id, en, es }]
//   node scripts/build-lang.js --try fr <file>...   only check translated files, { id: translation }
//   node scripts/build-lang.js --take fr <file>...  add translated files, { id: translation }, after checking them

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.resolve(__dirname, "..");
const I18N_DIR = path.join(ROOT, "data", "i18n");
const OUT_DIR = path.join(ROOT, "js", "lang");
const { load, localScripts } = require("./tests/_load.js");
const LANGS = require(path.join(ROOT, "js", "ludus.js")).i18n.supported.filter((code) => !["es", "en"].includes(code));
const PARTS = ["ui", "data", "ios", "android"];
const CHUNK_WORDS = 4200;

const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const shortId = (text) => `#${crypto.createHash("sha256").update(text).digest("hex").slice(0, 8)}`;
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const readJson = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});

// ---------- What there is to translate ----------

function uiTexts() {
  const texts = { es: {}, en: {} };
  const collect = (bundle) => ["es", "en"].forEach((lang) => Object.assign(texts[lang], bundle && bundle[lang]));
  const page = load({ scripts: ["js/ludus.js"] });
  const register = page.Ludus.i18n.register;
  page.Ludus.i18n.register = (bundle) => { collect(bundle); return register(bundle); };
  collect({ es: { "meta.title": page.Ludus.i18n.t("meta.title", null, "es") }, en: { "meta.title": page.Ludus.i18n.t("meta.title", null, "en") } });
  localScripts().filter((file) => !["config.js", "js/ludus.js"].includes(file)).forEach((file) => page.run(read(file), file));
  collect(page.run("TRANSLATIONS"));
  // Two that register when they are first needed.
  page.run("registerPwaText(); Ludus.Classics.difficultyLabel(1, 'ru')");
  return Object.fromEntries(Object.keys(texts.en).filter((key) => typeof texts.en[key] === "string").sort()
    .map((key) => [key, { en: texts.en[key], es: texts.es[key] || "" }]));
}

function dataTexts() {
  const pairs = {};
  const add = (es, en) => { if (en && !own(pairs, en)) pairs[en] = { en, es }; };
  const walk = (value) => {
    if (!value || typeof value !== "object") return;
    if (typeof value.en === "string" && typeof value.es === "string") add(value.es, value.en);
    else Object.values(value).forEach(walk);
  };
  const files = ["js", "js/ui"].flatMap((dir) => fs.readdirSync(path.join(ROOT, dir)).filter((name) => name.endsWith(".js")).map((name) => `${dir}/${name}`)).concat("app.js");
  files.sort().forEach((file) => {
    if (["js/classics.js", "js/concepts.js"].includes(file)) return; // their pairs are registered as texts ("cdata.*", "concept.*")
    for (const match of read(file).matchAll(/\bes: ("(?:[^"\\]|\\.)*"),\s*en: ("(?:[^"\\]|\\.)*")/g)) add(JSON.parse(match[1]), JSON.parse(match[2]));
  });
  walk(JSON.parse(read("data/classics/notes.json")));
  const ideas = path.join(ROOT, "data", "openings", "ideas");
  fs.readdirSync(ideas).filter((name) => name.endsWith(".json")).sort().forEach((name) => walk(readJson(path.join(ideas, name))));
  return pairs;
}

function deviceTexts() {
  const context = vm.createContext({});
  context.window = context;
  ["ios/texts.js", "android/texts.js"].forEach((file) => vm.runInContext(read(file), context));
  const pairs = ({ es, en }) => Object.fromEntries(Object.keys(en).sort().map((key) => [key, { en: en[key], es: es[key] }]));
  return { ios: pairs(context.LUDUS_IOS_TEXTS), android: pairs(context.LUDUS_ANDROID_TEXTS) };
}

let cached = null;
function sources() {
  if (!cached) cached = Object.assign({ ui: uiTexts(), data: dataTexts() }, deviceTexts());
  return cached;
}

// ---------- Is a translation usable? ----------

const tokens = (text) => Array.from(new Set(Array.from(String(text).matchAll(/\{(\w+)[}|?]/g), (match) => match[1]))).sort();
const SAN = /(?<![A-Za-z0-9])(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?)[+#]?/g;
const moves = (text) => (String(text).match(SAN) || []).sort();
const bracketed = (text) => Array.from(String(text).matchAll(/\[([^\]]*)\]/g), (match) => match[1]).sort();

// What is wrong with the translation of one text, or "".
function problem(lang, id, en, text) {
  if (typeof text !== "string" || (!text.trim() && en.trim())) return "empty";
  if (/^\s|\s$/.test(text) && !/^\s|\s$/.test(en)) return "spaces at the ends";
  const free = (names) => names.filter((name) => name !== "n").join();
  if (free(tokens(text)) !== free(tokens(en))) return `{tokens}: ${tokens(en)} -> ${tokens(text)}`;
  const hasN = tokens(en).includes("n");
  if (hasN !== tokens(text).includes("n") && !(id.endsWith(".one") && !hasN)) return "the {n} of the count";
  for (const [, forms] of text.matchAll(/\{\w+\|((?:[^{}]|\{\w+\})*)\}/g)) {
    if (forms.split("|").length !== (lang === "ru" ? 3 : 2)) return `{n|...} needs ${lang === "ru" ? 3 : 2} forms: ${forms}`;
  }
  if (/[{}]/.test(text.replace(/\{\w+(?:[?|](?:[^{}]|\{\w+\})*)?\}/g, ""))) return "a brace that is not a token";
  if (moves(en).join() !== moves(text).join()) return `moves (English letters): ${moves(en)} -> ${moves(text)}`;
  if (bracketed(en).join() !== bracketed(text).join()) return `[moves]: ${bracketed(en)} -> ${bracketed(text)}`;
  return "";
}

// ---------- Names of openings ----------

// openings.json: families and parts by their English name; "nouns" are the patterns of the pieces made of a name and a kind
// ("Variation": "Variante {who}", "Gambit Accepted": "Gambit {who} accepté"); "eponyms" the names those patterns may take:
// a list when they stay as they are, or { English: form } ("Najdorf": "Найдорфа"). What has no translation stays in English.
function openingNames(lang) {
  const table = readJson(path.join(I18N_DIR, lang, "openings.json"));
  const { families, names } = openingsData();
  const eponyms = Array.isArray(table.eponyms) ? Object.fromEntries(table.eponyms.map((who) => [who, who])) : table.eponyms || {};
  const rests = Array.from(new Set(names.split("\n").flatMap((line) => (line.split("\t")[2] ? line.split("\t")[2].split(", ") : []))));
  const known = { families: new Set(families), parts: new Set(rests) };
  ["families", "parts"].forEach((kind) => Object.keys(table[kind] || {}).forEach((name) => {
    if (!known[kind].has(name)) throw new Error(`${lang}/openings.json: "${name}" is not in the dataset (${kind})`);
  }));
  const nouns = Object.keys(table.nouns || {}).sort((a, b) => b.length - a.length);
  const pattern = nouns.length ? new RegExp(`^(.+?)(?:'s)? (${nouns.join("|")})$`) : null;
  const who = (name) => {
    if (own(eponyms, name)) return eponyms[name];
    const several = name.split("-");
    return several.length > 1 && several.every((one) => own(eponyms, one)) ? several.map((one) => eponyms[one]).join("-") : "";
  };
  const parts = {};
  rests.forEach((part) => {
    if (table.parts && own(table.parts, part)) { parts[part] = table.parts[part]; return; }
    const withMove = /^with (\S+(?: \S+)?)$/.exec(part);
    if (withMove && table.with) { parts[part] = table.with.replace("{move}", withMove[1]); return; }
    const match = pattern && pattern.exec(part);
    const name = match ? who(match[1]) : "";
    if (name) parts[part] = table.nouns[match[2]].replace("{who}", name);
  });
  return { families: table.families || {}, parts };
}

function openingsData() {
  const context = {};
  context.globalThis = context;
  vm.runInNewContext(read("js/data/openings.data.js"), context);
  return context.Ludus.OpeningsData;
}

// ---------- Commands ----------

const fileOf = (lang, part) => path.join(I18N_DIR, lang, `${part}.json`);
const translations = (lang, part) => readJson(fileOf(lang, part));

// { missing: [ids], texts: { id: translation } } of one part: a translation of an English text that has changed is missing.
function stateOf(lang, part) {
  const source = sources()[part];
  const done = translations(lang, part);
  const texts = {};
  const missing = [];
  Object.keys(source).forEach((id) => {
    const entry = part === "data" ? [id, done[id]] : done[id] || [];
    if (entry[0] === source[id].en && entry[1] !== undefined && !problem(lang, id, source[id].en, entry[1])) texts[id] = entry[1];
    else missing.push(id);
  });
  return { missing, texts };
}

function packText(lang) {
  const pack = { ui: stateOf(lang, "ui").texts, data: stateOf(lang, "data").texts, ios: stateOf(lang, "ios").texts, android: stateOf(lang, "android").texts, openings: openingNames(lang) };
  return `// GENERATED by scripts/build-lang.js from data/i18n/${lang}/ - do not edit by hand.\n(function (root) {\n  "use strict";\n  root.LUDUS_LANG = root.LUDUS_LANG || {};\n  root.LUDUS_LANG.${lang} = ${JSON.stringify(pack)};\n})(typeof globalThis !== "undefined" ? globalThis : this);\n`;
}

function build() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  LANGS.forEach((lang) => fs.writeFileSync(path.join(OUT_DIR, `${lang}.js`), packText(lang)));
}

function check() {
  const problems = [];
  LANGS.forEach((lang) => {
    PARTS.forEach((part) => {
      const { missing } = stateOf(lang, part);
      if (missing.length) problems.push(`${lang}/${part}.json: ${missing.length} texts to translate: ${missing.slice(0, 5).map((id) => id.slice(0, 60)).join(" | ")}`);
      const extra = Object.keys(translations(lang, part)).filter((id) => !own(sources()[part], id));
      if (extra.length) problems.push(`${lang}/${part}.json: ${extra.length} texts the app no longer has: ${extra.slice(0, 5).map((id) => id.slice(0, 60)).join(" | ")}`);
    });
    const file = path.join(OUT_DIR, `${lang}.js`);
    if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== packText(lang)) problems.push(`js/lang/${lang}.js is not up to date: node scripts/build-lang.js`);
  });
  return problems;
}

function todo(lang, folder) {
  fs.mkdirSync(folder, { recursive: true });
  const written = [];
  PARTS.forEach((part) => {
    const source = sources()[part];
    let chunk = [];
    let words = 0;
    let number = 0;
    const flush = () => {
      if (!chunk.length) return;
      number += 1;
      const file = path.join(folder, `${lang}-${part}-${number}.json`);
      fs.writeFileSync(file, `${JSON.stringify(chunk, null, 1)}\n`);
      written.push(`${file}: ${chunk.length} texts, ${words} words`);
      chunk = [];
      words = 0;
    };
    // Texts of the data are found by their English: a short id is enough while they are being translated.
    stateOf(lang, part).missing.forEach((id) => {
      chunk.push({ id: part === "data" ? shortId(id) : id, en: source[id].en, es: source[id].es });
      words += source[id].en.split(/\s+/).length;
      if (words >= CHUNK_WORDS) flush();
    });
    flush();
  });
  return written;
}

// The name of the file says the part: fr-ui-1.json or anything with "-ui-" in it.
function take(lang, files, onlyCheck) {
  const problems = [];
  let taken = 0;
  files.forEach((file) => {
    const part = PARTS.find((name) => path.basename(file).includes(`-${name}-`));
    if (!part) throw new Error(`${file}: the name has to say ${PARTS.join(", ")}`);
    const source = sources()[part];
    const all = Object.keys(source);
    const byShortId = part === "data" ? new Map(all.map((id) => [shortId(id), id])) : null;
    const done = translations(lang, part);
    Object.entries(readJson(file)).forEach(([id, text]) => {
      const key = (byShortId && byShortId.get(id)) || id;
      if (!key || !own(source, key)) { problems.push(`${path.basename(file)} ${id}: there is no such text`); return; }
      const wrong = problem(lang, key, source[key].en, text);
      if (wrong) { problems.push(`${path.basename(file)} ${id}: ${wrong}`); return; }
      done[key] = part === "data" ? text : [source[key].en, text];
      taken += 1;
    });
    if (onlyCheck) return;
    const kept = Object.fromEntries(all.filter((id) => own(done, id)).map((id) => [id, done[id]]));
    fs.mkdirSync(path.join(I18N_DIR, lang), { recursive: true });
    fs.writeFileSync(fileOf(lang, part), `${JSON.stringify(kept, null, 1)}\n`);
  });
  return { taken, problems };
}

module.exports = { LANGS, PARTS, sources, stateOf, check, problem, packText };

if (require.main === module) {
  const [command, lang, ...rest] = process.argv.slice(2);
  if (command === "--todo") console.log(todo(lang, rest[0]).join("\n"));
  else if (command === "--take") {
    const { taken, problems } = take(lang, rest);
    console.log(`${taken} translations taken`);
    problems.forEach((line) => console.log(line));
    if (problems.length) process.exitCode = 1;
  } else if (command === "--try") {
    const { taken, problems } = take(lang, rest, true);
    console.log(`${taken} good, ${problems.length} to fix`);
    problems.forEach((line) => console.log(line));
  } else if (command === "--check") {
    const problems = check();
    problems.forEach((line) => console.error(line));
    if (problems.length) process.exitCode = 1;
    else console.log("translations: complete");
  } else build();
}
