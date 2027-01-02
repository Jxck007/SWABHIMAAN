import { useState } from 'react';
import { AlertTriangle, ChevronRight, Gavel, Send, SquarePen, Undo2 } from 'lucide-react';
import { formatINR, formatNumberIN } from '../../data/seedData';
import { displayTime } from '../../display-copy';
import { useGrowerLocale } from '../../locale';
import { ProduceImage } from '../ProduceImage';
import type { LotRow } from './inventory-logic';
import { Sheet } from './Sheet';
import { useLotWords } from './LotCard';

function Row({ icon: Icon, label, hint, onClick, disabled, danger, testId }: {
  icon: typeof Gavel; label: string; hint?: string; onClick: () => void; disabled?: boolean; danger?: boolean; testId?: string;
}) {
  return <button type="button" onClick={onClick} disabled={disabled} data-testid={testId}
    className="w-full min-h-14 flex items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-surface-container-low disabled:hover:bg-transparent disabled:cursor-not-allowed">
    <span className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center ${danger ? 'bg-error-container text-error' : 'bg-surface-container text-primary'} ${disabled ? 'opacity-60' : ''}`}><Icon size={18} aria-hidden="true" /></span>
    <span className="flex-1 min-w-0">
      <span className={`block text-[15px] font-semibold leading-snug ${disabled ? 'text-on-surface-variant' : danger ? 'text-error' : 'text-on-surface'}`}>{label}</span>
      {hint && <span className="block text-[12px] text-on-surface-variant leading-snug mt-0.5">{hint}</span>}
    </span>
    {!disabled && <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-on-surface-variant" />}
  </button>;
}

/** Everything else a grower can do with one lot, in one sheet instead of a row that opens inside the card. */
export function LotActionsSheet({ row, onClose, onUpdate, onOffers, onList, onUnlist }: {
  row: LotRow | null; onClose: () => void; onUpdate: () => void; onOffers: () => void; onList: () => void; onUnlist: () => void;
}) {
  const { t, locale, unit } = useGrowerLocale();
  const words = useLotWords();
  if (!row) return null;
  const item = row.listing, listed = item.listedForBids !== false;
  const details = [
    [t('Lot code', 'சரக்குக் குறியீடு', 'खेप कोड'), item.lotCode],
    [t('Harvested', 'அறுவடை', 'कटाई'), item.harvestDate ? displayTime(item.harvestDate, locale) : ''],
    [t('Storage', 'சேமிப்பு', 'भंडारण'), item.storageNote?.trim() ?? ''],
  ].filter(([, value]) => value);
  return <Sheet open title={item.name} titleId="lot-actions-title" onClose={onClose} testId="lot-actions">
    <div className="relative">
      <ProduceImage src={item.imageUrl} alt="" className={`w-full aspect-[16/9] rounded-2xl border-0 ${row.state === 'soldout' ? 'grayscale-[70%] opacity-75' : ''}`} />
      <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-surface-container-lowest/95 px-2.5 py-1 text-[12px] font-semibold leading-tight text-on-surface shadow-xs">{words.status(row)}</span>
    </div>
    {(() => {
      const u = unit(item.unit);
      const numbers: Array<{ big: string; small: string; label: string; tone: string }> = [
        { big: formatINR(item.pricePerUnit), small: `/${u}`, label: t('Price', 'விலை', 'दर'), tone: 'text-primary' },
        { big: formatNumberIN(item.availableStockKg), small: ` ${u}`, label: t('Ready', 'தயார்', 'तैयार'), tone: row.state === 'soldout' ? 'text-error' : 'text-primary' },
        ...(row.offeredQty > 0 ? [{ big: formatNumberIN(row.offeredQty), small: ` ${u}`, label: t('In offers', 'ஏலங்களில்', 'बोलियों में'), tone: 'text-pending' }] : []),
      ];
      return <dl data-testid="lot-big-numbers" className={`grid gap-2 ${numbers.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {numbers.map(n => <div key={n.label} className="min-w-0 flex flex-col-reverse">
          <dt className="text-[12px] text-on-surface-variant mt-0.5">{n.label}</dt>
          <dd className={`tabular-nums leading-tight ${n.tone}`}><span className="font-display text-[20px] font-bold [overflow-wrap:anywhere]">{n.big}</span><span className="text-[13px] font-semibold whitespace-nowrap">{n.small}</span></dd>
        </div>)}
      </dl>;
    })()}
    {item.pendingStockUpdate && <p className="rounded-xl bg-pending-surface px-3 py-2 text-[13px] text-pending leading-snug"><strong className="font-semibold tabular-nums">{t('Update waiting', 'காத்திருக்கும் மாற்றம்', 'रुका बदलाव')}: {formatNumberIN(item.pendingStockUpdate.availableStockKg)} {unit(item.unit)} · {formatINR(item.pendingStockUpdate.pricePerUnit)}</strong><br />{t('Applies when the live offer closes.', 'ஏலம் முடிந்ததும் அமலாகும்.', 'बोली बंद होने पर लागू होगा।')}</p>}
    <div className="-mx-2 space-y-0.5">
      <Row icon={SquarePen} label={t('Update stock & price', 'இருப்பும் விலையும் மாற்று', 'स्टॉक और दर बदलें')} onClick={onUpdate} testId="lot-action-update" />
      {row.offers > 0 && <Row icon={Gavel} label={t(`See offers (${row.offers})`, `ஏலங்கள் (${row.offers})`, `बोलियाँ देखें (${row.offers})`)} onClick={onOffers} testId="lot-action-offers" />}
      {listed
        ? <Row icon={Undo2} danger label={t('Remove from offers', 'ஏலத்திலிருந்து நீக்கு', 'बोली से हटाएँ')} disabled={row.offers > 0}
          hint={row.offers > 0 ? t('Close its live offers first.', 'முதலில் ஏலங்களை முடிக்கவும்.', 'पहले चालू बोलियाँ बंद करें।') : t('Stock stays here. New offers stop.', 'இருப்பு இங்கேயே இருக்கும். புதிய ஏலம் நிற்கும்.', 'स्टॉक यहीं रहेगा। नई बोलियाँ रुकेंगी।')}
          onClick={onUnlist} testId="lot-action-unlist" />
        : <Row icon={Send} label={t('List for offers', 'ஏலத்தில் சேர்', 'बोली में डालें')} hint={t('Buyers can see it and send offers.', 'வாங்குபவர்கள் பார்த்து ஏலம் அனுப்பலாம்.', 'खरीदार इसे देखकर बोली भेज सकेंगे।')} onClick={onList} testId="lot-action-list" />}
    </div>
    {details.length > 0 && <dl className="rounded-xl bg-surface-container-low border border-surface-container-high px-3 py-2.5 space-y-1.5">
      {details.map(([label, value]) => <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13px]">
        <dt className="text-on-surface-variant">{label}</dt><dd className="font-semibold text-on-surface text-right [overflow-wrap:anywhere]">{value}</dd>
      </div>)}
    </dl>}
  </Sheet>;
}

