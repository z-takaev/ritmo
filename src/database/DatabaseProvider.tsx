import { SQLiteProvider, type SQLiteDatabase } from "expo-sqlite";
import { type PropsWithChildren, useCallback } from "react";

import { DATABASE_NAME, migrateDatabase } from "./migrations";
import { WelcomeRepository } from "../help/welcomeRepository";

export function DatabaseProvider({ children }: PropsWithChildren) {
  const initialize = useCallback(async (database: SQLiteDatabase) => {
    try {
      const version = await database.getFirstAsync<{ user_version: number }>(
        "PRAGMA user_version",
      );
      await migrateDatabase(database);
      // Настройки знакомства инициализируются при запуске приложения отдельно
      // от схемы: миграции и проверка старых копий не меняют пользовательские настройки.
      await new WelcomeRepository(database).initialize(
        version?.user_version === 0,
      );
    } catch (error) {
      await database.closeAsync();
      throw error;
    }
  }, []);

  // Без Suspense: новая попытка действительно открывает базу заново,
  // вместо повторного чтения закешированного отклонённого Promise.
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initialize}>
      {children}
    </SQLiteProvider>
  );
}
