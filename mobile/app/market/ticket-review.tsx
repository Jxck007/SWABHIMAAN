import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { FreeContactTicket, type FreeContactTicketCopy, type FreeUnlockResult } from '../../src/market/FreeContactTicket';

const reviewCanvas = '#E8EDE1';
const growerArtwork = require('../../assets/market/stitch_mangoes.png');

const copy: FreeContactTicketCopy = {
  eyebrow: 'FIRST CONTACT · SWABHIMAAN',
  title: 'Unlock grower contact',
  body: 'Use your one free unlock for this grower. No wallet charge.',
  drag: 'Pull down to tear',
  confirm: 'Unlock without dragging',
  cancel: 'Cancel',
  pending: 'Waiting for confirmation…',
  failed: 'The unlock was declined. The contact is still locked.',
  uncertain: 'Confirmation is pending. The contact is still locked; do not retry yet.',
};

export default function TicketReviewRoute() {
  const { result } = useLocalSearchParams<{ result?: string }>();
  const [reduceMotion, setReduceMotion] = useState(true);
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [pending, setPending] = useState(false);
  const [requestCount, setRequestCount] = useState(0);
  const previewRequest = useRef(false);
  useEffect(() => {
    let active = true;
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    return () => { active = false; sub.remove(); };
  }, []);

  if (!__DEV__ || process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW !== '1' ||
      process.env.EXPO_PUBLIC_SWABHIMAAN_TICKET_PREVIEW !== '1') return <Redirect href="/" />;

  async function confirmPreview(): Promise<FreeUnlockResult> {
    if (previewRequest.current || confirmed) return 'unknown';
    previewRequest.current = true;
    setRequestCount(value => value + 1);
    // Local fixture only: no authentication, contact, API request or persistent
    // entitlement state. Production needs a server-owned redemption receipt.
    await new Promise(resolve => setTimeout(resolve, 400));
    previewRequest.current = false;
    if (result === 'reject') return 'rejectedBeforeRedemption';
    if (result === 'unknown') { setPending(true); return 'unknown'; }
    setConfirmed(true);
    setOpen(false);
    return 'confirmed';
  }

  return (
    <View style={styles.screen}>
      <Text testID="contact-ticket-review-request-count" style={styles.counter}>Confirmation calls: {requestCount}</Text>
      {open ? (
        <FreeContactTicket copy={copy} artwork={growerArtwork} surroundColor={reviewCanvas} reduceMotion={reduceMotion}
          onCancel={() => setOpen(false)} confirmFreeUnlock={confirmPreview} />
      ) : confirmed ? (
        <Text testID="contact-ticket-review-confirmed" style={styles.result}>Example grower contact (fixture) · Unlocked</Text>
      ) : pending ? (
        <Text testID="contact-ticket-review-pending" style={styles.result}>Contact still locked · Confirmation pending</Text>
      ) : (
        <Pressable accessibilityRole="button" style={styles.button} onPress={() => setOpen(true)}>
          <Text style={styles.buttonText}>Use free contact unlock</Text>
        </Pressable>
      )}
      <Text style={styles.note}>REVIEW ONLY · NO CONTACT OR VOUCHER USED</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: reviewCanvas, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  counter: { position: 'absolute', top: 40, color: '#4D6250', fontSize: 11 },
  note: { position: 'absolute', bottom: 38, color: '#4D6250', fontSize: 9, letterSpacing: 1 },
  result: { color: '#143624', textAlign: 'center', fontSize: 18, fontWeight: '700' },
  button: { borderRadius: 12, backgroundColor: '#164A31', paddingHorizontal: 18, minHeight: 48, justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '800' },
});
