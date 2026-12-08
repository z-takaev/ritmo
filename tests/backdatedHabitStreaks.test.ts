import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMigrations } from "../src/database/migrations";
import { habitStats } from "../src/habits/model";
import { HabitRepository } from "../src/habits/repository";
import { openTestDatabase } from "./sqlite";

for (const repeatable of [false, true]) {
  test(`задняя отметка соединяет серию, отмена разрывает, перезагрузка сохраняет результат; repeatable=${repeatable}`, async () => {
    const database = openTestDatabase();
    try {
      await applyMigrations(database.adapter);
      const repository = new HabitRepository(database.adapter);
      // Создана в среду; прошлые пятница и понедельник тоже доступны.
      await repository.create(
        {
          title: "Читать",
          weekdays: [1, 3, 5],
          difficulty: "medium",
          rewardOverride: null,
          repeatable,
        },
        "2026-12-09",
      );
      const id = (await repository.list())[0].id;
      const stats = async () =>
        habitStats(
          (await new HabitRepository(database.adapter).list())[0],
          "2026-12-09",
        );
      await repository.setCompleted(id, "2026-12-04", true, "2026-12-09");
      await repository.setCompleted(id, "2026-12-09", true, "2026-12-09");
      assert.equal((await stats()).current, 1);
      await repository.setCompleted(id, "2026-12-07", true, "2026-12-09");
      assert.equal((await stats()).current, 3);
      assert.equal((await stats()).best, 3);
      assert.equal(
        await repository.setCompleted(id, "2026-12-07", true, "2026-12-09"),
        false,
      );
      if (repeatable) {
        await repository.setCount(
          id,
          "2026-12-07",
          2,
          1,
          "extra",
          "2026-12-09",
        );
        assert.equal((await stats()).current, 3);
        await repository.setCount(
          id,
          "2026-12-07",
          1,
          2,
          "undo-extra",
          "2026-12-09",
        );
        assert.equal((await stats()).current, 3);
      }
      await repository.setCompleted(id, "2026-12-07", false, "2026-12-09");
      assert.equal((await stats()).current, 1);
      assert.equal((await stats()).best, 1);
      await repository.setCompleted(id, "2026-12-07", true, "2026-12-09");
      await repository.update(
        id,
        {
          title: "Книга",
          weekdays: [2, 4],
          difficulty: "medium",
          rewardOverride: null,
          repeatable,
        },
        "2026-12-10",
        "2026-12-09",
      );
      assert.equal((await stats()).current, 3);
      await repository.setCompleted(id, "2026-12-09", false, "2026-12-09");
      assert.equal((await stats()).current, 2); // Сегодня ещё можно выполнить.
      assert.equal(
        habitStats((await repository.list())[0], "2026-12-10").current,
        0,
      );
    } finally {
      database.native.close();
    }
  });
}
