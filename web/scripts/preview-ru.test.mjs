import assert from "node:assert/strict";
import test from "node:test";

test("the Russian demo shows localized sample tasks and matching categories", async () => {
  process.env.NEXT_PUBLIC_ARTEX_LOCALE = "ru";
  const { tasks, taskCategories } = await import("../src/lib/mock/data.ts");
  assert.ok(tasks.length >= 4);
  for (const task of tasks) {
    for (const value of [task.name, task.category_name, task.description, task.goal]) assert.match(value, /[а-яё]/i);
    assert.equal(task.category_name, taskCategories.find((category) => category.id === task.category_id)?.name);
  }
});
