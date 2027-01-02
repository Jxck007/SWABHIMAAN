import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, SearchX, X } from 'lucide-react';
import { formatINR, formatINRCompact, formatNumberIN } from '../data/seedData';
import { useGrowerLocale } from '../locale';
import type { BidRecord, ProduceListing } from '../types';
import { filterCounts, lotRows, matchesFilter, sortRows, stockValue, summaryRows, visibleFilters, type LotFilter, type LotRow, type SummaryRow } from './inventory/inventory-logic';
import { LotCard } from './inventory/LotCard';
import { LotActionsSheet, UnlistSheet } from './inventory/LotSheets';
import { useTweenedNumber } from './inventory/motion';
import { StateMascot } from './StateMascot';

interface MyStockViewProps {
  query?: string;
  listings: ProduceListing[];
  bids: BidRecord[];
  /** A lot the grower just saved or added: its card glows once. The key changes on every save. */
  flash?: { id: string; key: number } | null;
  /** Shown once, the first time a grower adds a lot to an empty inventory. */
  firstLot?: boolean;
  onDismissFirstLot?: () => void;
  /** The chosen filter chip; kept by the app so it survives a trip to another tab. */
  filter?: LotFilter;
  onFilterChange?: (filter: LotFilter) => void;
  onAddProduce: () => void;
  onUpdateStock: (listing: ProduceListing) => void;
  onRestock: (listing: ProduceListing) => void;
  onToggleListInBids: (listing: ProduceListing, listed: boolean, reason?: string) => void;
  onViewBids: (listingId: string) => void;
}

function Quantity({ value, measure, tone }: { value: number; measure: string; tone: string }) {
  const { unit } = useGrowerLocale();
  const shown = useTweenedNumber(value);
  return <span data-testid="stock-summary-quantity" className={`flex items-baseline gap-1 flex-wrap tabular-nums ${tone}`}>
    <strong className="font-display text-[22px] leading-tight font-bold [overflow-wrap:anywhere]">{formatNumberIN(shown)}</strong>
    <span className="text-[12px] font-semibold leading-tight whitespace-nowrap">{unit(measure)}</span>
  </span>;
}

function SummaryLine({ row }: { row: SummaryRow }) {
  const { t } = useGrowerLocale();
  const free = row.ready ? row.free / row.ready * 100 : 0, held = row.ready ? row.held / row.ready * 100 : 0;
  return <div className="space-y-2" data-testid={`stock-summary-${row.measure}`}>
    <div className={`grid ${row.offered > 0 ? 'grid-cols-2 divide-x divide-surface-container-high' : 'grid-cols-1'}`}>
      <div className="min-w-0 pr-3">
        <p className="text-[12px] text-on-surface-variant font-semibold">{t('Ready to sell', 'விற்கத் தயார்', 'बिकने को तैयार')}</p>
        <Quantity value={row.ready} measure={row.measure} tone="text-primary" />
      </div>
      {row.offered > 0 && <div className="min-w-0 pl-3">
        <p className="text-[12px] text-on-surface-variant font-semibold">{t('In offers', 'ஏலங்களில்', 'बोलियों में')}</p>
        <Quantity value={row.offered} measure={row.measure} tone="text-pending" />
      </div>}
    </div>
    {row.ready > 0 && row.held > 0 && <>
      <div aria-hidden="true" className="h-2 bg-surface-container-high flex rounded-full overflow-hidden">
        <div className="inv-bar-seg bg-primary h-full" style={{ width: `${free}%` }} />
        <div className="inv-bar-seg bg-mango h-full" style={{ width: `${held}%` }} />
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="w-2 h-2 rounded-full bg-primary" />{t('Free to sell', 'விற்கலாம்', 'बेचने को खाली')}</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="w-2 h-2 rounded-full bg-mango" />{t('Held by offers', 'ஏலத்தில் ஒதுக்கியது', 'बोलियों में रुका')}</span>
      </p>
    </>}
    {row.overAsked && <p className="text-[12px] font-semibold text-pending bg-pending-surface rounded-lg px-2.5 py-1.5">{t('Offers ask for more than you have.', 'இருப்பை விட அதிக அளவு ஏலங்களில் கேட்கப்படுகிறது.', 'बोलियाँ आपके स्टॉक से ज़्यादा माँग रही हैं।')}</p>}
  </div>;
}

