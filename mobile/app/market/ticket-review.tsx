import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { FreeContactTicket, type FreeContactTicketCopy, type FreeUnlockResult } from '../../src/market/FreeContactTicket';

import { ContactTicketGift } from '../../src/rewards/ContactTicketGift';

const reviewCanvas = '#F1F1EF';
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
  const rise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => {});
    return () => { active = false; sub.remove(); };
  }, []);

  useEffect(() => {
    if (!open || reduceMotion) { rise.setValue(reduceMotion ? 1 : 0); return; }
    const reveal = Animated.timing(rise, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    reveal.start();
    return () => reveal.stop();
  }, [open, reduceMotion, rise]);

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
        <Animated.View testID="contact-ticket-reveal-stage" style={[styles.ticketStage, {
          opacity: reduceMotion ? 1 : rise,
          transform: [{ translateY: reduceMotion ? 0 : rise.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
        }]}>
          <FreeContactTicket copy={copy} artwork={growerArtwork} surroundColor={reviewCanvas} reduceMotion={reduceMotion}
            onCancel={() => setOpen(false)} confirmFreeUnlock={confirmPreview} />
        </Animated.View>
      ) : confirmed ? (
        <Text testID="contact-ticket-review-confirmed" style={styles.result}>Example grower contact (fixture) · Unlocked</Text>
      ) : pending ? (
        <Text testID="contact-ticket-review-pending" style={styles.result}>Contact still locked · Confirmation pending</Text>
      ) : (
        <ContactTicketGift reduced={reduceMotion} onReveal={() => setOpen(true)} />
      )}
      <Text style={styles.note}>REVIEW ONLY · NO CONTACT OR VOUCHER USED</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: reviewCanvas, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  counter: { position: 'absolute', top: 0, left: 0, width: 1, height: 1, opacity: 0, overflow: 'hidden' },
  ticketStage: { width: '100%' },
  note: { position: 'absolute', bottom: 38, color: '#4D6250', fontSize: 9, letterSpacing: 1 },
  result: { color: '#143624', textAlign: 'center', fontSize: 18, fontWeight: '700' },
});
