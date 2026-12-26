import { notificationsMigration } from "../notifications/migration";
import type { SQLiteDatabase } from "expo-sqlite";

export const DATABASE_NAME = "ritmo.db";

// Минимальный интерфейс для проверки миграций на SQLite без нативных модулей.
export interface MigrationConnection {
  execAsync(sql: string): Promise<void>;
  getFirstAsync<T>(sql: string): Promise<T | null>;
}

export interface MigrationDatabase extends MigrationConnection {
  withExclusiveTransactionAsync(
    task: (transaction: MigrationConnection) => Promise<void>,
  ): Promise<void>;
}

type Migration = { version: number; sql: string };

export const migrations: readonly Migration[] = [
  {
    version: 1,
    sql: `CREATE TABLE app_metadata (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  INSERT INTO app_metadata (key, value)
  VALUES ('created_at', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));`,
  },
  {
    version: 2,
    sql: `CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL CHECK (length(trim(title)) > 0),
    description TEXT NOT NULL DEFAULT '',
    scheduled_date TEXT CHECK (scheduled_date IS NULL OR (length(scheduled_date) = 10 AND scheduled_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')),
    priority TEXT CHECK (priority IS NULL OR priority IN ('low', 'normal', 'high')),
    completed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX tasks_scheduled_date ON tasks (scheduled_date);
  CREATE INDEX tasks_completed_at ON tasks (completed_at);`,
  },
  {
    version: 3,
    sql: `ALTER TABLE tasks ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
    WITH ordered AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY (completed_at IS NOT NULL), (scheduled_date IS NULL), scheduled_date,
        CASE priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 WHEN 'low' THEN 2 ELSE 3 END, id DESC) - 1 AS position
      FROM tasks
    )
    UPDATE tasks SET sort_order = (SELECT position FROM ordered WHERE ordered.id = tasks.id);
    CREATE INDEX tasks_sort_order ON tasks (sort_order, id);`,
  },
  {
    version: 4,
    sql: `ALTER TABLE tasks ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'medium'
      CHECK (difficulty IN ('low', 'medium', 'high'));`,
  },
  {
    version: 5,
    sql: `CREATE TABLE habits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('low', 'medium', 'high')),
      reward_override INTEGER CHECK (reward_override IS NULL OR reward_override >= 0),
      created_date TEXT NOT NULL,
      archived_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE habit_schedules (
      habit_id INTEGER NOT NULL REFERENCES habits(id),
      effective_from TEXT NOT NULL,
      weekdays TEXT NOT NULL,
      PRIMARY KEY (habit_id, effective_from)
    );
    CREATE TABLE habit_marks (
      habit_id INTEGER NOT NULL REFERENCES habits(id),
      date TEXT NOT NULL,
      completed INTEGER NOT NULL CHECK (completed IN (0, 1)),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (habit_id, date)
    );
    CREATE INDEX habit_marks_date ON habit_marks(date);`,
  },
  {
    version: 6,
    sql: `ALTER TABLE tasks ADD COLUMN reward_override INTEGER CHECK (reward_override IS NULL OR reward_override >= 0);
      ALTER TABLE habits ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE habits ADD COLUMN deleted_at TEXT;
      WITH ordered AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id DESC) - 1 AS position FROM habits)
      UPDATE habits SET sort_order = (SELECT position FROM ordered WHERE ordered.id = habits.id);
      CREATE INDEX habits_sort_order ON habits(sort_order, id);
      CREATE TABLE coin_rates (
        difficulty TEXT PRIMARY KEY NOT NULL CHECK (difficulty IN ('low', 'medium', 'high')),
        amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount >= 0)
      );
      INSERT INTO coin_rates VALUES ('low', 5), ('medium', 10), ('high', 20);
      CREATE TABLE coin_operations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        operation_key TEXT NOT NULL UNIQUE,
        source_key TEXT NOT NULL,
        source_type TEXT NOT NULL CHECK (source_type IN ('task', 'habit', 'spend')),
        source_id INTEGER,
        source_date TEXT,
        cycle INTEGER NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('earn', 'reversal', 'spend')),
        amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer'),
        label TEXT NOT NULL,
        created_at TEXT NOT NULL,
        reverses_id INTEGER UNIQUE REFERENCES coin_operations(id),
        UNIQUE (source_key, cycle, kind),
        CHECK ((kind = 'earn' AND amount >= 0 AND reverses_id IS NULL)
          OR (kind = 'reversal' AND amount <= 0 AND reverses_id IS NOT NULL)
          OR (kind = 'spend' AND amount < 0 AND reverses_id IS NULL))
      );
      CREATE INDEX coin_source ON coin_operations(source_key, id);`,
  },
  {
    version: 7,
    sql: `CREATE TABLE goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK (type IN ('goal', 'reward', 'wish')),
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      condition TEXT NOT NULL DEFAULT '',
      reward TEXT NOT NULL DEFAULT '',
      target INTEGER NOT NULL CHECK (typeof(target) = 'integer' AND target > 0),
      progress INTEGER NOT NULL DEFAULT 0 CHECK (typeof(progress) = 'integer' AND progress >= 0 AND progress <= target),
      price INTEGER NOT NULL DEFAULT 0 CHECK (typeof(price) = 'integer' AND price >= 0),
      purchased_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      CHECK (type != 'wish' OR price > 0),
      CHECK (type != 'reward' OR length(trim(reward)) > 0)
    );
    CREATE TABLE goal_purchases (
      goal_id INTEGER PRIMARY KEY REFERENCES goals(id),
      operation_id INTEGER NOT NULL UNIQUE REFERENCES coin_operations(id)
    );`,
  },
  {
    version: 8,
    sql: `UPDATE goals SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
      WHERE type = 'goal' AND deleted_at IS NULL;`,
  },
  {
    version: 9,
    sql: `CREATE TABLE app_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      theme TEXT NOT NULL CHECK (theme IN ('system', 'light', 'dark'))
    );
    INSERT INTO app_settings VALUES (1, 'system');
    ALTER TABLE tasks ADD COLUMN reminder_time TEXT
      CHECK (reminder_time IS NULL OR (scheduled_date IS NOT NULL AND length(reminder_time) = 5 AND reminder_time GLOB '[0-2][0-9]:[0-5][0-9]' AND substr(reminder_time, 1, 2) < '24'));`,
  },
  {
    version: 10,
    sql: `PRAGMA defer_foreign_keys = ON;
    ALTER TABLE goals ADD COLUMN repeatable INTEGER NOT NULL DEFAULT 0 CHECK (repeatable IN (0, 1) AND (repeatable = 0 OR type = 'wish'));
    CREATE TABLE saved_goal_purchases AS SELECT * FROM goal_purchases;
    DROP TABLE goal_purchases;
    CREATE TABLE coin_operations_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operation_key TEXT NOT NULL UNIQUE,
      source_key TEXT NOT NULL,
      source_type TEXT NOT NULL CHECK (source_type IN ('task', 'habit', 'spend', 'adjustment')),
      source_id INTEGER,
      source_date TEXT,
      cycle INTEGER NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('earn', 'reversal', 'spend', 'adjustment')),
      amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer'),
      label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      reverses_id INTEGER UNIQUE REFERENCES coin_operations_new(id),
      UNIQUE (source_key, cycle, kind),
      CHECK ((kind = 'earn' AND amount >= 0 AND reverses_id IS NULL)
        OR (kind = 'reversal' AND amount <= 0 AND reverses_id IS NOT NULL)
        OR (kind = 'spend' AND amount < 0 AND reverses_id IS NULL)
        OR (kind = 'adjustment' AND source_type = 'adjustment' AND source_id IS NULL AND source_date IS NULL AND reverses_id IS NULL))
    );
    INSERT INTO coin_operations_new SELECT * FROM coin_operations;
    UPDATE sqlite_sequence SET seq = MAX(seq, COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'coin_operations'), 0)) WHERE name = 'coin_operations_new';
    DROP TABLE coin_operations;
    ALTER TABLE coin_operations_new RENAME TO coin_operations;
    CREATE INDEX coin_source ON coin_operations(source_key, id);
    CREATE TABLE goal_purchases (
      goal_id INTEGER NOT NULL REFERENCES goals(id),
      operation_id INTEGER PRIMARY KEY REFERENCES coin_operations(id)
    );
    INSERT INTO goal_purchases SELECT * FROM saved_goal_purchases;
    DROP TABLE saved_goal_purchases;
    CREATE INDEX goal_purchase_goal ON goal_purchases(goal_id);`,
  },
  {
    version: 11,
    sql: `ALTER TABLE goals ADD COLUMN deadline TEXT CHECK (deadline IS NULL OR (length(deadline) = 10 AND deadline GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'));
      ALTER TABLE goals ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
      WITH ordered AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) - 1 AS position FROM goals)
      UPDATE goals SET sort_order = (SELECT position FROM ordered WHERE ordered.id = goals.id);
      CREATE INDEX goals_sort_order ON goals(sort_order, id);`,
  },
  {
    version: 12,
    sql: `ALTER TABLE tasks ADD COLUMN deleted_at TEXT;
      ALTER TABLE habits ADD COLUMN repeatable INTEGER NOT NULL DEFAULT 0 CHECK (repeatable IN (0, 1));
      CREATE TABLE habit_marks_new (
        habit_id INTEGER NOT NULL REFERENCES habits(id),
        date TEXT NOT NULL,
        completed INTEGER NOT NULL CHECK (completed IN (0, 1)),
        updated_at TEXT NOT NULL,
        count INTEGER NOT NULL CHECK (typeof(count) = 'integer' AND count >= 0 AND (completed = 1) = (count > 0)),
        PRIMARY KEY (habit_id, date)
      );
      INSERT INTO habit_marks_new SELECT habit_id, date, completed, updated_at, completed FROM habit_marks;
      DROP TABLE habit_marks;
      ALTER TABLE habit_marks_new RENAME TO habit_marks;
      CREATE INDEX habit_marks_date ON habit_marks(date);
      CREATE TABLE habit_mark_requests (
        request_key TEXT PRIMARY KEY NOT NULL,
        habit_id INTEGER NOT NULL REFERENCES habits(id),
        date TEXT NOT NULL,
        expected_count INTEGER NOT NULL CHECK (expected_count >= 0),
        count INTEGER NOT NULL CHECK (count >= 0),
        created_at TEXT NOT NULL
      );`,
  },
  {
    version: 13,
    sql: `ALTER TABLE tasks ADD COLUMN checklist TEXT NOT NULL DEFAULT '[]'
      CHECK (json_valid(checklist) AND json_type(checklist) = 'array');`,
  },
  {
    version: 14,
    sql: `PRAGMA defer_foreign_keys = ON;
    CREATE TABLE saved_goal_purchases AS SELECT * FROM goal_purchases;
    DROP TABLE goal_purchases;
    CREATE TABLE coin_operations_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      operation_key TEXT NOT NULL UNIQUE,
      source_key TEXT NOT NULL,
      source_type TEXT NOT NULL CHECK (source_type IN ('task', 'habit', 'spend', 'adjustment')),
      source_id INTEGER,
      source_date TEXT,
      cycle INTEGER NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('earn', 'reversal', 'spend', 'adjustment', 'refund')),
      amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer'),
      label TEXT NOT NULL,
      created_at TEXT NOT NULL,
      reverses_id INTEGER UNIQUE REFERENCES coin_operations_new(id),
      UNIQUE (source_key, cycle, kind),
      CHECK ((kind = 'earn' AND amount >= 0 AND reverses_id IS NULL)
        OR (kind = 'reversal' AND amount <= 0 AND reverses_id IS NOT NULL)
        OR (kind = 'spend' AND amount < 0 AND reverses_id IS NULL)
        OR (kind = 'refund' AND source_type = 'spend' AND amount > 0 AND reverses_id IS NOT NULL)
        OR (kind = 'adjustment' AND source_type = 'adjustment' AND source_id IS NULL AND source_date IS NULL AND reverses_id IS NULL))
    );
    INSERT INTO coin_operations_new SELECT * FROM coin_operations;
    UPDATE sqlite_sequence SET seq = MAX(seq, COALESCE((SELECT seq FROM sqlite_sequence WHERE name = 'coin_operations'), 0)) WHERE name = 'coin_operations_new';
    DROP TABLE coin_operations;
    ALTER TABLE coin_operations_new RENAME TO coin_operations;
    CREATE INDEX coin_source ON coin_operations(source_key, id);
    CREATE TABLE goal_purchases (
      goal_id INTEGER NOT NULL REFERENCES goals(id),
      operation_id INTEGER PRIMARY KEY REFERENCES coin_operations(id)
    );
    INSERT INTO goal_purchases SELECT * FROM saved_goal_purchases;
    DROP TABLE saved_goal_purchases;
    CREATE INDEX goal_purchase_goal ON goal_purchases(goal_id);`,
  },
  {
    version: 15,
    sql: `CREATE TABLE projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      color TEXT NOT NULL CHECK (length(color) = 7 AND substr(color, 1, 1) = '#' AND substr(color, 2) NOT GLOB '*[^0-9A-Fa-f]*'),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX projects_sort_order ON projects(sort_order, id);
    ALTER TABLE tasks ADD COLUMN project_id INTEGER REFERENCES projects(id);
    CREATE INDEX tasks_project ON tasks(project_id);`,
  },
  { version: 16, sql: notificationsMigration },
  {
    version: 17,
    sql: `ALTER TABLE tasks ADD COLUMN matrix_quadrant TEXT
      CHECK (matrix_quadrant IS NULL OR matrix_quadrant IN ('do', 'plan', 'delegate', 'review'));
    UPDATE app_metadata SET value = json_insert(value, '$[#]', 'Matrix')
      WHERE key = 'side_menu' AND NOT EXISTS
        (SELECT 1 FROM json_each(app_metadata.value) WHERE value = 'Matrix');`,
  },
  {
    version: 18,
    sql: `CREATE TABLE task_series (
      id INTEGER PRIMARY KEY,
      start_date TEXT NOT NULL,
      end_date TEXT,
      weekdays TEXT NOT NULL,
      template TEXT NOT NULL,
      project_id INTEGER REFERENCES projects(id)
    );
    ALTER TABLE tasks ADD COLUMN series_id INTEGER REFERENCES task_series(id);
    ALTER TABLE tasks ADD COLUMN occurrence_date TEXT;
    CREATE UNIQUE INDEX tasks_occurrence ON tasks(series_id, occurrence_date);
    CREATE UNIQUE INDEX tasks_series_day ON tasks(series_id, scheduled_date)
      WHERE deleted_at IS NULL AND series_id IS NOT NULL;`,
  },
  {
    version: 19,
    sql: `ALTER TABLE tasks ADD COLUMN completion_xp INTEGER NOT NULL DEFAULT 0
      CHECK (completion_xp IN (0,5,10,20));
    UPDATE tasks SET completion_xp=CASE difficulty WHEN 'low' THEN 5 WHEN 'high' THEN 20 ELSE 10 END
      WHERE completed_at IS NOT NULL;
    CREATE TRIGGER task_experience AFTER UPDATE OF completed_at ON tasks
    WHEN OLD.completed_at IS NOT NEW.completed_at
    BEGIN
      UPDATE tasks SET completion_xp=CASE WHEN NEW.completed_at IS NULL THEN 0
        WHEN NEW.difficulty='low' THEN 5 WHEN NEW.difficulty='high' THEN 20 ELSE 10 END WHERE id=NEW.id;
    END;
    ALTER TABLE habit_marks ADD COLUMN mark_xp TEXT;
    UPDATE habit_marks SET mark_xp=(
      WITH RECURSIVE ticks(n) AS (SELECT 1 WHERE habit_marks.count>0
        UNION ALL SELECT n+1 FROM ticks WHERE n<habit_marks.count)
      SELECT json_group_array(CASE h.difficulty WHEN 'low' THEN 5 WHEN 'high' THEN 20 ELSE 10 END)
      FROM ticks JOIN habits h ON h.id=habit_marks.habit_id
    );
    CREATE TRIGGER habit_first_experience AFTER INSERT ON habit_marks WHEN NEW.mark_xp IS NULL
    BEGIN
      UPDATE habit_marks SET mark_xp=(SELECT json_array(CASE difficulty WHEN 'low' THEN 5
        WHEN 'high' THEN 20 ELSE 10 END) FROM habits WHERE id=NEW.habit_id)
        WHERE habit_id=NEW.habit_id AND date=NEW.date;
    END;
    CREATE TRIGGER habit_experience AFTER UPDATE OF count ON habit_marks WHEN NEW.count != OLD.count
    BEGIN
      UPDATE habit_marks SET mark_xp=CASE
        WHEN NEW.count=0 THEN '[]'
        WHEN NEW.count<OLD.count THEN json_remove(OLD.mark_xp, '$[#-1]')
        ELSE json_insert(OLD.mark_xp, '$[#]', (SELECT CASE difficulty WHEN 'low' THEN 5
          WHEN 'high' THEN 20 ELSE 10 END FROM habits WHERE id=NEW.habit_id)) END
        WHERE habit_id=NEW.habit_id AND date=NEW.date;
    END;`,
  },
  {
    version: 20,
    sql: `CREATE TABLE habit_pauses (
    habit_id INTEGER NOT NULL REFERENCES habits(id),
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL CHECK(end_date > start_date),
    PRIMARY KEY (habit_id,start_date)
  );`,
  },
  {
    version: 21,
    sql: `ALTER TABLE habit_pauses RENAME TO dated_habit_pauses;
    CREATE TABLE habit_pauses (
      habit_id INTEGER NOT NULL REFERENCES habits(id),
      start_date TEXT NOT NULL,
      end_date TEXT CHECK(end_date IS NULL OR end_date > start_date),
      PRIMARY KEY (habit_id, start_date)
    );
    INSERT INTO habit_pauses (habit_id, start_date, end_date)
      SELECT habit_id, start_date, end_date FROM dated_habit_pauses;
    DROP TABLE dated_habit_pauses;`,
  },
];

export const SCHEMA_VERSION = migrations.at(-1)?.version ?? 0;

export async function applyMigrations(
  database: MigrationDatabase,
): Promise<void> {
  await database.execAsync(
    "PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;",
  );
  await database.withExclusiveTransactionAsync(async (transaction) => {
    const current = await transaction.getFirstAsync<{ user_version: number }>(
      "PRAGMA user_version",
    );
    if (!current) throw new Error("Не удалось определить версию базы данных.");
    if (current.user_version > SCHEMA_VERSION) {
      throw new Error(
        "База создана более новой версией Ritmo. Обновите приложение.",
      );
    }
    for (const migration of migrations) {
      if (migration.version <= current.user_version) continue;
      await transaction.execAsync(migration.sql);
      await transaction.execAsync(`PRAGMA user_version = ${migration.version}`);
    }
  });
}

export async function migrateDatabase(database: SQLiteDatabase): Promise<void> {
  await applyMigrations(database);
}
