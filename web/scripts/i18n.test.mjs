import ts from "typescript";

import { literalTranslationKeys } from "./i18n-keys.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

test("literal translation keys use TypeScript escapes and allow comments before the key", () => {
  const source = String.raw`
    t('Caf\u00e9');
    t("Save\x21");
    t(/* translators */ "Open");
  `;
  assert.deepEqual(literalTranslationKeys("labels.ts", source), ["Café", "Save!", "Open"]);
});

test("TSX checks static templates and nested calls but skips examples, methods and dynamic keys", () => {
  const source = `
    // t("Removed")
    const example = 't("Example")';
    other.t("Method");
    t("Prefix " + suffix);
    t(\`Count \${n}\`);
    const view = <p>{t(\`Ready\`)}{t(key, { label: t("Name") })}</p>;
  `;
  assert.deepEqual(literalTranslationKeys("view.tsx", source), ["Ready", "Name"]);
});

const sourceURL = new URL("../src/i18n/index.ts", import.meta.url);
const loadRelative = createRequire(sourceURL);
const require = (id) => loadRelative(id === "./ru-plurals" ? "./ru-plurals.ts" : id);
const code = ts.transpileModule(readFileSync(sourceURL, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true },
}).outputText;

function load({
  saved = null,
  languages = ["en-US"],
  language = "en-US",
  blocked = false,
  server = false,
  auto = true,
} = {}) {
  const writes = [];
  let reloads = 0;
  const context = { exports: {}, require, process: { env: auto ? { NEXT_PUBLIC_ARTEX_LOCALE: "auto" } : {} } };
  if (!server) {
    context.document = { documentElement: { lang: "en" } };
    context.window = {
      localStorage: {
        getItem(key) {
          assert.equal(key, "artex.locale");
          if (blocked) throw new Error("Storage blocked");
          return saved;
        },
        setItem(key, value) {
          if (blocked) throw new Error("Storage blocked");
          writes.push([key, value]);
        },
      },
      navigator: { languages, language },
      location: {
        reload: () => {
          reloads++;
        },
      },
    };
  }
  vm.runInNewContext(code, context, { filename: "i18n/index.js" });
  return { api: context.exports, document: context.document, writes, reloads: () => reloads };
}

test("the RU edition starts in Russian and respects explicit language choices", () => {
  const { api } = load({ server: true, auto: false });
  assert.equal(api.locale, "ru");
  assert.equal(api.intlLocale, "ru-RU");
  assert.equal(api.t("Sign in"), "Войти");
  assert.equal(api.t("{count} tasks", { count: 21 }), "21 задача");
  assert.equal(api.t("{count} tasks", { count: 12 }), "12 задач");
  for (const options of [{}, { languages: ["tr-TR"] }, { blocked: true }, { saved: "unknown" }]) {
    const browser = load({ auto: false, ...options });
    assert.equal(browser.api.locale, "ru");
    assert.equal(browser.document.documentElement.lang, "ru");
  }
  assert.equal(load({ auto: false, saved: "en", languages: ["ru-RU"] }).api.locale, "en");
  assert.equal(load({ auto: false, saved: "zh-CN" }).api.locale, "zh-CN");
});

test("automatic mode prerenders English and unknown keys fall back safely", () => {
  const { api } = load({ server: true });
  assert.equal(api.locale, "en");
  assert.equal(api.intlLocale, "en-US");
  assert.equal(api.t("Unknown {value}", { value: 3 }), "Unknown 3");
});

test("Russian is selectable, persists and takes precedence over browser detection", () => {
  const state = load();
  assert.ok(state.api.LOCALES.some(({ code, label }) => code === "ru" && label === "Русский"));
  state.api.setLocale("ru");
  assert.deepEqual(state.writes, [["artex.locale", "ru"]]);
  assert.equal(state.reloads(), 1);

  const { api, document } = load({ saved: "ru", languages: ["en-US"] });
  assert.equal(api.locale, "ru");
  assert.equal(document.documentElement.lang, "ru");
  assert.equal(api.intlLocale, "ru-RU");
  assert.equal(api.t("Language"), "Язык");
  assert.equal(api.t("Sign in"), "Войти");
  assert.equal(api.t("Task #{id}", { id: 7 }), "Задача №7");
  assert.equal(api.t("Unknown {value}", { value: 3 }), "Unknown 3");
  assert.equal(load({ saved: "en", languages: ["ru-RU"] }).api.locale, "en");
});

