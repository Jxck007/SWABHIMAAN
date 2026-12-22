import { useState } from 'react';
import {
  Banknote,
  BarChart3,
  CheckCircle2,
  Gavel,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  Scale,
  TrendingUp,
  X,
} from 'lucide-react';
import { formatINR, formatNumberIN, getTelUrl, getWhatsAppUrl } from '../data/seedData';
import type { OrderRecord, ProduceListing } from '../types';
import { ProduceImage } from './ProduceImage';

interface SellerDashboardProps {
  farmName: string;
  location: string;
  activeListingsCount: number;
  pendingBidsCount: number;
  totalSaleVolumeKg: number;
  totalDealValue: number;
  recentOrder: OrderRecord | null;
  recentOrders?: OrderRecord[];
  ownListings: ProduceListing[];
  getActiveBidCountForListing: (listingId: string) => number;
  onAddProduce: () => void;
  onOpenBids: (listingId?: string) => void;
  onOpenStock: () => void;
  onUpdateStock: (listing: ProduceListing) => void;
}

const WEEKLY_SERIES = [
  { day: 'Mon', revenue: 64000, bids: 2, kg: 950 },
  { day: 'Tue', revenue: 118000, bids: 4, kg: 1600 },
  { day: 'Wed', revenue: 88000, bids: 3, kg: 1200 },
  { day: 'Thu', revenue: 152000, bids: 5, kg: 2100 },
  { day: 'Fri', revenue: 134000, bids: 4, kg: 1850 },
  { day: 'Sat', revenue: 195000, bids: 6, kg: 2650 },
  { day: 'Sun', revenue: 94000, bids: 3, kg: 1350 },
];

type ChartMetric = 'revenue' | 'bids';
type MixKey = 'available' | 'reserved' | 'sold';

