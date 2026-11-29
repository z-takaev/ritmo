import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '../theme/ThemeProvider';
import { radius, spacing } from '../theme/tokens';

type SectionScreenProps = {
  title: string;
  subtitle: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  emptyTitle: string;
  description: string;
};

export function SectionScreen({
  title,
  subtitle,
  icon,
  emptyTitle,
  description,
}: SectionScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {title}
          </Text>
          <Text style={[styles.subtitle, { color: colors.secondary }]}>
            {subtitle}
          </Text>
        </View>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[styles.icon, { backgroundColor: colors.accentSurface }]}
          >
            <Ionicons
              name={icon}
              size={30}
              color={colors.accent}
              accessible={false}
            />
          </View>
          <Text
            accessibilityRole="header"
            style={[styles.cardTitle, { color: colors.text }]}
          >
            {emptyTitle}
          </Text>
          <Text style={[styles.description, { color: colors.secondary }]}>
            {description}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    padding: spacing.lg,
    gap: spacing.xl,
    flexGrow: 1,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  header: { gap: spacing.sm, paddingTop: spacing.lg },
  title: { fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 16, lineHeight: 24 },
  card: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: spacing.md,
  },
  icon: {
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 21, fontWeight: '600' },
  description: { fontSize: 16, lineHeight: 25 },
});
