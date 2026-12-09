import { SQLiteProvider, type SQLiteDatabase } from "expo-sqlite";
import { type PropsWithChildren, useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import { StartupScreen } from "../components/AppBoundary";
import { DATABASE_NAME, migrateDatabase } from "./migrations";
import { OnboardingRepository } from "../onboarding/repository";

export function DatabaseProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const initialize = useCallback(async (database: SQLiteDatabase) => {
    try {
      const version = await database.getFirstAsync<{ user_version: number }>(
        "PRAGMA user_version",
      );
      await migrateDatabase(database);
      // Настройки знакомства инициализируются при запуске приложения отдельно
      // от схемы: миграции и проверка старых копий не меняют пользовательские настройки.
      await new OnboardingRepository(database).initialize(
        version?.user_version === 0,
      );
      setReady(true);
    } catch (error) {
      await database.closeAsync();
      throw error;
    }
  }, []);

  // Без Suspense: новая попытка действительно открывает базу заново,
  // вместо повторного чтения закешированного отклонённого Promise.
  return (
    <View style={styles.container}>
      <SQLiteProvider databaseName={DATABASE_NAME} onInit={initialize}>
        {children}
      </SQLiteProvider>
      {!ready && (
        <View style={StyleSheet.absoluteFill}>
          <StartupScreen />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ container: { flex: 1 } });
