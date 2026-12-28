"use strict";

// The translated languages: every text of the app has its translation, made from the English it has today, with the same
// tokens, counts and moves; and js/lang/*.js is what data/i18n/ gives.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { LANGS, check, problem, packText, sources } = require("../build-lang.js");

const bad = (lang, id, en, text) => assert.ok(problem(lang, id, en, text), `${lang}: "${text}" should not pass for "${en}"`);
const good = (lang, id, en, text) => assert.strictEqual(problem(lang, id, en, text), "", text);

good("fr", "a", "{n} games", "{n} {n|partie|parties}");
good("ru", "a", "{n} games", "{n} {n|партия|партии|партий}");
bad("ru", "a", "{n} games", "{n} {n|партия|партий}");
bad("fr", "a", "{n} games", "des parties");
bad("fr", "a", "Hello {name}", "Bonjour {nom}");
good("de", "a.one", "1 position", "{n} Stellung");
good("de", "a", "15.Bxh7+ wins", "15.Bxh7+ gewinnt");
bad("de", "a", "15.Bxh7+ wins", "15.Lxh7+ gewinnt");
bad("it", "a", "Play [Nf3]", "Gioca Nf3");
bad("it", "a", "Play", " ");

// Every key written in the code reaches the translators, however late it is registered.
const root = path.join(__dirname, "..", "..");
const files = ["app.js"].concat(["js", "js/ui"].flatMap((dir) => fs.readdirSync(path.join(root, dir)).filter((name) => name.endsWith(".js")).map((name) => `${dir}/${name}`)));
files.forEach((file) => {
  const keys = Array.from(fs.readFileSync(path.join(root, file), "utf8").matchAll(/^\s*"([a-zA-Z][\w-]*(?:\.[\w-]+)+)": ["`]/gm), (match) => match[1]);
  assert.deepStrictEqual(keys.filter((key) => !sources().ui[key] && !/\.(com|org)$/.test(key)), [], `${file}: texts nobody translates`);
});
assert.ok(sources().ui["cdata.difficulty.1"] && sources().ui["spoken.K"], "the keys made in code too");

const problems = check();
assert.deepStrictEqual(problems, [], `\n${problems.join("\n")}\nSee docs/TRANSLATIONS.md`);

// Each file runs on its own and says which language it is.
LANGS.forEach((lang) => {
  const page = {};
  new Function("globalThis", packText(lang))(page);
  assert.deepStrictEqual(Object.keys(page.LUDUS_LANG), [lang]);
  assert.ok(page.LUDUS_LANG[lang].ui["shell.nav.home"], `${lang}: no texts`);
  assert.ok(Object.keys(page.LUDUS_LANG[lang].openings.families).length > 40, `${lang}: few names of openings`);
});

console.log(`lang.test.js passed (${LANGS.join(", ")})`);
