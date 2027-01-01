import { type ThemeColors, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { StyleSheet, View } from 'react-native';
import { Screen } from '../ui/Screen';
import { ActionButton } from '../ui/ActionButton';

export function DevelopmentScreen({ title, message, onBack, badge = "", backLabel = "Back to Welcome", headingFont, bodyFont }: {
  title: string; message: string; onBack: () => void; badge?: string; backLabel?: string; headingFont?: string; bodyFont?: string;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <Screen>
      <View style={styles.layout}>
        <View style={styles.copy}>
          {!!badge && <Text style={[styles.marker, bodyFont && { fontFamily: bodyFont }]}>{badge}</Text>}
          <Text accessibilityRole="header" style={[styles.heading, headingFont && { fontFamily: headingFont }]}>{title}</Text>
          <Text style={[styles.message, bodyFont && { fontFamily: bodyFont }]}>{message}</Text>
        </View>
        <ActionButton label={backLabel} labelFontFamily={bodyFont} onPress={onBack} variant="secondary" />
      </View>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  layout: { flexGrow: 1, paddingVertical: space.xxl, justifyContent: 'space-between', gap: space.xxl },
  copy: { gap: space.md },
  marker: { ...type.caption, color: colors.secondary },
  heading: { ...type.headline, color: colors.text },
  message: { ...type.body, color: colors.secondary },
});
