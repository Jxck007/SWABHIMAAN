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
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unlockedBidId, setUnlockedBidId] = useState<string | null>(() => {
    try { return window.localStorage.getItem('agriconnect_sample_contact_unlock_v2'); } catch { return null; }
  });
  const freeBidUsed = !!unlockedBidId;
  const [subscribed] = useState(false);
  const [subscribePromptOpen, setSubscribePromptOpen] = useState(false);
  const [requestedAccept, setRequestedAccept] = useState<string | null>(null);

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

  useEffect(() => {
    if (!requestedAccept) return;
    const confirmed = store.state.bids.find(b=>b.id===requestedAccept);
    const order = store.state.orders.find(o=>o.bidId===requestedAccept);
    showToast(confirmed?.status==='accepted' && order ? 'Deal confirmed' : 'Unable to confirm — check stock or expiry');
    setRequestedAccept(null);
  }, [requestedAccept, store.state.bids, store.state.orders, showToast]);

  const unlockContact = (bid:BidRecord) => {
    const confirmed=store.state.bids.find(b=>b.id===bid.id);
    if(store.state.role!=='buyer'||confirmed?.status!=='accepted'||!confirmed.acceptedAtMs||
       !confirmed.sellerPhone||!store.state.orders.some(o=>o.bidId===bid.id&&o.unit===confirmed.unit&&
       o.confirmedQtyKg===confirmed.requestedQtyKg&&o.acceptedPricePerKg===confirmed.acceptedPricePerKg)) return;
    if(unlockedBidId && unlockedBidId!==bid.id){setSubscribePromptOpen(true);return;}
    try {window.localStorage.setItem('agriconnect_sample_contact_unlock_v2',bid.id);} catch { /* in-memory sample only */ }
    setUnlockedBidId(bid.id);
  };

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
        unreadNotifications={store.unreadNotificationCount}
        onOpenNotifications={() => {
          setNotificationsOpen(true);
        }}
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
                onToggleListInBids={(listing) => {
                  const res = store.toggleListInBids(listing.id);
                  if (!res.ok) {
                    showToast(res.reason || 'Cannot update listing status');
                  } else if (res.listed) {
                    showToast(`${listing.name} listed for bids`);
                    setBidListingFilter(null);
                    setSellerTab('bids');
                  } else {
                    showToast(`${listing.name} unlisted from bids`);
                  }
                }}
                onViewBids={(listingId) => handleOpenBids(listingId)}
              />
            )}

            {sellerTab === 'bids' && (
              <IncomingBidsView
                bids={store.incomingBids}
                listingFilterId={bidListingFilter}
                listings={store.ownListings}
                onClearListingFilter={() => setBidListingFilter(null)}
                onRequestAccept={(bid) => {
                  setAcceptDialogBid(bid);
                }}
                onRequestCounter={(bid) => {
                  setCounterofferBid(bid);
                }}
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
                subscribed={subscribed}
                freeBidUsed={freeBidUsed}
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
                    return true;
                  } else {
                    showToast('Unable to place bid — check stock and rate');
                    return false;
                  }
                }}
              />
            )}

            {buyerTab === 'my-bids' && (
              <BuyerBidsView
                bids={store.buyerPlacedBids}
                onAcceptCounter={(bid) => setAcceptDialogBid(bid)}
                unlockedBidId={unlockedBidId}
                onUnlockContact={unlockContact}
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
                subscribed={subscribed}
                freeBidUsed={freeBidUsed}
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
          showToast(`${created.name} added to Inventory`);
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
          showToast(`Counteroffer sent at ₹${Math.round(counterRate)}`);
        }}
      />

      <AcceptBidDialog
        bid={acceptDialogBid}
        role={store.state.role}
        onClose={() => setAcceptDialogBid(null)}
        onConfirm={(bidId) => {
          setRequestedAccept(bidId);
          store.acceptBid(bidId);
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

      {subscribePromptOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/55 backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setSubscribePromptOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] bg-surface-container-lowest rounded-2xl border border-surface-container-high p-5 modal-elevation space-y-4 animate-dialog-pop"
          >
            <h2 className="font-display text-[20px] font-bold text-on-surface">
              Membership or Wallet Required
            </h2>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              Your 1 free contact voucher has been used. An active subscription or wallet balance is required to unlock additional contacts.
            </p>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSubscribePromptOpen(false);
                  if (store.state.role === 'seller') setSellerTab('account');
                  else setBuyerTab('account');
                }}
                className="w-full h-11 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary transition-all"
              >
                View Plans & Wallet in Profile
              </button>
              <button
                type="button"
                onClick={() => setSubscribePromptOpen(false)}
                className="w-full h-11 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-high transition-all"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {notificationsOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-[2px] flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={() => setNotificationsOpen(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-md bg-surface-container-lowest rounded-t-3xl md:rounded-2xl border border-surface-container-high p-5 space-y-3 shadow-2xl max-h-[80vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-[18px] font-bold text-on-surface">
                Notifications
              </h3>
              <div className="flex items-center gap-3">
                {store.unreadNotificationCount > 0 && (
                  <button
                    type="button"
                    onClick={store.markNotificationsRead}
                    className="text-[12px] font-semibold text-primary hover:underline"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="text-[13px] font-semibold text-on-surface-variant hover:text-on-surface"
                >
                  Close
                </button>
              </div>
            </div>
            {store.notifications.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant py-6 text-center">
                No notifications yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {store.notifications.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-surface-container-high bg-surface-container-low/60 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-on-surface">{item.title}</span>
                      <span className="text-[11px] text-on-surface-variant">{item.timestamp}</span>
                    </div>
                    <p className="text-[12px] text-on-surface-variant">{item.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