test("Russian browser variants resolve on a fresh install and with blocked storage", () => {
  for (const lang of ["ru", "ru-RU", "RU-kz", "ru-BY"]) {
    assert.equal(load({ languages: [lang, "en-US"] }).api.locale, "ru");
  }
  assert.equal(load({ blocked: true, languages: ["de-DE", "ru-RU"] }).api.locale, "ru");
  assert.equal(load({ languages: null, language: "ru-RU" }).api.locale, "ru");
});

test("saved Chinese preference wins and sets the document and Intl locale", () => {
  const { api, document } = load({ saved: "zh-CN", languages: ["tr-TR"] });
  assert.equal(api.locale, "zh-CN");
  assert.equal(api.intlLocale, "zh-CN");
  assert.equal(document.documentElement.lang, "zh-CN");
  assert.equal(api.t("Language"), "语言");
  assert.equal(api.t("{count} tasks", { count: 3 }), "3 个任务");
  assert.equal(api.t("Task #{id}"), "任务 #{id}");
  assert.equal(api.t("constructor"), "constructor");
  assert.equal(api.t("toString"), "toString");
  assert.equal(api.t("__proto__"), "__proto__");
  assert.equal(api.t("{count} tasks", Object.create({ count: 3 })), "{count} 个任务");
});

test("Chinese browser tags, fallback languages, invalid preferences and blocked storage", () => {
  for (const tag of ["zh", "zh-CN", "zh-SG", "zh-Hans-CN", "ZH-cn"]) {
    assert.equal(load({ languages: [tag] }).api.locale, "zh-CN");
  }
  assert.equal(load({ saved: "invalid", languages: ["de-DE", "zh-CN"] }).api.locale, "zh-CN");
  assert.equal(load({ blocked: true, languages: ["zh-CN"] }).api.locale, "zh-CN");
  assert.equal(load({ languages: null, language: "zh-CN" }).api.locale, "zh-CN");
  assert.equal(load({ languages: [], language: "zh-CN" }).api.locale, "en");
  assert.equal(load({ languages: ["de-DE"] }).api.locale, "en");
});

test("Traditional Chinese browser tags use the Taiwan dictionary", () => {
  for (const tag of ["zh-TW", "zh-Hant", "zh-Hant-TW", "ZH-hk", "zh-MO", "zh-Hant-HK"]) {
    const { api, document } = load({ languages: ["de-DE", tag] });
    assert.equal(api.locale, "zh-TW");
    assert.equal(api.intlLocale, "zh-TW");
    assert.equal(document.documentElement.lang, "zh-TW");
    assert.equal(api.t("Language"), "語言");
    assert.equal(api.t("{count} tasks", { count: 3 }), "3 個任務");
  }
  assert.equal(load({ languages: ["zh-Hans-TW"] }).api.locale, "zh-CN");
  assert.equal(load({ saved: "zh-CN", languages: ["zh-TW"] }).api.locale, "zh-CN");
  assert.equal(load({ saved: "zh-TW", languages: ["zh-CN"] }).api.locale, "zh-TW");
});

test("saved Brazilian Portuguese preference wins and sets the document and Intl locale", () => {
  const { api, document } = load({ saved: "pt-BR", languages: ["tr-TR"] });
  assert.equal(api.locale, "pt-BR");
  assert.equal(api.intlLocale, "pt-BR");
  assert.equal(document.documentElement.lang, "pt-BR");
  assert.equal(api.t("Language"), "Idioma");
  assert.equal(api.t("{count} tasks", { count: 3 }), "3 tarefas");
  assert.equal(api.t("Task #{id}", { id: 7 }), "Tarefa #7");
  assert.equal(api.t("constructor"), "constructor");
  assert.equal(api.t("__proto__"), "__proto__");
});

