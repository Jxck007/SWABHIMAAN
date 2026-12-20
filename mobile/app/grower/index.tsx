import { Redirect } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { previewAuth } from '../../src/auth/service';
import { useAuthDraft } from '../../src/auth/state';
import { useOnboardingPreferences } from '../../src/onboarding/preferences';

const GROWER_URL = process.env.EXPO_PUBLIC_GROWER_URL ?? 'http://localhost:3000/';

export default function GrowerDashboardRoute() {
  const { marketReady } = useAuthDraft();
  const { role } = useOnboardingPreferences();

  if (!previewAuth || !marketReady) return <Redirect href="/" />;
  if (role !== 'grower') return <Redirect href="/market" />;

  if (Platform.OS === 'web') {
    return (
      <View style={styles.container} testID="grower-dashboard">
        <iframe
          src={GROWER_URL}
          title="AgriConnect Grower Dashboard"
          style={iframeStyle}
        />
      </View>
    );
  }

  return (
    <View style={styles.container} testID="grower-dashboard">
      <WebView source={{ uri: GROWER_URL }} style={styles.webview} />
    </View>
  );
}

const iframeStyle: React.CSSProperties = {
  width: '100%',
  height: '100%',
  border: 'none',
  display: 'block',
};

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', height: '100%' },
  webview: { flex: 1 },
});
