import { useEffect, useRef } from 'react';
import { EllipsisVertical, Gavel, PackageOpen, PackagePlus, RefreshCw, Send } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import { useGrowerLocale } from '../../locale';
import { ProduceImage } from '../ProduceImage';
import { harvestAgeDays, type LotRow, type LotState } from './inventory-logic';
import { reducedMotion } from './motion';

const pillTone: Record<LotState, string> = {
  offers: 'bg-pending-surface text-pending',
  listed: 'bg-primary-fixed text-on-primary-fixed-variant',
  unlisted: 'bg-surface-container text-on-surface-variant',
  soldout: 'bg-error-container text-on-error-container',
};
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
  return { offers, status, harvested };
}

export function LotCard({ row, enter, delay, flashKey, onMain, onMore, menuOpen }: {
  row: LotRow; enter: boolean; delay: number; flashKey: number; menuOpen: boolean;
  onMain: () => void; onMore: () => void;
}) {
  const { t, unit, category, grade } = useGrowerLocale();
  const words = useLotWords();
  const ref = useRef<HTMLElement>(null);
  const { listing: item, state } = row;
  const queued = item.pendingStockUpdate;
  const meta = [item.lotCode, words.harvested(item.harvestDate)].filter(Boolean).join(' · ');

  // After a save or a new lot, this card glows once and comes into view.
  useEffect(() => {
    const card = ref.current;
    if (!flashKey || !card) return;
    card.classList.remove('inv-flash');
    void card.offsetWidth;
    card.classList.add('inv-flash');
    const box = card.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) card.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [flashKey]);

  const main = state === 'offers'
    ? { label: t(`See offers (${row.offers})`, `ஏலங்கள் (${row.offers})`, `बोलियाँ देखें (${row.offers})`), icon: Gavel, filled: true }
    : state === 'soldout' ? { label: t('Restock', 'மீண்டும் இருப்பு', 'फिर से स्टॉक'), icon: PackagePlus, filled: true }
    : state === 'unlisted' ? { label: t('List for offers', 'ஏலத்தில் சேர்', 'बोली में डालें'), icon: Send, filled: false }
    : { label: t('Update stock', 'இருப்பைப் புதுப்பி', 'स्टॉक अपडेट करें'), icon: RefreshCw, filled: false };
  const MainIcon = main.icon;

  return <article ref={ref} data-testid={`lot-card-${item.id}`} data-state={state}
    className={`tactile-card bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3 flex flex-col gap-3 ${enter ? 'inv-card-in' : ''}`}
    style={enter ? { animationDelay: `${delay}ms` } : undefined}>
    <div className="flex gap-3 min-w-0">
      <div className="relative shrink-0">
        <ProduceImage src={item.imageUrl} alt={item.name} className={`w-24 h-24 min-[600px]:w-28 min-[600px]:h-28 rounded-xl ${state === 'soldout' ? 'grayscale-[60%] opacity-80' : ''}`} />
      </div>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <h3 title={item.name} className="font-display text-[17px] font-bold text-on-surface leading-snug line-clamp-2 [overflow-wrap:anywhere]">{item.name}</h3>
        <p className="text-[13px] text-on-surface-variant leading-snug">{category(item.category)} · {grade(item.grade)}</p>
        {meta && <p className="text-[12px] text-on-surface-variant/90 leading-snug tabular-nums">{meta}</p>}
        <span data-testid="lot-status" className={`inv-pill mt-0.5 self-start inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-tight ${pillTone[state]}`}>
          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotTone[state]}`} />{words.status(row)}
        </span>
      </div>
    </div>

    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 pt-3 border-t border-surface-container-high">
      <div className="min-w-0">
        <dt className="text-[12px] font-semibold text-on-surface-variant">{t('Price', 'விலை', 'दर')}</dt>
        <dd className="font-display text-[19px] font-bold text-primary tabular-nums leading-tight [overflow-wrap:anywhere]">{formatINR(item.pricePerUnit)}<span className="text-[12px] font-normal text-on-surface-variant">/{unit(item.unit)}</span></dd>
      </div>
      <div className="min-w-0">
        <dt className="text-[12px] font-semibold text-on-surface-variant">{t('Ready', 'தயார்', 'तैयार')}</dt>
        <dd className={`font-display text-[19px] font-bold tabular-nums leading-tight [overflow-wrap:anywhere] ${state === 'soldout' ? 'text-error' : 'text-primary'}`}>{formatNumberIN(item.availableStockKg)} <span className="text-[12px] font-normal text-on-surface-variant">{unit(item.unit)}</span></dd>
      </div>
      {row.offeredQty > 0 && <div className="col-span-2 flex flex-wrap items-baseline gap-x-1.5 text-[13px]">
        <dt className="font-semibold text-on-surface-variant">{t('In offers', 'ஏலங்களில்', 'बोलियों में')}</dt>
        <dd className="font-bold text-pending tabular-nums">{formatNumberIN(row.offeredQty)} {unit(item.unit)}</dd>
      </div>}
    </dl>

    {queued && <div data-testid="lot-queued" className="rounded-xl bg-pending-surface px-3 py-2 text-pending">
      <p className="text-[13px] font-semibold tabular-nums leading-snug">{t('Update waiting', 'காத்திருக்கும் மாற்றம்', 'रुका बदलाव')}: {formatNumberIN(queued.availableStockKg)} {unit(item.unit)} · {formatINR(queued.pricePerUnit)}</p>
      <p className="text-[12px] leading-snug mt-0.5">{t('Applies when the live offer closes.', 'ஏலம் முடிந்ததும் அமலாகும்.', 'बोली बंद होने पर लागू होगा।')}</p>
    </div>}
    {state === 'soldout' && item.listedForBids !== false && <p className="flex items-start gap-1.5 text-[13px] text-on-surface-variant leading-snug"><PackageOpen size={16} aria-hidden="true" className="shrink-0 mt-px" />{t("Buyers can't send offers until you restock.", 'மீண்டும் இருப்பு சேர்க்கும் வரை ஏலம் வராது.', 'स्टॉक भरने तक बोलियाँ नहीं आएँगी।')}</p>}

    <div className="flex items-stretch gap-2">
      <button type="button" onClick={onMain} data-testid="lot-main-action"
        className={`flex-1 min-w-0 min-h-12 rounded-xl px-3 py-2 inline-flex items-center justify-center gap-1.5 text-[14px] font-semibold text-center leading-tight transition-[background-color,transform] duration-150 active:scale-[0.98] ${main.filled ? 'btn-primary-depress bg-action hover:bg-action-pressed text-on-action' : 'border border-outline bg-surface-container-lowest text-primary hover:bg-surface-container-low'}`}>
        <MainIcon size={16} className="shrink-0" aria-hidden="true" /><span className="min-w-0 line-clamp-2 [overflow-wrap:anywhere]">{main.label}</span>
      </button>
      <button type="button" onClick={onMore} aria-haspopup="dialog" aria-expanded={menuOpen} data-testid="lot-more"
        aria-label={t('More for', 'மேலும்', 'और विकल्प') + ': ' + item.name}
        className="w-12 min-h-12 shrink-0 rounded-xl border border-surface-container-high inline-flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low">
        <EllipsisVertical aria-hidden="true" size={20} />
      </button>
    </div>
  </article>;
}
