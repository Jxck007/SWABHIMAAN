import contract from '../../assets/mascot/approved-events.json';

export const segments = {
  ...contract.states,
  welcome: [132, 227],
  speech: [486, 526],
  decide: [526, 580],
  phone: [580, 618],
  otp: [618, 658],
} as const;

export const cues = {
  ...contract.events as Record<keyof typeof contract.events, keyof typeof segments>,
  languageSpeak: 'speech',
  tradeIntroMount: 'decide',
  phoneGesture: 'phone',
  otpArrival: 'otp',
} as const satisfies Record<string, keyof typeof segments>;

export type Segment = keyof typeof segments;
export const holdsPose = (segment: Segment) => segment === 'phone' || segment === 'otp';
