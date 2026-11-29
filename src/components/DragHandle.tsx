import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppIcon } from './AppIcon';

export function DragHandle({
  label,
  drag,
  disabled,
  canMoveUp,
  canMoveDown,
  onMove,
}: {
  label: string;
  drag: () => void;
  disabled?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMove?: (direction: -1 | 1) => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Изменить порядок: ${label}`}
      accessibilityHint="Удерживайте и перетащите. Доступны действия поднять и опустить."
      accessibilityState={{ disabled }}
      disabled={disabled}
      accessibilityActions={[
        ...(canMoveUp ? [{ name: 'moveUp', label: 'Поднять' }] : []),
        ...(canMoveDown ? [{ name: 'moveDown', label: 'Опустить' }] : []),
      ]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'moveUp' && canMoveUp) onMove?.(-1);
        if (nativeEvent.actionName === 'moveDown' && canMoveDown) onMove?.(1);
      }}
      onLongPress={drag}
      delayLongPress={180}
      style={styles.handle}
    >
      <AppIcon name="grip" color={colors.secondary} size={22} />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  handle: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
