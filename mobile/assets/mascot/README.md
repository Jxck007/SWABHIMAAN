The approved app mascot Lottie and event map are unchanged exports from the owner-reviewed SWABHIMAAN mascot v2 review bundle. The existing static fallback exactly matches its neutral-frame artwork. Welcome uses only the existing welcome and idle segments, after the original launch overlay clears. Other onboarding screens are unchanged. Verify native playback against the browser review on a real phone before release.

The original reviewed player remains unchanged. Rebuild the app's derived player with
`node tools/mascot/build-onboarding.mjs`. It keeps the original eyes, body and Welcome
frames, adds an English/Tamil/Hindi-neutral speaking gesture, thinking pose, and two
phone/OTP cues, and ships only one animation payload to the app. Gestures use semantic
screen/selection events; there is no dependency on a phone number, code, or user identity.
