const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

// Screens already on the language-aware type scale (src/ui/typography.ts) and the colour
// tokens (src/ui/tokens.ts). Raw font sizes or hex colours here would drift from the scale
// again, so new ones are errors. Extend this list as more screens move over.
const onTypeScale = [
  'src/onboarding/**/*.{ts,tsx}',
  'src/auth/**/*.{ts,tsx}',
  'src/screens/**/*.{ts,tsx}',
  'app/auth/**/*.{ts,tsx}',
  'app/onboarding/**/*.{ts,tsx}',
];

module.exports = defineConfig([
  expo,
  { ignores: ['dist/**', 'dashboard-test-dist/**', '.expo/**'] },
  {
    files: onTypeScale,
    // Put back to how they looked before the type scale, on Jack's word (2 Jan 2027).
    ignores: [
      'app/auth/mobile.tsx',
      'app/auth/otp.tsx',
      'src/auth/AuthLayout.tsx',
      'src/auth/CodeSlots.tsx',
      'src/auth/FormField.tsx',
      'src/auth/copy.ts',
      'src/onboarding/ChoiceArtwork.tsx',
      'src/onboarding/ChoiceGroup.tsx',
      'src/onboarding/FreshScene.tsx',
      'src/onboarding/FreshSceneHost.tsx',
      'src/onboarding/MascotDialogue.tsx',
      'src/onboarding/OnboardingHeader.tsx',
      'src/onboarding/OnboardingShell.tsx',
      'src/onboarding/OnboardingStep.tsx',
      'src/onboarding/fresh-theme.ts',
      'src/screens/TradingPreferenceScreen.tsx',
      'src/screens/WelcomeScreen.tsx',
    ],
    rules: {
      'no-restricted-syntax': ['error',
        { selector: "Property[key.name='fontSize'] > Literal[raw=/^[0-9.]+$/]", message: 'Use AppText or textStyle(variant, locale) from src/ui/typography instead of a raw fontSize.' },
        { selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$/]', message: 'Use a colour from src/ui/tokens instead of a raw hex value.' },
      ],
    },
  },
]);
