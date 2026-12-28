"use strict";

// The translated languages: every text of the app has its translation, made from the English it has today, with the same
// tokens, counts and moves; and js/lang/*.js is what data/i18n/ gives.
const assert = require("assert");
const { LANGS, check, problem, packText } = require("../build-lang.js");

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