export function SellerDashboard({
  farmName,
  location,
  activeListingsCount,
  pendingBidsCount,
  totalSaleVolumeKg,
  totalDealValue,
  recentOrder,
  recentOrders,
  ownListings,
  onAddProduce,
  onOpenBids,
  onOpenStock,
}: SellerDashboardProps) {
  const dealsToShow = (recentOrders && recentOrders.length > 0
    ? recentOrders
    : recentOrder
      ? [recentOrder]
      : []
  ).slice(0, 4);
  const [chartMetric, setChartMetric] = useState<ChartMetric>('revenue');
  const [activeDayIdx, setActiveDayIdx] = useState<number>(5);
  const [activeMix, setActiveMix] = useState<MixKey | null>(null);
  const [selectedDeal, setSelectedDeal] = useState<OrderRecord | null>(null);

  const totalAvailableKg = ownListings.filter(l=>l.unit==='kg').reduce((sum, l) => sum + Math.max(0,l.availableStockKg-l.reservedStockKg), 0);
  const totalReservedKg = ownListings.filter(l=>l.unit==='kg').reduce((sum, l) => sum + l.reservedStockKg, 0);
  const totalMixKg = Math.max(1, totalAvailableKg + totalReservedKg + totalSaleVolumeKg);
  const availPct = Math.round((totalAvailableKg / totalMixKg) * 100);
  const reservedPct = Math.round((totalReservedKg / totalMixKg) * 100);
  const soldPct = Math.max(0, 100 - availPct - reservedPct);

  const liveSeries = WEEKLY_SERIES.map((pt, idx) =>
    idx === WEEKLY_SERIES.length - 1
      ? {
          ...pt,
          day: 'Today',
          bids: Math.max(pt.bids, pendingBidsCount + (recentOrders?.length ?? 0)),
          revenue: Math.max(pt.revenue, recentOrder?.totalValue ?? pt.revenue),
          kg: Math.max(pt.kg, recentOrder?.confirmedQtyKg ?? pt.kg),
        }
      : pt
  );

  const activeDay = liveSeries[activeDayIdx] ?? liveSeries[5];
  const maxMetric =
    chartMetric === 'revenue'
      ? Math.max(...liveSeries.map((d) => d.revenue))
      : Math.max(...liveSeries.map((d) => d.bids));

  const svgW = 360;
  const svgH = 132;
  const padX = 20;
  const padTop = 14;
  const padBot = 16;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padTop - padBot;

  const points = liveSeries.map((d, i) => {
    const val = chartMetric === 'revenue' ? d.revenue : d.bids;
    const x = padX + (i / (liveSeries.length - 1)) * plotW;
    const y = padTop + plotH - (val / Math.max(1, maxMetric)) * plotH;
    return { x, y, ...d };
  });

  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cx = (prev.x + p.x) / 2;
      return `C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
    })
    .join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`;

  const mixSegments: Array<{
    key: MixKey;
    label: string;
    pct: number;
    kg: number;
    color: string;
    dotClass: string;
  }> = [
    {
      key: 'available',
      label: 'Available',
      pct: availPct,
      kg: totalAvailableKg,
      color: '#059669',
      dotClass: 'bg-emerald-600',
    },
    {
      key: 'reserved',
      label: 'In Bids',
      pct: reservedPct,
      kg: totalReservedKg,
      color: '#f59e0b',
      dotClass: 'bg-amber-400',
    },
    {
      key: 'sold',
      label: 'Sold',
      pct: soldPct,
      kg: totalSaleVolumeKg,
      color: '#0284c7',
      dotClass: 'bg-sky-500',
    },
  ];
  const selectedMix = mixSegments.find((m) => m.key === activeMix) ?? null;
  const donutR = 46;
  const donutC = 2 * Math.PI * donutR;
  let runningOffset = 0;

  const kpis = [
    {
      label: 'Active Inventory',
      value: String(activeListingsCount),
      unit: 'lots',
      sub: `${formatNumberIN(totalAvailableKg)} kg ready`,
      icon: Package,
      iconBg: 'bg-emerald-100 text-emerald-700',
      borderTint: 'border-emerald-200/80',
      accent: false,
      onClick: onOpenStock,
    },
    {
      label: 'Open Bids',
      value: String(pendingBidsCount),
      unit: '',
      sub: pendingBidsCount > 0 ? 'Awaiting response' : 'All caught up',
      icon: Gavel,
      iconBg: 'bg-amber-100 text-amber-700',
      borderTint: 'border-amber-200/80',
      accent: true,
      onClick: () => onOpenBids(),
    },
    {
      label: 'Sale Volume',
      value: formatNumberIN(totalSaleVolumeKg),
      unit: 'kg',
      sub: 'Dispatched & confirmed',
      icon: Scale,
      iconBg: 'bg-sky-100 text-sky-700',
      borderTint: 'border-sky-200/80',
      accent: false,
      onClick: undefined,
    },
    {
      label: 'Deal Value',
      value: formatINR(totalDealValue),
      unit: '',
      sub: '+12% vs last week',
      icon: Banknote,
      iconBg: 'bg-teal-100 text-teal-800',
      borderTint: 'border-teal-200/80',
      accent: true,
      onClick: undefined,
    },
  ];

  const featuredLots = ownListings.slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Desktop intro header */}
      <div className="hidden md:flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[13px] text-on-surface-variant mb-1">
            <MapPin className="w-3.5 h-3.5 text-primary" />
            <span>{location}</span>
          </div>
          <h1 className="font-display text-[28px] font-bold tracking-tight text-on-surface leading-tight">
            {farmName}
          </h1>
        </div>
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress h-11 px-5 bg-primary-container hover:bg-primary active:scale-[0.98] transition-all text-on-primary text-[14px] font-semibold rounded-xl inline-flex items-center justify-center gap-2 shadow-xs whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Add Produce</span>
        </button>
      </div>

      {/* Colorful KPI Summary Grid */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          const content = (
            <>
              <div className="flex items-center justify-between gap-2 w-full">
                <span className="text-[12px] font-semibold text-on-surface-variant leading-tight">
                  {kpi.label}
                </span>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${kpi.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div>
                <div
                  className={`font-display font-bold tracking-tight tabular-nums leading-tight ${
                    kpi.accent ? 'text-primary' : 'text-on-surface'
                  } ${kpi.label === 'Deal Value' ? 'text-[19px] sm:text-[22px]' : 'text-[24px] sm:text-[26px]'}`}
                >
                  {kpi.value}
                  {kpi.unit && (
                    <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                      {kpi.unit}
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-medium text-on-surface-variant mt-1 truncate">
                  {kpi.sub}
                </p>
              </div>
            </>
          );
          if (!kpi.onClick) {
            return (
              <div
                key={kpi.label}
                className={`text-left bg-surface-container-lowest border ${kpi.borderTint} rounded-xl p-3.5 sm:p-4 tactile-card flex flex-col justify-between gap-2.5`}
              >
                {content}
              </div>
            );
          }
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className={`text-left bg-surface-container-lowest border ${kpi.borderTint} hover:border-primary/40 rounded-xl p-3.5 sm:p-4 tactile-card flex flex-col justify-between gap-2.5 transition-all active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
            >
              {content}
            </button>
          );
        })}
      </section>

      {/* Primary Execution CTA (Mobile) */}
      <section className="md:hidden">
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress w-full h-12 bg-primary-container hover:bg-primary active:scale-[0.98] transition-all text-on-primary text-[14px] font-semibold rounded-xl flex items-center justify-center gap-2 shadow-xs"
        >
          <Plus className="w-5 h-5" strokeWidth={2.5} />
          <span>Add Produce</span>
        </button>
      </section>

      {/* Visual Analytics Row: Interactive Area Chart + Interactive Donut Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 tactile-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </span>
              <div>
                <h2 className="font-display text-[15px] font-bold text-on-surface leading-tight">
                  Weekly Bid & Deal Activity
                </h2>
                <p className="text-[11px] text-on-surface-variant">
                  Tap or hover any day for details
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-surface-container-low p-1 rounded-lg border border-surface-container-high">
              <button
                type="button"
                onClick={() => setChartMetric('revenue')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  chartMetric === 'revenue'
                    ? 'bg-primary-container text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Deal ₹
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('bids')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                  chartMetric === 'bids'
                    ? 'bg-primary-container text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Bids
              </button>
            </div>
          </div>

          {/* Active Day Summary Pill */}
          <div className="flex items-center justify-between gap-2 bg-surface-container-low/75 border border-surface-container-high rounded-lg px-3 py-2 text-[12px]">
            <div className="flex items-center gap-2">
              <span className="font-bold text-primary">{activeDay.day}</span>
              <span className="text-on-surface-variant">·</span>
              <span className="font-semibold text-on-surface tabular-nums">
                {activeDay.bids} {activeDay.bids === 1 ? 'bid' : 'bids'}
              </span>
              <span className="text-on-surface-variant">·</span>
              <span className="font-semibold text-on-surface tabular-nums">
                {formatNumberIN(activeDay.kg)} kg
              </span>
            </div>
            <span className="font-display font-bold text-primary tabular-nums">
              {formatINR(activeDay.revenue)}
            </span>
          </div>

          {/* Interactive SVG Area/Line Chart */}
          <div className="w-full">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-36 overflow-visible">
              <defs>
                <linearGradient id="weeklyAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + plotH * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={padX}
                    x2={svgW - padX}
                    y1={y}
                    y2={y}
                    stroke="#dcece2"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                );
              })}

              <path d={areaPath} fill="url(#weeklyAreaGrad)" />
              <path
                d={linePath}
                fill="none"
                stroke="#087653"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {points.map((pt, i) => {
                const isSelected = i === activeDayIdx;
                return (
                  <g
                    key={pt.day}
                    className="cursor-pointer"
                    onMouseEnter={() => setActiveDayIdx(i)}
                    onClick={() => setActiveDayIdx(i)}
                  >
                    {isSelected && (
                      <>
                        <line
                          x1={pt.x}
                          x2={pt.x}
                          y1={padTop}
                          y2={padTop + plotH}
                          stroke="#087653"
                          strokeOpacity="0.3"
                          strokeDasharray="2 2"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={10}
                          fill="#087653"
                          fillOpacity="0.16"
                        />
                      </>
                    )}
                    <rect
                      x={pt.x - 18}
                      y={0}
                      width={36}
                      height={svgH}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 6 : 3.5}
                      fill={isSelected ? '#087653' : '#ffffff'}
                      stroke="#087653"
                      strokeWidth={isSelected ? 2.5 : 2}
                      className="transition-all duration-150"
                    />
                    {isSelected && (
                      <g className="pointer-events-none">
                        <rect
                          x={Math.min(Math.max(pt.x - 34, 4), svgW - 72)}
                          y={Math.max(2, pt.y - 28)}
                          width={68}
                          height={18}
                          rx={6}
                          fill="#005b3f"
                        />
                        <text
                          x={Math.min(Math.max(pt.x, 38), svgW - 38)}
                          y={Math.max(14, pt.y - 16)}
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="700"
                          fill="#ffffff"
                        >
                          {chartMetric === 'revenue'
                            ? `₹${Math.round(pt.revenue / 1000)}k`
                            : `${pt.bids} bids`}
                        </text>
                      </g>
                    )}
                    <text
                      x={pt.x}
                      y={svgH - 1}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isSelected ? '700' : '500'}
                      fill={isSelected ? '#087653' : '#526158'}
                    >
                      {pt.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 tactile-card flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-[15px] font-bold text-on-surface">
                Stock & Deal Breakdown
              </h2>
              <p className="text-[11px] text-on-surface-variant mt-0.5">
                Tap or hover a slice to inspect
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full">
              <TrendingUp className="w-3 h-3" />
              Live
            </span>
          </div>

          {/* Interactive SVG Donut Chart */}
          <div className="flex items-center justify-center py-1">
            <div className="relative w-32 h-32">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                <circle
                  cx="60"
                  cy="60"
                  r={donutR}
                  fill="none"
                  stroke="#e7f7ed"
                  strokeWidth="14"
                />
                {mixSegments.map((seg) => {
                  const dashLen = (seg.pct / 100) * donutC;
                  const dashOffset = -runningOffset;
                  runningOffset += dashLen;
                  const isActive = activeMix === seg.key;
                  const dimmed = activeMix !== null && !isActive;
                  return (
                    <circle
                      key={seg.key}
                      cx="60"
                      cy="60"
                      r={donutR}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? 20 : 14}
                      strokeDasharray={`${dashLen} ${donutC}`}
                      strokeDashoffset={dashOffset}
                      strokeOpacity={dimmed ? 0.35 : 1}
                      className="cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setActiveMix(seg.key)}
                      onMouseLeave={() => setActiveMix(null)}
                      onClick={() =>
                        setActiveMix((prev) => (prev === seg.key ? null : seg.key))
                      }
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                <span className="text-[10px] font-semibold text-on-surface-variant">
                  {selectedMix ? selectedMix.label : 'Total'}
                </span>
                <span className="font-display text-[17px] font-bold text-on-surface tabular-nums leading-tight">
                  {selectedMix ? `${selectedMix.pct}%` : formatNumberIN(totalMixKg)}
                </span>
                <span className="text-[10px] text-on-surface-variant tabular-nums">
                  {selectedMix ? `${formatNumberIN(selectedMix.kg)} kg` : 'kg tracked'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            {mixSegments.map((seg) => {
              const isActive = activeMix === seg.key;
              return (
                <button
                  key={seg.key}
                  type="button"
                  onMouseEnter={() => setActiveMix(seg.key)}
                  onMouseLeave={() => setActiveMix(null)}
                  onClick={() =>
                    setActiveMix((prev) => (prev === seg.key ? null : seg.key))
                  }
                  className={`text-left rounded-lg p-2 border transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-surface-container-low border-primary -translate-y-0.5 shadow-xs'
                      : 'bg-surface-container-low/70 border-transparent hover:border-surface-container-high hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-on-surface">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${seg.dotClass}`} />
                    <span>{seg.label}</span>
                  </div>
                  <p className="font-bold text-on-surface mt-0.5 tabular-nums">{seg.pct}%</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recent Deals (2x2 Card Grid with Produce Image) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-[18px] font-semibold text-on-surface">
            Recent Deal
          </h2>
        </div>

        {dealsToShow.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {dealsToShow.map((order) => {
              const matchedLot = ownListings.find((l) => l.id === order.listingId);
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => setSelectedDeal(order)}
                  className="text-left bg-surface-container-lowest border border-surface-container-high hover:border-primary/40 rounded-xl p-4 tactile-card space-y-3 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    {matchedLot?.imageUrl && (
                      <ProduceImage
                        src={matchedLot.imageUrl}
                        alt={order.produceName}
                        className="w-14 h-14 rounded-lg shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-[16px] font-bold text-on-surface leading-snug truncate">
                          {order.produceName}
                        </h3>
                        <span className="text-[11px] font-semibold text-on-secondary-container bg-secondary-container px-2.5 h-6 inline-flex items-center gap-1 rounded-full shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Accepted</span>
                        </span>
                      </div>
                      <p className="text-[15px] font-bold text-on-surface mt-1 tabular-nums">
                        {formatNumberIN(order.confirmedQtyKg)} {order.unit} ·{' '}
                        <span className="text-primary">
                          {formatINR(order.acceptedPricePerKg)}/{order.unit}
                        </span>
                      </p>
                      <p className="text-[12px] text-outline mt-0.5 truncate">
                        {order.buyerName}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-surface-container-high flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-on-surface-variant">
                      Total Value
                    </span>
                    <span className="font-display text-[20px] font-bold text-primary tabular-nums">
                      {formatINR(order.totalValue)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-6 text-center text-[13px] text-on-surface-variant">
            No closed deals yet.
          </div>
        )}
      </section>

      {selectedDeal && (() => {
        const matchedLot = ownListings.find((l) => l.id === selectedDeal.listingId);
        return (
          <div
            className="fixed inset-0 z-50 bg-inverse-surface/65 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in"
            onClick={() => setSelectedDeal(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl overflow-hidden shadow-xl border border-surface-container-high"
            >
              <div className="px-5 py-3.5 flex items-center justify-between border-b border-surface-container-high">
                <div>
                  <h3 className="font-display text-[17px] font-bold text-on-surface">
                    {selectedDeal.produceName}
                  </h3>
                  <p className="text-[12px] text-on-surface-variant">
                    {selectedDeal.orderCode} · {selectedDeal.acceptedDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDeal(null)}
                  aria-label="Close"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {matchedLot?.imageUrl && (
                  <ProduceImage
                    src={matchedLot.imageUrl}
                    alt={selectedDeal.produceName}
                    className="w-full h-44 rounded-xl"
                  />
                )}

                <div className="bg-surface-container-low/70 border border-surface-container-high rounded-xl p-3 space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
                    Item Details
                  </p>
                  <p className="text-[13px] font-semibold text-on-surface">
                    {selectedDeal.produceName} · {matchedLot?.category ?? 'Produce'} ·{' '}
                    {selectedDeal.grade}
                  </p>
                  <p className="text-[12px] text-on-surface-variant">
                    {matchedLot?.storageNote || selectedDeal.deliveryNote}
                  </p>
                </div>

                <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-3 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-on-surface-variant">
                    Buyer Contact
                  </p>
                  <p className="text-[15px] font-bold text-on-surface">{selectedDeal.buyerName}</p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedDeal.buyerLocation)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[13px] text-on-surface-variant hover:text-primary flex items-center justify-between gap-2 group"
                  >
                    <span className="flex items-center gap-1.5 min-w-0 group-hover:underline">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate">{selectedDeal.buyerLocation}</span>
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-emerald-100 group-hover:bg-emerald-200 text-primary flex items-center justify-center shrink-0 transition-colors">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                  </a>
                  <a
                    href={getTelUrl(selectedDeal.buyerPhone)}
                    className="text-[13px] font-semibold text-primary hover:underline flex items-center gap-1.5 tabular-nums w-fit"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{selectedDeal.buyerPhone}</span>
                  </a>
                </div>

                <div className="bg-surface-container-low border border-surface-container-high rounded-xl p-3.5 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-semibold text-on-surface-variant">
                        Accepted Rate
                      </p>
                      <p className="font-display text-[17px] font-bold text-primary tabular-nums mt-0.5">
                        {formatINR(selectedDeal.acceptedPricePerKg)}/{selectedDeal.unit}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-on-surface-variant">Quantity</p>
                      <p className="font-display text-[17px] font-bold text-on-surface tabular-nums mt-0.5">
                        {formatNumberIN(selectedDeal.confirmedQtyKg)} {selectedDeal.unit}
                      </p>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-surface-container-high">
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      Total Value
                    </p>
                    <p className="font-display text-[22px] font-bold text-primary tabular-nums mt-0.5">
                      {formatINR(selectedDeal.totalValue)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-surface-container-high flex items-center gap-2.5">
                <a
                  href={getTelUrl(selectedDeal.buyerPhone)}
                  className="flex-1 h-11 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call Buyer</span>
                </a>
                <a
                  href={getWhatsAppUrl(
                    selectedDeal.buyerPhone,
                    `Hello ${selectedDeal.buyerName}, regarding our SWABHIMAAN deal ${selectedDeal.orderCode}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 h-11 rounded-xl bg-surface-container-low hover:bg-surface-container border border-primary-container text-primary text-[13px] font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </section>
          </div>
        );
      })()}
    </div>
  );
}
