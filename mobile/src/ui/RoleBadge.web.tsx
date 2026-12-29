import { useId } from 'react';

import { Image } from 'react-native';
import { tradingPreferenceBadgeSources, type RoleBadgeKind } from './roleBadgeArtwork';
export type { RoleBadgeKind } from './roleBadgeArtwork';

const ANIM_CSS = `
@keyframes swRoleBuyerBasket{0%,100%{transform:translateY(0px) rotate(0deg)}25%{transform:translateY(-1.2px) rotate(-2.1deg)}75%{transform:translateY(-1.2px) rotate(2.1deg)}}
@keyframes swRoleGrowerSprout{0%,100%{transform:rotate(-3.6deg)}50%{transform:rotate(3.6deg)}}
@keyframes swRoleSunPulse{0%,100%{opacity:.22;transform:scale(.95)}50%{opacity:.50;transform:scale(1.06)}}
@keyframes swRoleArrowRight{0%,100%{transform:translateX(-0.65px)}50%{transform:translateX(0.65px)}}
@keyframes swRoleArrowLeft{0%,100%{transform:translateX(0.65px)}50%{transform:translateX(-0.65px)}}
.sw-role-badge{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;transition:transform 200ms cubic-bezier(.22,1,.36,1)}
.sw-role-badge.is-active{transform:scale(1.04)}
.sw-role-buyer-g{transform-box:fill-box;transform-origin:center 72%;animation:swRoleBuyerBasket 3.2s ease-in-out infinite}
.sw-role-grower-g{transform-box:fill-box;transform-origin:center bottom;animation:swRoleGrowerSprout 3.4s ease-in-out infinite}
.sw-role-sun{transform-box:fill-box;transform-origin:center;animation:swRoleSunPulse 3.4s ease-in-out infinite}
.sw-role-both-sprout{transform-box:fill-box;transform-origin:52% 96%;animation:swRoleGrowerSprout 3.6s ease-in-out infinite}
.sw-role-both-basket{transform-box:fill-box;transform-origin:center 75%;animation:swRoleBuyerBasket 3.8s ease-in-out infinite}
.sw-role-arrow-r{animation:swRoleArrowRight 2.2s ease-in-out infinite}
.sw-role-arrow-l{animation:swRoleArrowLeft 2.2s ease-in-out infinite}
.sw-role-illustration{display:inline-flex;transform-origin:center 72%;animation:swRoleBuyerBasket 3.2s ease-in-out infinite}
.sw-role-illustration.is-grower{transform-origin:center bottom;animation:swRoleGrowerSprout 3.4s ease-in-out infinite}
.sw-role-illustration.is-both{animation-duration:3.8s}
@media (prefers-reduced-motion: reduce){
  .sw-role-illustration{animation:none!important}
  .sw-role-badge,.sw-role-buyer-g,.sw-role-grower-g,.sw-role-sun,.sw-role-both-sprout,.sw-role-both-basket,.sw-role-arrow-r,.sw-role-arrow-l{animation:none!important;transition:none!important}
}
`;

