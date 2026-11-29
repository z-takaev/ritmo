import { useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';

import { useCoins } from '../coins/CoinsProvider';
import type { CoinRates } from '../coins/ledger';
import { Button, Content, LoadState, Screen, ui } from '../components/ui';
import { DifficultyBadge } from '../tasks/DifficultyBadge';
import type { Difficulty } from '../tasks/model';
import { useTheme } from '../theme/ThemeProvider';

function RatesForm({ initial }: { initial: CoinRates }) {
  const { colors } = useTheme();
  const { saveRates } = useCoins();
  const [values, setValues] = useState({
    low: String(initial.low),
    medium: String(initial.medium),
    high: String(initial.high),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    if (saving) return;
    setError(null);
    try {
      if (Object.values(values).some((value) => !/^\d+$/.test(value.trim())))
        throw new Error(
          'Укажите целое неотрицательное число для каждого уровня.',
        );
      setSaving(true);
      await saveRates({
        low: Number(values.low),
        medium: Number(values.medium),
        high: Number(values.high),
      });
      Alert.alert(
        'Сохранено',
        'Новые тарифы применяются к следующим выполнениям.',
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : 'Не удалось сохранить тарифы.',
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={ui.stack}>
      <Text style={[ui.body, { color: colors.secondary }]}>
        Монеты за выполнение. Изменение тарифа не меняет прошлые операции.
      </Text>
      {(['low', 'medium', 'high'] as Difficulty[]).map((difficulty) => (
        <View
          key={difficulty}
          style={[ui.row, { justifyContent: 'space-between' }]}
        >
          <DifficultyBadge difficulty={difficulty} />
          <TextInput
            accessibilityLabel={`Тариф ${difficulty === 'low' ? 'низкой' : difficulty === 'medium' ? 'средней' : 'высокой'} сложности`}
            keyboardType="number-pad"
            value={values[difficulty]}
            editable={!saving}
            onChangeText={(value) =>
              setValues((previous) => ({ ...previous, [difficulty]: value }))
            }
            style={[
              ui.input,
              {
                color: colors.text,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                width: 104,
                textAlign: 'right',
              },
            ]}
          />
        </View>
      ))}
      {error && (
        <Text
          accessibilityRole="alert"
          style={[ui.body, { color: colors.danger }]}
        >
          {error}
        </Text>
      )}
      <Button
        label={saving ? 'Сохраняем…' : 'Сохранить тарифы'}
        tone="primary"
        disabled={saving}
        onPress={() => void save()}
      />
    </View>
  );
}
export function CoinSettingsScreen() {
  const { rates, loading, error, reload } = useCoins();
  return (
    <Screen bottom>
      <Content>
        <LoadState
          loading={loading}
          error={error}
          retry={() => void reload()}
        />
        {!loading && !error && <RatesForm initial={rates} />}
      </Content>
    </Screen>
  );
}
