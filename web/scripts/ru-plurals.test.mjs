import ts from "typescript";

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = new URL("../src/i18n/ru-plurals.ts", import.meta.url);
const code = ts.transpileModule(readFileSync(source, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const exports = {};
vm.runInNewContext(code, { exports });
const { russianPlural } = exports;
const dictionary = JSON.parse(readFileSync(new URL("../src/i18n/locales/ru.json", import.meta.url), "utf8"));

test("Russian counters use the last two digits including the teens", () => {
  for (const [noun, counts] of [
    ["задача", [1, 21, 101, 1001]],
    ["задачи", [2, 3, 4, 22, 104]],
    ["задач", [0, 5, 10, 11, 12, 13, 14, 19, 20, 111, 114]],
  ]) {
    for (const n of counts) assert.equal(russianPlural("{count} tasks", n), `{count} ${noun}`, String(n));
  }
});

test("elapsed time, confirmations and results agree with the counter", () => {
  for (const [key, variants] of [
    ["{count} minutes ago", ["{count} минуту назад", "{count} минуты назад", "{count} минут назад"]],
    ["{count} hours ago", ["{count} час назад", "{count} часа назад", "{count} часов назад"]],
    ["{count} days ago", ["{count} день назад", "{count} дня назад", "{count} дней назад"]],
    [
      "Delete {count} selected tasks?",
      ["Удалить {count} выбранную задачу?", "Удалить {count} выбранные задачи?", "Удалить {count} выбранных задач?"],
    ],
    ["Uploaded {count} files", ["Загружен {count} файл", "Загружено {count} файла", "Загружено {count} файлов"]],
    [
      "Deleted {count} tasks ({details})",
      ["Удалена {count} задача ({details})", "Удалено {count} задачи ({details})", "Удалено {count} задач ({details})"],
    ],
  ]) {
    assert.ok(Object.hasOwn(dictionary, key), key);
    for (const [i, n] of [21, 22, 11].entries()) assert.equal(russianPlural(key, n), variants[i], key);
  }
});

test("all plural templates preserve the original placeholders", () => {
  const slots = (s) => s.match(/\{\w+\}/g).sort();
  for (const key of Object.keys(dictionary)) {
    if (!key.includes("{count}") || russianPlural(key, 1) === undefined) continue;
    for (const n of [1, 2, 5]) assert.deepEqual(slots(russianPlural(key, n)), slots(key), key);
  }
});

test("other keys and non-integer counts keep the dictionary fallback", () => {
  for (const key of ["{count} / page", "Unknown {count}", "toString", "__proto__"]) {
    assert.equal(russianPlural(key, 2), undefined);
  }
  for (const n of [1.5, Number.NaN, Infinity]) assert.equal(russianPlural("{count} tasks", n), undefined);
});
