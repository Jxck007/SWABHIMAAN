from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[2]
FORBIDDEN=re.compile(r"\b(?:sample|demo|prototype|mock|development placeholder|review only|test service)\b|மாதிரி|முன்னோட்டம்|சோதனைத் திரை|नमूना|परीक्षण स्क्रीन",re.I)
FILES=['mobile/src/auth/copy.ts','mobile/src/profile/copy.ts','mobile/src/setup/identity-copy.ts','mobile/src/setup/identity-review-copy.ts','mobile/src/setup/business-copy.ts','mobile/src/rewards/reward-copy.ts','mobile/src/onboarding/copy.ts','grower/src/components/modals/produce-photo-copy.ts']
for file in FILES:
 s=(ROOT/file).read_text()
 # match keys and literal values, rather than internal identifiers
 for m in re.finditer(r"""\b\w+\s*:\s*(['"])(.*?)\1""",s):
  assert not FORBIDDEN.search(m.group(2)),(file,m.group(2))
assert 'sample-welcome-note' not in (ROOT/'mobile/src/screens/WelcomeScreen.tsx').read_text()
assert 'publicAccessOnly && previewAuth' in (ROOT/'mobile/app/auth/mobile.tsx').read_text()
assert 'export const publicAccessOnly = false;' in (ROOT/'mobile/src/auth/service.ts').read_text()
assert "'export const publicAccessOnly = true;'" in (ROOT/'scripts/web-review/prepare.py').read_text()
assert "'Mobile number'" in (ROOT/'mobile/src/auth/copy.ts').read_text()
assert "'Verify OTP'" in (ROOT/'mobile/src/auth/copy.ts').read_text()
assert "phone:'Access number'" not in (ROOT/'mobile/src/auth/copy.ts').read_text()
assert "code:'Access code'" not in (ROOT/'mobile/src/auth/copy.ts').read_text()
assert 'prefix={PHONE_PREFIX}' in (ROOT/'mobile/app/auth/mobile.tsx').read_text()
assert 'Do not enter or upload real identity details' in (ROOT/'mobile/src/setup/identity-review-copy.ts').read_text()
assert 'No voucher has been issued' in (ROOT/'mobile/src/rewards/reward-copy.ts').read_text()
print('PASS copy dictionaries, welcome, sign-in, identity and reward disclosures')