export function RoleBadge({
  role,
  size = 44,
  active = false,
  testID,
  tradingPreference = false,
}: {
  role: RoleBadgeKind;
  size?: number;
  active?: boolean;
  testID?: string;
  tradingPreference?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <span
      data-testid={testID}
      aria-hidden="true"
      className={`sw-role-badge${active ? ' is-active' : ''}`}
      style={{ width: size, height: size, pointerEvents: 'none' }}
    >
      <style>{ANIM_CSS}</style>
      {tradingPreference ? (
        <span className={`sw-role-illustration is-${role}`}>
          <Image source={tradingPreferenceBadgeSources[role]} resizeMode="contain" style={{ width: size, height: size }} accessible={false} />
        </span>
      ) : role === 'buyer' ? (
        <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <defs>
            <clipPath id={`bc-${uid}`}><circle cx="32" cy="32" r="29" /></clipPath>
          </defs>
          <circle cx="32" cy="32" r="29.2" fill="#EBF4CA" stroke="#164A31" strokeOpacity="0.18" strokeWidth="1.6" />
          <g clipPath={`url(#bc-${uid})`}>
            <g className="sw-role-buyer-g">
              <path d="M21 30C21 19 25.5 14 32 14C38.5 14 43 19 43 30" stroke="#164A31" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M31.5 29C31 22 35.5 17.5 42.5 17C42.5 24 38 28.5 31.5 29Z" fill="#2F815C" stroke="#164A31" strokeWidth="2" strokeLinejoin="round" />
              <path d="M34 26.5L39.5 20.5" stroke="#C6E94D" strokeWidth="1.6" strokeLinecap="round" />
              <circle cx="36.5" cy="29.5" r="5.6" fill="#C6E94D" stroke="#164A31" strokeWidth="2" />
              <circle cx="25.5" cy="28.5" r="6.5" fill="#C8553D" stroke="#164A31" strokeWidth="2.1" />
              <path d="M23.5 26C24.2 24.8 25.3 24.4 26.2 24.5" stroke="#FFFEF7" strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M25.5 22.2V19.6" stroke="#164A31" strokeWidth="2" strokeLinecap="round" />
              <path d="M13.5 31.5H50.5L46.4 47.6C45.8 49.9 43.8 51.5 41.4 51.5H22.6C20.2 51.5 18.2 49.9 17.6 47.6L13.5 31.5Z" fill="#F4B84A" stroke="#164A31" strokeWidth="2.6" strokeLinejoin="round" />
              <path d="M15.4 34.5H48.6L47.7 37.8H16.3L15.4 34.5Z" fill="#DF9F32" fillOpacity="0.55" />
              <path d="M23.5 38.2L25.2 46.2M32 38.2V46.2M40.5 38.2L38.8 46.2" stroke="#164A31" strokeWidth="2.3" strokeLinecap="round" />
              <path d="M11.5 31.5H52.5" stroke="#164A31" strokeWidth="3.4" strokeLinecap="round" />
            </g>
          </g>
        </svg>
      ) : role === 'grower' ? (
        <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <circle cx="32" cy="32" r="29.2" fill="#EBF4CA" stroke="#164A31" strokeOpacity="0.18" strokeWidth="1.6" />
          <g transform="translate(0, 1.5)">
            <circle className="sw-role-sun" cx="32" cy="24" r="12.5" fill="#F4B84A" />
            <g className="sw-role-grower-g">
              <path d="M32 41V24" stroke="#164A31" strokeWidth="3.1" strokeLinecap="round" />
              <path d="M31.5 31C20.5 31 15 24.5 14.5 16.5C23.5 16.2 31.2 21.2 31.5 31Z" fill="#2F815C" stroke="#164A31" strokeWidth="2.3" strokeLinejoin="round" />
              <path d="M20.5 21.5L29 29" stroke="#C6E94D" strokeWidth="1.7" strokeLinecap="round" />
              <path d="M32.5 27.5C32.8 18 39 13 49 12.8C48.8 21.2 42.5 27.2 32.5 27.5Z" fill="#C6E94D" stroke="#164A31" strokeWidth="2.3" strokeLinejoin="round" />
              <path d="M43 17.8L35 25.4" stroke="#164A31" strokeOpacity="0.7" strokeWidth="1.7" strokeLinecap="round" />
            </g>
            <path d="M16.5 44.5C18.5 38.2 24.5 34.8 32 34.8C39.5 34.8 45.5 38.2 47.5 44.5C47.8 45.6 47 46.8 45.8 46.8H18.2C17 46.8 16.2 45.6 16.5 44.5Z" fill="#8B5E34" stroke="#164A31" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M22.5 42.2C25.5 39.8 28.6 39 32 39C35.4 39 38.5 39.8 41.5 42.2" stroke="#F4B84A" strokeOpacity="0.72" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M12.5 46.8H51.5" stroke="#164A31" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" width={size} height={size} fill="none">
          <circle cx="32" cy="32" r="29.2" fill="#EBF4CA" stroke="#164A31" strokeOpacity="0.18" strokeWidth="1.6" />
          <circle className="sw-role-sun" cx="40.5" cy="19.5" r="9.5" fill="#F4B84A" />
          <g transform="translate(26.5, 5.5)">
            <g className="sw-role-both-sprout">
              <path d="M14 29.5V14.5" stroke="#164A31" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M13.6 20C6.5 20 3 15.5 2.8 10C8.5 9.8 13.4 13.3 13.6 20Z" fill="#2F815C" stroke="#164A31" strokeWidth="2" strokeLinejoin="round" />
              <path d="M14.4 18C14.6 11.7 18.8 8 25 8C24.8 14 20.6 17.8 14.4 18Z" fill="#C6E94D" stroke="#164A31" strokeWidth="2" strokeLinejoin="round" />
            </g>
          </g>
          <g transform="translate(7.5, 20.5)">
            <g className="sw-role-both-basket">
              <path d="M9 12C9 5.8 12.2 3 16.5 3C20.8 3 24 5.8 24 12" stroke="#164A31" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="13" cy="11.2" r="4.3" fill="#C8553D" stroke="#164A31" strokeWidth="1.8" />
              <circle cx="20.2" cy="11.8" r="3.7" fill="#C6E94D" stroke="#164A31" strokeWidth="1.7" />
              <path d="M4.2 13.5H28.8L26.2 24.4C25.7 26.2 24.2 27.4 22.4 27.4H10.6C8.8 27.4 7.3 26.2 6.8 24.4L4.2 13.5Z" fill="#F4B84A" stroke="#164A31" strokeWidth="2.3" strokeLinejoin="round" />
              <path d="M11.8 17.6L12.8 23.2M21.2 17.6L20.2 23.2" stroke="#164A31" strokeWidth="2" strokeLinecap="round" />
              <path d="M3 13.5H30" stroke="#164A31" strokeWidth="2.8" strokeLinecap="round" />
            </g>
          </g>
          <circle cx="42.5" cy="42.5" r="8.8" fill="#164A31" stroke="#FFFEF7" strokeWidth="2" />
          <g className="sw-role-arrow-r">
            <path d="M38.2 40.4H45.8M43.6 38L46.1 40.4L43.6 42.8" stroke="#C6E94D" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g className="sw-role-arrow-l">
            <path d="M46.8 44.6H39.2M41.4 42.2L38.9 44.6L41.4 47" stroke="#FFFEF7" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      )}
    </span>
  );
}
