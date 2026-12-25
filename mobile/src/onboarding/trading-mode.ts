import type { TradingRole } from './copy';

export type TradingMode = 'buyer' | 'grower';

/** Role is the account preference; mode is the currently open trading workspace. */
export function resolveTradingMode(role: TradingRole, saved: unknown): TradingMode {
  if (role === 'both') return saved === 'grower' ? 'grower' : 'buyer';
  return role;
}
