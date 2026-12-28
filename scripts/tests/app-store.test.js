// docs/APP_STORE.md: the steps given to Apple's reviewer name things that are on screen, and the licences travel in the app.
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

// ---------- the notes for the reviewer ----------
const notes = (read("docs/APP_STORE.md").split("## Notes for the reviewer (English)")[1] || "").split("\n---\n")[1] || "";
const named = [...new Set([...notes.matchAll(/"([^"]+)"/g)].map((match) => match[1].replace(/\s+/g, " ")))];
assert.ok(named.length >= 8, `the notes name what to tap (${named.length})`);
const screens = ["app.js", "ios/texts.js", ...fs.readdirSync(path.join(ROOT, "js/ui")).map((name) => `js/ui/${name}`)].map(read).join("\n") + read("index.html");
named.forEach((name) => {
  assert.ok(screens.includes(`"${name}"`) || screens.includes(`>${name}<`), `the reviewer is told to look for "${name}", which no screen says`);
});
const at = (name) => notes.indexOf(`"${name}"`);
assert.ok(at("Start training") >= 0 && at("Start training") < at("Back to start") && at("Back to start") < at("Your games"), "a clean install shows no training modes: the notes start at the landing page");

// ---------- the licences of what only the iPhone app contains ----------
const notices = read("THIRD_PARTY_NOTICES.md");
const words = notices.replace(/\s+/g, " ");
const version = (read("ios/App/CapApp-SPM/Package.swift").match(/capacitor-swift-pm\.git", exact: "([^"]+)"/) || [])[1];
assert.ok(version && notices.includes(`version ${version}`), `the notices were checked against Capacitor ${version}`);
[
  "Copyright (c) 2022-present Drifty Co.",
  "The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.",
  "Apache Cordova Copyright 2012 The Apache Software Foundation",
  "TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION",
  "END OF TERMS AND CONDITIONS",
].forEach((text) => assert.ok(words.includes(text), `the notices carry: ${text}`));

// ---------- the privacy policy and the help page, in every language ----------
const { supported, sources } = require("../../js/ludus.js").i18n;
const TOLD = ["account.title", "account.data.title", "account.export.all", "account.import.title", "account.import.merge", "account.sync.title", "account.sync.now",
  "home.offline.title", "home.offline.prepare", "feedback.button"];
["privacy.html", "support.html"].forEach((file) => {
  const page = read(file);
  const article = (lang) => (page.match(new RegExp(`<article id="${lang}" lang="${lang}">[^]*?</article>`)) || [""])[0];
  const shape = (lang) => (article(lang).match(/<(h1|h2|ul|li|strong)\b/g) || []).join();
  supported.forEach((lang) => {
    assert.ok(page.includes(`<a href="#${lang}" lang="${lang}">`), `${file}: the link to ${lang}`);
    assert.strictEqual(shape(lang), shape("en"), `${file}: ${lang} has the parts of the English one`);
    assert.ok(article(lang).includes(`href="${file === "privacy.html" ? "support" : "privacy"}.html#${lang}"`), `${file}: ${lang} leads to the other page in ${lang}`);
    if (sources.includes(lang)) return;
    if (file === "privacy.html") assert.ok(article(lang).includes('<a href="#en">'), `${file}: ${lang} says that the English text counts`);
    // The help names what is on screen, word for word.
    const pack = path.join(ROOT, "js", "lang", `${lang}.js`);
    if (file === "privacy.html" || !fs.existsSync(pack)) return;
    require(pack);
    const plain = (text) => text.replace(/['’]/g, "’").replace(/\s/g, " ");
    TOLD.forEach((key) => assert.ok(plain(article(lang)).includes(plain(globalThis.LUDUS_LANG[lang].ui[key])), `${file} (${lang}) does not name "${globalThis.LUDUS_LANG[lang].ui[key]}" (${key})`));
  });
});

console.log("app-store.test.js passed");