test("Portuguese browser tags, fallback languages and blocked storage", () => {
  for (const tag of ["pt", "pt-BR", "pt-PT", "PT-br"]) {
    assert.equal(load({ languages: [tag] }).api.locale, "pt-BR");
  }
  assert.equal(load({ saved: "invalid", languages: ["de-DE", "pt-BR"] }).api.locale, "pt-BR");
  assert.equal(load({ blocked: true, languages: ["pt-BR"] }).api.locale, "pt-BR");
  assert.equal(load({ languages: null, language: "pt-BR" }).api.locale, "pt-BR");
  assert.equal(load({ languages: [], language: "pt-BR" }).api.locale, "en");
});

test("saved French preference wins and sets the document and Intl locale", () => {
  const { api, document } = load({ saved: "fr", languages: ["tr-TR"] });
  assert.equal(api.locale, "fr");
  assert.equal(api.intlLocale, "fr-FR");
  assert.equal(document.documentElement.lang, "fr");
  assert.equal(api.t("Language"), "Langue");
  assert.equal(api.t("{count} tasks", { count: 3 }), "3 tâches");
  assert.equal(api.t("Task #{id}", { id: 7 }), "Tâche #7");
  assert.equal(api.t("constructor"), "constructor");
  assert.equal(api.t("__proto__"), "__proto__");
});

test("French browser tags, fallback languages and blocked storage", () => {
  for (const tag of ["fr", "fr-FR", "fr-CA", "fr-BE", "FR-ch"]) {
    assert.equal(load({ languages: [tag] }).api.locale, "fr");
  }
  assert.equal(load({ saved: "invalid", languages: ["de-DE", "fr-FR"] }).api.locale, "fr");
  assert.equal(load({ blocked: true, languages: ["fr-FR"] }).api.locale, "fr");
  assert.equal(load({ languages: null, language: "fr-FR" }).api.locale, "fr");
  assert.equal(load({ languages: [], language: "fr-FR" }).api.locale, "en");
});

test("existing English and Turkish preferences and formatting are preserved", () => {
  const english = load({ saved: "en", languages: ["zh-CN"] }).api;
  const turkish = load({ saved: "tr", languages: ["zh-CN"] }).api;
  assert.equal(english.locale, "en");
  assert.equal(english.t("Language"), "Language");
  assert.equal(turkish.locale, "tr");
  assert.equal(turkish.intlLocale, "tr-TR");
  assert.equal(turkish.t("Language"), "Dil");
  assert.equal(load({ languages: ["tr-TR"] }).api.locale, "tr");
});

test("switching persists the existing storage key and reloads once", () => {
  const state = load();
  state.api.setLocale("en");
  assert.equal(state.reloads(), 0);
  state.api.setLocale("zh-CN");
  assert.deepEqual(state.writes, [["artex.locale", "zh-CN"]]);
  assert.equal(state.reloads(), 1);
  const blocked = load({ blocked: true });
  assert.doesNotThrow(() => blocked.api.setLocale("zh-CN"));
  assert.equal(blocked.reloads(), 1);
});

test("switching to Traditional Chinese persists the locale and reloads once", () => {
  const state = load();
  state.api.setLocale("zh-TW");
  assert.deepEqual(state.writes, [["artex.locale", "zh-TW"]]);
  assert.equal(state.reloads(), 1);
});

test("switching to Brazilian Portuguese persists the locale and reloads once", () => {
  const state = load();
  state.api.setLocale("pt-BR");
  assert.deepEqual(state.writes, [["artex.locale", "pt-BR"]]);
  assert.equal(state.reloads(), 1);
});

test("switching to French persists the locale and reloads once", () => {
  const state = load();
  state.api.setLocale("fr");
  assert.deepEqual(state.writes, [["artex.locale", "fr"]]);
  assert.equal(state.reloads(), 1);
});
