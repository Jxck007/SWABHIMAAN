import { useMemo, useState } from 'react';
import { Gavel, Package, Plus } from 'lucide-react';
import { formatINR, formatNumberIN } from '../data/seedData';
import type { ProduceListing } from '../types';
import { ProduceImage } from './ProduceImage';

interface MyStockViewProps {
  listings: ProduceListing[];
  getActiveBidCountForListing: (listingId: string) => number;
  onAddProduce: () => void;
  onUpdateStock: (listing: ProduceListing) => void;
  onViewBids: (listingId: string) => void;
}

type StockFilter = 'all' | 'active' | 'paused';

export function MyStockView({
  listings,
  getActiveBidCountForListing,
  onAddProduce,
  onUpdateStock,
  onViewBids,
}: MyStockViewProps) {
  const [filter, setFilter] = useState<StockFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return listings;
    return listings.filter((l) => l.status === filter);
  }, [listings, filter]);

  const activeCount = listings.filter((l) => l.status === 'active').length;
  const pausedCount = listings.filter((l) => l.status === 'paused').length;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-tight text-on-surface leading-tight">
          My Stock
        </h1>
        <button
          type="button"
          onClick={onAddProduce}
          className="btn-primary-depress inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-primary-container hover:bg-primary text-on-primary text-[14px] font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.5} />
          <span>Add Produce</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'all', label: `All (${listings.length})` },
            { id: 'active', label: `Active (${activeCount})` },
            { id: 'paused', label: `Paused (${pausedCount})` },
          ] as Array<{ id: StockFilter; label: string }>
        ).map((tab) => {
          const isSelected = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-9 px-4 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all active:scale-95 ${
                isSelected
                  ? 'bg-primary-container text-on-primary shadow-xs'
                  : 'bg-surface-container-lowest text-on-surface-variant border border-surface-container-high hover:bg-surface-container-low'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Produce Listing Cards */}
      {filtered.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-container-high rounded-xl p-10 text-center space-y-3">
          <Package className="w-8 h-8 text-outline mx-auto" />
          <p className="text-[14px] text-on-surface-variant">
            No {filter === 'all' ? '' : `${filter} `}lots.
          </p>
          <button
            type="button"
            onClick={onAddProduce}
            className="h-10 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold"
          >
            Add Produce Lot
          </button>
        </div>
      ) : (
        <section
          aria-label="Produce Inventory"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {filtered.map((item) => {
            const activeBids = getActiveBidCountForListing(item.id);
            const isPaused = item.status === 'paused';
            return (
              <article
                key={item.id}
                className="tactile-card bg-surface-container-lowest border border-surface-container-high rounded-xl p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex gap-3.5">
                  <ProduceImage
                    src={item.imageUrl}
                    alt={item.name}
                    className={`w-20 h-20 rounded-lg shrink-0 ${isPaused ? 'opacity-80' : ''}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-[17px] font-bold text-on-surface leading-snug line-clamp-2">
                        {item.name}
                      </h2>
                      <span
                        className={`inline-flex items-center h-7 px-3 rounded-full text-[11px] font-semibold shrink-0 ${
                          isPaused
                            ? 'bg-surface-container-low text-on-surface-variant border border-surface-container-high'
                            : 'bg-secondary-container text-on-secondary-container'
                        }`}
                      >
                        {isPaused ? 'Paused' : 'Active'}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-on-surface-variant">
                      {item.category} · <span className="font-semibold text-on-surface">{item.grade}</span>
                    </p>
                    <p
                      className={`mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold ${
                        activeBids > 0 ? 'text-primary' : 'text-on-surface-variant'
                      }`}
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      <span>
                        {activeBids} Active {activeBids === 1 ? 'Bid' : 'Bids'}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Price & Available Stock */}
                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-surface-container-high">
                  <div>
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      Listed Price
                    </p>
                    <p className="font-display text-[22px] font-bold text-primary mt-0.5 tabular-nums leading-tight">
                      {formatINR(item.pricePerUnit)}
                      <span className="text-[12px] font-normal text-on-surface-variant">
                        /{item.unit}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-on-surface-variant">
                      Available Stock
                    </p>
                    <p className="font-display text-[22px] font-bold text-on-surface mt-0.5 tabular-nums leading-tight">
                      {formatNumberIN(item.availableStockKg)}
                      <span className="text-[12px] font-normal text-on-surface-variant ml-1">
                        {item.unit}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Action Row */}
                <div className="pt-3 border-t border-surface-container-high flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateStock(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 h-10 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-[12px] font-semibold border border-surface-container-high transition-colors flex-1 whitespace-nowrap"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Update Stock</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewBids(item.id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 h-10 rounded-lg text-[12px] font-semibold transition-colors flex-1 whitespace-nowrap ${
                      activeBids > 0
                        ? 'bg-primary-container hover:bg-primary text-on-primary'
                        : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant border border-surface-container-high'
                    }`}
                  >
                    <Gavel className="w-3.5 h-3.5" />
                    <span>View Bids</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
