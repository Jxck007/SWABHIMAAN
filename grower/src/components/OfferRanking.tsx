import { useMemo } from 'react';
import { formatINR, formatNumberIN } from '../data/seedData';
import { bestMix, rankOffers } from '../domain/offerRanking';
import { useGrowerLocale } from '../locale';
import type { BidRecord, ProduceListing } from '../types';

/** Lots with more than one open offer: who pays most per unit, and which offers together earn the most. */
export function OfferRanking({ bids, listings, nowMs, onReview }: { bids: BidRecord[]; listings: ProduceListing[]; nowMs: number; onReview: (bid: BidRecord) => void }) {
  const { t, unit } = useGrowerLocale();
  const lots = useMemo(() => listings.map(lot => ({ lot, ranked: rankOffers(bids, lot.id, nowMs) })).filter(item => item.ranked.length > 1), [bids, listings, nowMs]);
  if (lots.length === 0) return null;
  return <div className="space-y-3" data-testid="offer-ranking">
    {lots.map(({ lot, ranked }) => {
      const stock = lot.availableStockKg, u = unit(lot.unit);
      const mix = bestMix(ranked, stock), picked = new Set(mix.map(offer => offer.bid.id));
      const wanted = ranked.reduce((sum, offer) => sum + offer.quantity, 0);
      const value = mix.reduce((sum, offer) => sum + offer.total, 0), sold = mix.reduce((sum, offer) => sum + offer.quantity, 0);
      return <section key={lot.id} className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-3 space-y-2">
        <h3 className="font-display text-[15px] font-bold text-on-surface">{lot.name} · {ranked.length} {t('offers', 'விலைகள்', 'बोलियाँ')}</h3>
        <ol className="space-y-1">
          {ranked.map((offer, i) => <li key={offer.bid.id} data-testid={`offer-rank-${i + 1}`}>
            <button type="button" onClick={() => onReview(offer.bid)} className="flex w-full min-h-12 items-center gap-2 rounded-xl px-2 text-left hover:bg-surface-container">
              <span className="w-6 shrink-0 text-[13px] font-bold text-primary">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <strong className="block text-[14px] text-on-surface">{formatINR(offer.rate)}/{u}</strong>
                <span className="block text-[12px] text-on-surface-variant">{formatNumberIN(offer.quantity)} {u} · {formatINR(offer.total)}</span>
              </span>
              {picked.has(offer.bid.id) && wanted > stock && <span className="shrink-0 rounded-full bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">{t('Best mix', 'சிறந்த சேர்க்கை', 'सबसे अच्छा मेल')}</span>}
            </button>
          </li>)}
        </ol>
        <p className="text-[12px] leading-[18px] text-on-surface-variant" data-testid="offer-mix">
          {wanted <= stock
            ? t(`Your stock covers every offer: ${formatINR(value)} in all.`, `உங்கள் இருப்பு அனைத்திற்கும் போதும்: மொத்தம் ${formatINR(value)}.`, `आपका स्टॉक सभी बोलियों के लिए काफ़ी है: कुल ${formatINR(value)}।`)
            : t(`Best mix earns ${formatINR(value)} for ${formatNumberIN(sold)} of ${formatNumberIN(stock)} ${u}.`, `சிறந்த சேர்க்கை: ${formatNumberIN(stock)} ${u}-இல் ${formatNumberIN(sold)}-க்கு ${formatINR(value)}.`, `सबसे अच्छा मेल: ${formatNumberIN(stock)} में से ${formatNumberIN(sold)} ${u} पर ${formatINR(value)}।`)}
        </p>
      </section>;
    })}
  </div>;
}
