import { useEffect, useRef } from 'react';
import { EllipsisVertical } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import { useGrowerLocale } from '../../locale';
import { ProduceImage } from '../ProduceImage';
import { harvestAgeDays, type LotRow, type LotState } from './inventory-logic';
import { reducedMotion } from './motion';

const pillText: Record<LotState, string> = { offers: 'text-pending', listed: 'text-primary', unlisted: 'text-on-surface-variant', soldout: 'text-error' };
const dotTone: Record<LotState, string> = { offers: 'bg-pending', listed: 'bg-primary', unlisted: 'bg-outline', soldout: 'bg-error' };

export function useLotWords() {
  const { t } = useGrowerLocale();
  const offers = (n: number) => n === 1 ? t('1 offer', '1 ஏலம்', '1 बोली') : t(`${n} offers`, `${n} ஏலங்கள்`, `${n} बोलियाँ`);
  const status = (row: LotRow) => row.state === 'offers' ? offers(row.offers)
    : row.state === 'listed' ? t('Listed', 'பட்டியலில்', 'सूची में')
    : row.state === 'unlisted' ? t('Not listed', 'பட்டியலில் இல்லை', 'सूची में नहीं')
    : t('Sold out', 'விற்றுத் தீர்ந்தது', 'बिक गया');
  const harvested = (date: string) => {
    const days = harvestAgeDays(date);
    if (days === null) return null;
    return days === 0 ? t('Harvested today', 'இன்று அறுவடை', 'आज कटाई')
      : days === 1 ? t('Harvested yesterday', 'நேற்று அறுவடை', 'कल कटाई')
      : t(`Harvested ${days} days ago`, `${days} நாள் முன் அறுவடை`, `${days} दिन पहले कटाई`);
  };
  const action = (row: LotRow) => row.state === 'offers' ? t(`See offers (${row.offers})`, `ஏலங்கள் (${row.offers})`, `बोलियाँ देखें (${row.offers})`)
    : row.state === 'soldout' ? t('Restock', 'மீண்டும் இருப்பு', 'फिर से स्टॉक')
    : row.state === 'unlisted' ? t('List for offers', 'ஏலத்தில் சேர்', 'बोली में डालें')
    : t('Update stock', 'இருப்பைப் புதுப்பி', 'स्टॉक अपडेट करें');
  return { offers, status, harvested, action };
}

/**
 * One lot in the two-column Inventory, drawn like a Market lot card: a square photo with the
 * status and the main action over it, the price and stock on one line, then the name.
 * Tapping the card opens the lot's sheet, as a Market card opens its lot.
 */
