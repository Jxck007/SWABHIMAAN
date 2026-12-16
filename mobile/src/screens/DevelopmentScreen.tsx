import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '../ui/Screen';
import { ActionButton } from '../ui/ActionButton';
import { colors, space, type } from '../ui/tokens';

export function DevelopmentScreen({ title, message, onBack, badge = "Development placeholder", backLabel = "Back to Welcome", headingFont, bodyFont }: {
  title: string; message: string; onBack: () => void; badge?: string; backLabel?: string; headingFont?: string; bodyFont?: string;
}) {
  return (
    <Screen>
      <View style={styles.layout}>
        <View style={styles.copy}>
          <Text style={[styles.marker, bodyFont && { fontFamily: bodyFont }]}>{badge}</Text>
          <Text accessibilityRole="header" style={[styles.heading, headingFont && { fontFamily: headingFont }]}>{title}</Text>
          <Text style={[styles.message, bodyFont && { fontFamily: bodyFont }]}>{message}</Text>
        </View>
        <ActionButton label={backLabel} labelFontFamily={bodyFont} onPress={onBack} variant="secondary" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  layout: { flexGrow: 1, paddingVertical: space.xxl, justifyContent: 'space-between', gap: space.xxl },
  copy: { gap: space.md },
  marker: { ...type.caption, color: colors.secondary },
  heading: { ...type.headline, color: colors.text },
  message: { ...type.body, color: colors.secondary },
});
