// Триггеры записывают события в той же транзакции, что и исходное действие.
export const notificationsMigration = `CREATE TABLE notifications (
  event_key TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('task', 'habit', 'goal')),
  entity_id INTEGER NOT NULL CHECK (entity_id > 0),
  created_at TEXT NOT NULL,
  read_at TEXT,
  deleted_at TEXT
);
CREATE INDEX notifications_visible ON notifications(deleted_at, created_at);
CREATE TRIGGER notification_coin_event AFTER INSERT ON coin_operations
WHEN NEW.source_id IS NOT NULL AND NEW.kind IN ('earn', 'reversal', 'spend', 'refund')
BEGIN
  INSERT INTO notifications VALUES ('coin:' || NEW.id,
    CASE NEW.kind WHEN 'earn' THEN CASE NEW.source_type WHEN 'habit' THEN 'Привычка выполнена' ELSE 'Задача выполнена' END
      WHEN 'reversal' THEN 'Выполнение отменено' WHEN 'spend' THEN 'Награда куплена' ELSE 'Покупка отменена' END,
    NEW.label, CASE NEW.source_type WHEN 'spend' THEN 'goal' ELSE NEW.source_type END,
    NEW.source_id, NEW.created_at, NULL, NULL);
END;
CREATE TRIGGER notification_goal_event AFTER UPDATE OF progress ON goals
WHEN NEW.type != 'wish' AND NEW.deleted_at IS NULL AND (NEW.progress = NEW.target) != (OLD.progress = OLD.target)
BEGIN
  INSERT INTO notifications VALUES ('goal:' || lower(hex(randomblob(16))),
    CASE WHEN NEW.progress = NEW.target THEN 'Цель выполнена' ELSE 'Выполнение цели отменено' END,
    NEW.title, 'goal', NEW.id, NEW.updated_at, NULL, NULL);
END;`;