export function LotCard({ row, enter, delay, flashKey, onMain, onOpen, menuOpen }: {
  row: LotRow; enter: boolean; delay: number; flashKey: number; menuOpen: boolean;
  onMain: () => void; onOpen: () => void;
}) {
  const { t, unit } = useGrowerLocale();
  const words = useLotWords();
  const ref = useRef<HTMLElement>(null);
  const { listing: item, state } = row;
  const queued = item.pendingStockUpdate;
  const u = unit(item.unit);
  const meta = queued ? { text: `${t('Update waiting', 'காத்திருக்கும் மாற்றம்', 'रुका बदलाव')}: ${formatNumberIN(queued.availableStockKg)} ${u} · ${formatINR(queued.pricePerUnit)}`, tone: 'text-pending', id: 'lot-queued' }
    : row.offeredQty > 0 ? { text: `${t('In offers', 'ஏலங்களில்', 'बोलियों में')}: ${formatNumberIN(row.offeredQty)} ${u}`, tone: 'text-pending', id: 'lot-offered' }
    : state === 'soldout' && item.listedForBids !== false ? { text: t('Restock to get offers', 'ஏலம் பெற இருப்பு சேர்க்கவும்', 'बोलियों के लिए स्टॉक भरें'), tone: 'text-on-surface-variant', id: 'lot-soldout-note' }
    : { text: words.harvested(item.harvestDate) ?? item.lotCode, tone: 'text-on-surface-variant', id: 'lot-meta' };
  const strong = state === 'offers' || state === 'soldout';

  // After a save or a new lot, this card's photo glows once and the card comes into view.
  useEffect(() => {
    const card = ref.current, frame = card?.querySelector<HTMLElement>('[data-lot-frame]');
    if (!flashKey || !card || !frame) return;
    frame.classList.remove('inv-flash');
    void frame.offsetWidth;
    frame.classList.add('inv-flash');
    const box = card.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) card.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [flashKey]);

  return <article ref={ref} data-testid={`lot-card-${item.id}`} data-state={state} className={`relative min-w-0 ${enter ? 'inv-card-in' : ''}`}
    style={enter ? { animationDelay: `${delay}ms` } : undefined}>
    <button type="button" onClick={onOpen} data-testid="lot-open" aria-haspopup="dialog" className="block w-full text-left rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <div data-lot-frame className="relative aspect-square w-full rounded-2xl overflow-hidden bg-secondary-container">
        <ProduceImage src={item.imageUrl} alt={item.name} className={`w-full h-full border-0 ${state === 'soldout' ? 'grayscale-[70%] opacity-75' : ''}`} />
      </div>
      <span className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-1.5">
        <span className="font-display text-[16px] leading-[22px] font-bold text-primary tabular-nums [overflow-wrap:anywhere]">{formatINR(item.pricePerUnit)}/{u}</span>
        <span className={`text-[12px] leading-[18px] tabular-nums ${state === 'soldout' ? 'text-error font-semibold' : 'text-on-surface-variant'}`}>{formatNumberIN(item.availableStockKg)} {u}</span>
      </span>
      <h3 title={item.name} className="font-display text-[13px] leading-[18px] font-bold text-on-surface line-clamp-2 [overflow-wrap:anywhere]">{item.name}</h3>
      <span data-testid={meta.id} className={`block mt-0.5 text-[12px] leading-[17px] ${meta.tone}`}>{meta.text}</span>
    </button>

    {/* Status and the two actions sit over the photo, outside the card's own button, as on a Market card. */}
    <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square flex flex-col justify-between">
      <div className="flex items-start justify-between min-w-0">
        <span data-testid="lot-status" className={`inv-pill m-2 mr-0 min-w-0 inline-flex items-center gap-1 rounded-full bg-surface-container-lowest/95 px-2 py-1 text-[12px] font-semibold leading-tight shadow-xs ${pillText[state]}`}>
          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotTone[state]}`} /><span className="min-w-0 [overflow-wrap:anywhere]">{words.status(row)}</span>
        </span>
        <button type="button" onClick={onOpen} aria-haspopup="dialog" aria-expanded={menuOpen} data-testid="lot-more"
          aria-label={t('More for', 'மேலும்', 'और विकल्प') + ': ' + item.name}
          className="pointer-events-auto w-12 h-12 shrink-0 inline-flex items-center justify-center">
          <span className="w-8 h-8 rounded-full bg-surface-container-lowest text-primary inline-flex items-center justify-center shadow-xs"><EllipsisVertical aria-hidden="true" size={16} /></span>
        </button>
      </div>
      <div className="flex justify-end">
        <button type="button" onClick={onMain} data-testid="lot-main-action"
          className="pointer-events-auto min-h-12 max-w-full px-1.5 inline-flex items-center justify-center">
          <span className={`min-h-[34px] max-w-full rounded-xl px-3 py-1.5 inline-flex items-center text-[13px] leading-[18px] font-semibold text-center [overflow-wrap:anywhere] shadow-xs ${strong ? 'bg-action text-on-action' : 'bg-surface-container-lowest text-primary border border-outline'}`}>{words.action(row)}</span>
        </button>
      </div>
    </div>
  </article>;
}