/** Taking a lot out of offers asks for a reason; the common ones are one tap. */
export function UnlistSheet({ row, onClose, onConfirm }: { row: LotRow | null; onClose: () => void; onConfirm: (reason: string) => void }) {
  const { t } = useGrowerLocale();
  const [reason, setReason] = useState('');
  const close = () => { setReason(''); onClose(); };
  if (!row) return null;
  const blocked = row.offers > 0, trimmed = reason.trim();
  const quick = [t('Sold outside the app', 'வெளியே விற்றேன்', 'बाहर बेच दी'), t('Quality changed', 'தரம் மாறியது', 'गुणवत्ता बदली'), t('Keeping it for now', 'இப்போது வைத்திருக்கிறேன்', 'अभी अपने पास रखनी है')];
  return <Sheet open title={t('Remove from offers?', 'ஏலத்திலிருந்து நீக்கவா?', 'बोली से हटाएँ?')} titleId="unlist-title" onClose={close} testId="unlist-confirmation"
    footer={<div className="grid grid-cols-2 gap-2.5">
      <button type="button" onClick={close} className="min-h-12 rounded-xl border border-outline bg-surface-container-lowest text-on-surface text-[14px] font-semibold">{t('Cancel', 'ரத்து', 'रद्द करें')}</button>
      <button type="button" data-testid="confirm-unlist" disabled={!trimmed || blocked} onClick={() => { if (!trimmed || blocked) return; onConfirm(trimmed); setReason(''); }}
        className="min-h-12 rounded-xl bg-error text-on-error text-[14px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed">{t('Remove', 'நீக்கு', 'हटाएँ')}</button>
    </div>}>
    <div className="flex items-start gap-3 rounded-xl bg-surface-container-low border border-surface-container-high p-3">
      <span className="w-10 h-10 rounded-full bg-error-container text-error flex items-center justify-center shrink-0"><AlertTriangle size={18} aria-hidden="true" /></span>
      <div className="min-w-0">
        <p className="text-[14px] font-semibold break-words">{row.listing.name}</p>
        <p className="text-[13px] text-on-surface-variant mt-0.5">{t('Stock stays here. New offers stop.', 'இருப்பு இங்கேயே இருக்கும். புதிய ஏலம் நிற்கும்.', 'स्टॉक यहीं रहेगा। नई बोलियाँ रुकेंगी।')}</p>
      </div>
    </div>
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-semibold mb-2">{t('Why? (required)', 'ஏன்? (கட்டாயம்)', 'क्यों? (ज़रूरी)')}</legend>
      <div className="flex flex-wrap gap-2">
        {quick.map(choice => <button key={choice} type="button" aria-pressed={trimmed === choice} onClick={() => setReason(choice)}
          className={`min-h-12 rounded-full px-4 text-[13px] font-semibold border transition-colors ${trimmed === choice ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container-lowest text-on-surface border-outline'}`}>{choice}</button>)}
      </div>
      <label htmlFor="unlist-reason" className="sr-only">{t('Other reason', 'வேறு காரணம்', 'दूसरा कारण')}</label>
      <textarea id="unlist-reason" maxLength={300} rows={2} value={reason} onChange={event => setReason(event.target.value)}
        placeholder={t('Or write your own', 'அல்லது நீங்களே எழுதுங்கள்', 'या अपना कारण लिखें')}
        className="w-full rounded-xl border border-outline bg-surface-container-lowest px-3 py-2 text-[14px] resize-none" />
      {blocked && <p role="alert" className="text-[13px] text-error">{t('Close its live offers first.', 'முதலில் ஏலங்களை முடிக்கவும்.', 'पहले चालू बोलियाँ बंद करें।')}</p>}
    </fieldset>
  </Sheet>;
}