export function MyStockView({ query = '', listings, bids, flash, firstLot, onDismissFirstLot, filter: keptFilter, onFilterChange, onAddProduce, onUpdateStock, onRestock, onToggleListInBids, onViewBids }: MyStockViewProps) {
  const { t, locale, category } = useGrowerLocale();
  const [ownFilter, setOwnFilter] = useState<LotFilter>('all');
  const filter = keptFilter ?? ownFilter;
  const setFilter = (next: LotFilter) => { setOwnFilter(next); onFilterChange?.(next); };
  const [menuId, setMenuId] = useState<string | null>(null), [unlistId, setUnlistId] = useState<string | null>(null);
  const [chipsEnd, setChipsEnd] = useState(true);
  const chipsRef = useRef<HTMLDivElement>(null);
  // Cards rise in only the first time the page shows, not on every filter change.
  const [entering, setEntering] = useState(true);
  useEffect(() => { const timer = window.setTimeout(() => setEntering(false), 700); return () => window.clearTimeout(timer); }, []);

  const rows = useMemo(() => sortRows(lotRows(listings, bids)), [listings, bids]);
  const counts = useMemo(() => filterCounts(rows), [rows]);
  const chips = visibleFilters(counts);
  const active: LotFilter = chips.includes(filter) ? filter : 'all';
  const wanted = query.trim().toLowerCase();
  const shown = rows.filter(row => matchesFilter(row, active) && (!wanted || [row.listing.name, category(row.listing.category), row.listing.category, row.listing.grade, row.listing.lotCode]
    .some(text => String(text ?? '').toLowerCase().includes(wanted))));
  const summary = useMemo(() => summaryRows(listings, bids), [listings, bids]);
  const value = stockValue(listings);
  const menuRow = rows.find(row => row.listing.id === menuId) ?? null;
  const unlistRow = rows.find(row => row.listing.id === unlistId && row.listing.listedForBids !== false) ?? null;

  useEffect(() => {
    const box = chipsRef.current;
    if (!box) return;
    const check = () => setChipsEnd(box.scrollLeft + box.clientWidth >= box.scrollWidth - 4);
    check();
    box.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { box.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, [chips.length, locale]);

  const label: Record<LotFilter, string> = {
    all: t('All', 'அனைத்தும்', 'सभी'), listed: t('Listed', 'பட்டியலில்', 'सूची में'), unlisted: t('Not listed', 'பட்டியலில் இல்லை', 'सूची में नहीं'),
    offers: t('With offers', 'ஏலம் உள்ளவை', 'बोली वाली'), soldout: t('Sold out', 'விற்றுத் தீர்ந்தது', 'बिक गया'),
  };
  const main = (row: LotRow) => {
    if (row.state === 'offers') onViewBids(row.listing.id);
    else if (row.state === 'soldout') onRestock(row.listing);
    else if (row.state === 'unlisted') onToggleListInBids(row.listing, true);
    else onUpdateStock(row.listing);
  };
  const addButton = (testId: string, big = false) => <button type="button" onClick={onAddProduce} data-testid={testId}
    className={`btn-primary-depress inline-flex items-center justify-center gap-1.5 min-h-12 rounded-full bg-action hover:bg-action-pressed text-on-action font-semibold transition-colors shrink-0 ${big ? 'px-6 text-[15px]' : 'px-4 text-[14px]'}`}>
    <Plus className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" /><span>{t('Add Produce', 'விளைபொருள் சேர்', 'उपज जोड़ें')}</span>
  </button>;

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="grower-inventory">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">{t('Inventory', 'இருப்பு', 'स्टॉक')}</h1>
        {listings.length > 0 && addButton('inventory-add')}
      </div>

      {listings.length === 0 ? (
        <section data-testid="inventory-empty" className="bg-surface-container-lowest border border-surface-container-high rounded-2xl px-5 py-8 flex flex-col items-center text-center gap-3">
          <StateMascot pose="grower" />
          <h2 className="font-display text-[19px] font-bold text-on-surface">{t('Your inventory is empty', 'உங்கள் இருப்பு காலியாக உள்ளது', 'आपका स्टॉक खाली है')}</h2>
          <p className="text-[14px] text-on-surface-variant max-w-[280px] leading-relaxed">{t('Add your first lot so buyers can send offers.', 'வாங்குபவர்கள் ஏலம் அனுப்ப உங்கள் முதல் சரக்கைச் சேர்க்கவும்.', 'पहली खेप जोड़ें ताकि खरीदार बोली भेज सकें।')}</p>
          {addButton('inventory-empty-add', true)}
        </section>
      ) : <>
        {firstLot && <div role="status" data-testid="inventory-first-lot" className="inv-fade flex items-center gap-3 rounded-2xl bg-primary-fixed border border-surface-container-high pl-2 pr-1 py-2">
          <StateMascot pose="cheer" size={64} />
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-bold text-on-primary-fixed leading-snug">{t('Your first lot is added', 'உங்கள் முதல் சரக்கு சேர்ந்தது', 'आपकी पहली खेप जुड़ गई')}</p>
            <p className="text-[13px] text-on-primary-fixed-variant leading-snug mt-0.5">{t('List it for offers when you are ready.', 'தயாரானதும் ஏலத்தில் சேர்க்கவும்.', 'तैयार होने पर बोली में डालें।')}</p>
          </div>
          <button type="button" onClick={onDismissFirstLot} aria-label={t('Close', 'மூடு', 'बंद करें')} className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-on-primary-fixed-variant"><X size={18} aria-hidden="true" /></button>
        </div>}

        {(summary.length > 0 || value > 0) && <section aria-label={t('Stock summary', 'இருப்புச் சுருக்கம்', 'स्टॉक का सार')} data-testid="inventory-summary"
          className="bg-surface-container-lowest border border-surface-container-high rounded-2xl p-3 space-y-3">
          {summary.map((row, i) => <div key={row.measure} className={i ? 'pt-3 border-t border-surface-container-high' : ''}><SummaryLine row={row} /></div>)}
          {value > 0 && <div className="border-t border-surface-container-high flex flex-wrap items-baseline justify-between gap-1 pt-2.5">
            <span className="text-[13px] text-on-surface-variant">{t('Stock value', 'இருப்பு மதிப்பு', 'स्टॉक मूल्य')}</span>
            <strong data-testid="inventory-value" title={formatINR(value)} aria-label={formatINR(value)} className="font-display text-[17px] font-bold text-primary tabular-nums">{formatINRCompact(value, locale)}</strong>
          </div>}
        </section>}

        <section aria-labelledby="inventory-lots-title" className="space-y-3">
          {chips.length > 1 && <div ref={chipsRef} data-end={chipsEnd} data-testid="inventory-filters" role="group" aria-label={t('Show lots', 'சரக்குகளைக் காட்டு', 'खेपें दिखाएँ')}
            className="inv-chips no-scrollbar -mx-4 px-4 flex gap-2 overflow-x-auto">
            {chips.map(chip => <button key={chip} type="button" aria-pressed={active === chip} onClick={() => setFilter(chip)} data-testid={`inventory-filter-${chip}`}
              className={`shrink-0 min-h-12 rounded-full px-4 inline-flex items-center gap-1.5 text-[13px] font-semibold border whitespace-nowrap transition-colors ${active === chip ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container-lowest text-on-surface border-outline-variant hover:bg-surface-container-low'}`}>
              {label[chip]}<span className={`tabular-nums text-[12px] rounded-full px-1.5 min-w-5 text-center ${active === chip ? 'bg-on-primary/15' : 'bg-surface-container'}`}>{counts[chip]}</span>
            </button>)}
          </div>}

          <div className="flex items-baseline gap-2">
            <h2 id="inventory-lots-title" className="font-display text-[16px] font-bold text-on-surface">{active === 'all' ? t('All lots', 'எல்லாச் சரக்குகள்', 'सभी खेपें') : label[active]}</h2>
            {shown.length > 0 && <span className="text-[13px] text-on-surface-variant tabular-nums">{shown.length === 1 ? t('1 lot', '1 சரக்கு', '1 खेप') : t(`${shown.length} lots`, `${shown.length} சரக்குகள்`, `${shown.length} खेपें`)}</span>}
          </div>
          {shown.length === 0 ? <div role="status" data-testid="stock-no-match" className="inv-fade flex flex-col items-center text-center gap-2 py-8 text-on-surface-variant">
            <SearchX size={28} aria-hidden="true" className="text-outline" />
            <p className="text-[15px] font-semibold text-on-surface">{t('No lots match', 'பொருந்தும் சரக்கு இல்லை', 'कोई खेप नहीं मिली')}</p>
            {active !== 'all' ? <button type="button" onClick={() => setFilter('all')} className="min-h-12 px-4 rounded-full text-[14px] font-semibold text-primary underline underline-offset-4">{t('Show all lots', 'எல்லாச் சரக்கையும் காட்டு', 'सभी खेपें दिखाएँ')}</button>
              : <p className="text-[13px] max-w-[260px]">{t('Clear the search above to see all lots.', 'எல்லாச் சரக்கையும் பார்க்க மேலே உள்ள தேடலை அழிக்கவும்.', 'सभी खेपें देखने के लिए ऊपर की खोज हटाएँ।')}</p>}
          </div> : <div key={active} className={entering ? '' : 'inv-fade'}>
            <div className="grid grid-cols-2 min-[600px]:grid-cols-3 gap-x-3 gap-y-4 items-start">
              {shown.map((row, i) => <LotCard key={row.listing.id} row={row} enter={entering && i < 8} delay={i * 30}
                flashKey={flash?.id === row.listing.id ? flash.key : 0} menuOpen={menuId === row.listing.id}
                onMain={() => main(row)} onOpen={() => setMenuId(row.listing.id)} />)}
            </div>
          </div>}
        </section>
      </>}

      <LotActionsSheet row={menuRow} onClose={() => setMenuId(null)}
        onUpdate={() => { const row = menuRow; setMenuId(null); if (row) onUpdateStock(row.listing); }}
        onOffers={() => { const row = menuRow; setMenuId(null); if (row) onViewBids(row.listing.id); }}
        onList={() => { const row = menuRow; setMenuId(null); if (row) onToggleListInBids(row.listing, true); }}
        onUnlist={() => { const row = menuRow; setMenuId(null); if (row) setUnlistId(row.listing.id); }} />
      <UnlistSheet row={unlistRow} onClose={() => setUnlistId(null)}
        onConfirm={reason => { if (unlistRow) onToggleListInBids(unlistRow.listing, false, reason); setUnlistId(null); }} />
    </div>
  );
}
