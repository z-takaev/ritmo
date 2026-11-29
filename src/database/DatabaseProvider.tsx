import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { type PropsWithChildren, useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StartupScreen } from '../components/AppBoundary';
import { DATABASE_NAME, migrateDatabase } from './migrations';

export function DatabaseProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const initialize = useCallback(async (database: SQLiteDatabase) => {
    try {
      await migrateDatabase(database);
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
