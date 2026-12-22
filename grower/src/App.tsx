import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { BottomNav } from './components/BottomNav';
import { BuyerBidsView, BuyerMarketplaceView } from './components/BuyerMarketplaceView';
import { IncomingBidsView } from './components/IncomingBidsView';
import { MyStockView } from './components/MyStockView';
import { SellerDashboard } from './components/SellerDashboard';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { AcceptBidDialog } from './components/modals/AcceptBidDialog';
import { AddProduceSheet } from './components/modals/AddProduceSheet';
import { CounterofferSheet } from './components/modals/CounterofferSheet';
import { RejectBidDialog } from './components/modals/RejectBidDialog';
import { UpdateStockSheet } from './components/modals/UpdateStockSheet';
import { useAgriStore } from './hooks/useAgriStore';
import type { BidRecord, BuyerTab, ProduceListing, SellerTab } from './types';

export default function App() {
  const store = useAgriStore();

  const [sellerTab, setSellerTab] = useState<SellerTab>('dashboard');
  const [buyerTab, setBuyerTab] = useState<BuyerTab>('marketplace');
  const [bidListingFilter, setBidListingFilter] = useState<string | null>(null);

  // Modal / Bottom Sheet states
  const [isAddProduceOpen, setIsAddProduceOpen] = useState(false);
  const [stockSheetListing, setStockSheetListing] = useState<ProduceListing | null>(null);
  const [counterofferBid, setCounterofferBid] = useState<BidRecord | null>(null);
  const [acceptDialogBid, setAcceptDialogBid] = useState<BidRecord | null>(null);
  const [rejectDialogBid, setRejectDialogBid] = useState<BidRecord | null>(null);

  // Toast feedback
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Scroll to top when switching views
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [sellerTab, buyerTab, store.state.role]);

  const handleOpenBids = (listingId?: string) => {
    setBidListingFilter(listingId ?? null);
    setSellerTab('bids');
  };

  // Close active modal or sheet with Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (isAddProduceOpen) setIsAddProduceOpen(false);
      else if (stockSheetListing) setStockSheetListing(null);
      else if (counterofferBid) setCounterofferBid(null);
      else if (acceptDialogBid) setAcceptDialogBid(null);
      else if (rejectDialogBid) setRejectDialogBid(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isAddProduceOpen,
    stockSheetListing,
    counterofferBid,
    acceptDialogBid,
    rejectDialogBid,
  ]);

  const recentSellerOrder = store.sellerOrders[0] ?? null;

  return (
    <div className="min-h-dvh bg-background text-on-surface flex flex-col">
      <TopBar
        farmName={store.state.profile.farmName}
        location={store.state.profile.location}
        role={store.state.role}
        onSelectSellerTab={(tab) => {
          if (tab === 'bids') setBidListingFilter(null);
          setSellerTab(tab);
        }}
        onSelectBuyerTab={setBuyerTab}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28">
        {store.state.role === 'seller' ? (
          <>
            {sellerTab === 'dashboard' && (
              <SellerDashboard
                farmName={store.state.profile.farmName}
                location={store.state.profile.location}
                activeListingsCount={store.activeListingsCount}
                pendingBidsCount={store.pendingIncomingCount}
                totalSaleVolumeKg={store.totalSaleVolumeKg}
                totalDealValue={store.totalDealValue}
                recentOrder={recentSellerOrder}
                recentOrders={store.sellerOrders}
                ownListings={store.ownListings}
                getActiveBidCountForListing={store.getActiveBidCountForListing}
                onAddProduce={() => setIsAddProduceOpen(true)}
                onOpenBids={handleOpenBids}
                onOpenStock={() => setSellerTab('stock')}
                onUpdateStock={(listing) => setStockSheetListing(listing)}
              />
            )}

            {sellerTab === 'stock' && (
              <MyStockView
                listings={store.ownListings}
                getActiveBidCountForListing={store.getActiveBidCountForListing}
                onAddProduce={() => setIsAddProduceOpen(true)}
                onUpdateStock={(listing) => setStockSheetListing(listing)}
                onViewBids={(listingId) => handleOpenBids(listingId)}
              />
            )}

            {sellerTab === 'bids' && (
              <IncomingBidsView
                bids={store.incomingBids}
                listingFilterId={bidListingFilter}
                listings={store.ownListings}
                onClearListingFilter={() => setBidListingFilter(null)}
                onRequestAccept={(bid) => setAcceptDialogBid(bid)}
                onRequestCounter={(bid) => setCounterofferBid(bid)}
                onRequestReject={(bid) => setRejectDialogBid(bid)}
                onShowToast={showToast}
              />
            )}

            {sellerTab === 'account' && (
              <AccountView
                profile={store.state.profile}
                role={store.state.role}
                orders={store.sellerOrders}
                totalVolumeKg={store.totalSaleVolumeKg}
                totalDealValue={store.totalDealValue}
                onToggleRole={store.setRole}
                onUpdateProfile={store.updateProfile}
                onResetDemoData={store.resetDemoData}
                onShowToast={showToast}
              />
            )}
          </>
        ) : (
          <>
            {buyerTab === 'marketplace' && (
              <BuyerMarketplaceView
                listings={store.marketplaceListings}
                onPlaceBid={(listingId, qty, rate) => {
                  const placed = store.placeBuyerBid({
                    listingId,
                    requestedQtyKg: qty,
                    offeredPricePerKg: rate,
                  });
                  if (placed) {
                    showToast(`Bid #${placed.bidCode} submitted`);
                    setBuyerTab('my-bids');
                  }
                }}
              />
            )}

            {buyerTab === 'my-bids' && (
              <BuyerBidsView
                bids={store.buyerPlacedBids}
                onAcceptCounter={(bid) => setAcceptDialogBid(bid)}
                onBrowseMarket={() => setBuyerTab('marketplace')}
                onShowToast={showToast}
              />
            )}

            {buyerTab === 'account' && (
              <AccountView
                profile={store.state.profile}
                role={store.state.role}
                orders={store.buyerOrders}
                totalVolumeKg={store.totalSaleVolumeKg}
                totalDealValue={store.totalDealValue}
                onToggleRole={store.setRole}
                onUpdateProfile={store.updateProfile}
                onResetDemoData={store.resetDemoData}
                onShowToast={showToast}
              />
            )}
          </>
        )}
      </main>

      <BottomNav
        role={store.state.role}
        sellerTab={sellerTab}
        buyerTab={buyerTab}
        pendingBidsCount={store.pendingIncomingCount}
        buyerBidsCount={store.buyerPlacedBids.filter((b) => b.status === 'countered').length}
        onSelectSellerTab={(tab) => {
          if (tab === 'bids') setBidListingFilter(null);
          setSellerTab(tab);
        }}
        onSelectBuyerTab={setBuyerTab}
      />

      {/* Interactive Bottom Sheets & Confirmation Dialogs */}
      <AddProduceSheet
        isOpen={isAddProduceOpen}
        onClose={() => setIsAddProduceOpen(false)}
        onPublish={(input) => {
          const created = store.addProduce(input);
          showToast(`${created.name} published`);
          setSellerTab('stock');
        }}
      />

      <UpdateStockSheet
        listing={stockSheetListing}
        hasActiveBids={
          stockSheetListing ? store.getActiveBidCountForListing(stockSheetListing.id) > 0 : false
        }
        onClose={() => setStockSheetListing(null)}
        onSave={(listingId, newStockKg, newPricePerUnit) => {
          const isLive = store.getActiveBidCountForListing(listingId) > 0;
          store.updateStock(listingId, newStockKg, newPricePerUnit);
          showToast(
            isLive
              ? 'Update queued — will apply once active bid closes'
              : 'Inventory & rate updated'
          );
        }}
      />

      <CounterofferSheet
        bid={counterofferBid}
        onClose={() => setCounterofferBid(null)}
        onSubmit={(bidId, counterRate) => {
          store.sendCounteroffer(bidId, counterRate);
          showToast(`Counteroffer sent at ₹${counterRate.toFixed(2)}`);
        }}
      />

      <AcceptBidDialog
        bid={acceptDialogBid}
        role={store.state.role}
        onClose={() => setAcceptDialogBid(null)}
        onConfirm={(bidId) => {
          store.acceptBid(bidId);
          showToast('Deal accepted — contact unlocked');
        }}
      />

      <RejectBidDialog
        bid={rejectDialogBid}
        onClose={() => setRejectDialogBid(null)}
        onConfirm={(bidId, reason) => {
          store.rejectBid(bidId, reason);
          showToast('Bid rejected');
        }}
      />

      <Toast message={toastMsg} />
    </div>
  );
}
