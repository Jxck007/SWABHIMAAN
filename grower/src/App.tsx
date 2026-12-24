import { GrowerLocaleContext } from './locale';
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
import { parseDashboardLocale, type DashboardLocale } from './dashboard-copy';
import type { BidRecord, BuyerTab, ProduceListing, SellerTab } from './types';

const localeKey = 'agriconnect_locale_v1';
function readStoredLocale(): DashboardLocale {
  try { return parseDashboardLocale(window.localStorage.getItem(localeKey)) ?? 'en'; } catch { return 'en'; }
}
export default function App() {
  const store = useAgriStore();
  const [locale, setLocale] = useState<DashboardLocale>(() => parseDashboardLocale(new URLSearchParams(window.location.search).get('locale')) ?? readStoredLocale());
  useEffect(() => {
    const onLocale = (event: MessageEvent) => {
      const fromHost = window.parent !== window
        ? event.source === window.parent
        : (!event.source || event.source === window) && Boolean((window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView);
      if (!fromHost || event.data?.type !== 'agriconnect:locale') return;
      const next = parseDashboardLocale(event.data.locale);
      if (next) setLocale(next);
    };
    window.addEventListener('message', onLocale);
    const ready = { type: 'agriconnect:locale-ready' };
    // Announce only after listener registration; iframe onLoad may fire before React mounts.
    if (window.parent !== window) {
      let hostOrigin = '*';
      try { if (document.referrer) hostOrigin = new URL(document.referrer).origin; } catch { /* no referrer */ }
      window.parent.postMessage(ready, hostOrigin);
    }
    const bridge = (window as unknown as { ReactNativeWebView?: { postMessage?: (message: string) => void } }).ReactNativeWebView;
    bridge?.postMessage?.(JSON.stringify(ready));
    return () => window.removeEventListener('message', onLocale);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    try { window.localStorage.setItem(localeKey, locale); } catch { /* storage unavailable */ }
  }, [locale]);
  const changeLocale = (next:DashboardLocale) => {
    const bridge = (window as unknown as {ReactNativeWebView?: {postMessage:(msg:string)=>void}}).ReactNativeWebView;
    const message = {type:'agriconnect:locale-change',locale:next};
    if (window.parent !== window) {
      let hostOrigin = '*';
      try { if (document.referrer) hostOrigin = new URL(document.referrer).origin; } catch { /* unavailable */ }
      window.parent.postMessage(message,hostOrigin);
    } else if (bridge) bridge.postMessage(JSON.stringify(message));
    else {
      setLocale(next);
      const url=new URL(window.location.href);
      url.searchParams.set('locale',next);
      window.history.replaceState(null,'',url);
    }
  };

  const t = (en:string, ta:string, hi:string) => locale === 'ta' ? ta : locale === 'hi' ? hi : en;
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
  const [freeBidUsed, setFreeBidUsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('agriconnect_free_bid_used_v1') === '1';
    } catch {
      return false;
    }
  });
  const [subscribed] = useState(false);
  const [subscribePromptOpen, setSubscribePromptOpen] = useState(false);

  const markFreeBidUsed = useCallback(() => {
    setFreeBidUsed(true);
    try {
      window.localStorage.setItem('agriconnect_free_bid_used_v1', '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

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
    <GrowerLocaleContext.Provider value={{locale,changeLocale}}>
    <div className="min-h-dvh bg-background text-on-surface flex flex-col">
      <TopBar
        locale={locale}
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
                locale={locale}
                farmName={store.state.profile.farmName}
                location={store.state.profile.location}
                activeListingsCount={store.activeListingsCount}
                pendingBidsCount={store.pendingIncomingCount}
                recentOrder={recentSellerOrder}
                recentOrders={store.sellerOrders}
                ownListings={store.ownListings}
                onAddProduce={() => setIsAddProduceOpen(true)}
                onOpenBids={handleOpenBids}
                onOpenStock={() => setSellerTab('stock')}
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
                    showToast(t('Cannot unlist while active bids are open','ஏலம் நடக்கும்போது பட்டியலிலிருந்து நீக்க முடியாது','बोली चलने के दौरान सूची से नहीं हटा सकते'));
                  } else if (res.listed) {
                    showToast(`${listing.name} · ${t('listed for bids','ஏலத்தில் சேர்க்கப்பட்டது','बोली सूची में जोड़ी गई')}`);
                    setBidListingFilter(null);
                    setSellerTab('bids');
                  } else {
                    showToast(`${listing.name} · ${t('unlisted','ஏலத்திலிருந்து நீக்கப்பட்டது','बोली सूची से हटाई गई')}`);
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
                  if (freeBidUsed && !subscribed) {
                    setSubscribePromptOpen(true);
                    return;
                  }
                  setAcceptDialogBid(bid);
                }}
                onRequestCounter={(bid) => {
                  if (freeBidUsed && !subscribed) {
                    setSubscribePromptOpen(true);
                    return;
                  }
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
                  if (freeBidUsed && !subscribed) {
                    setSubscribePromptOpen(true);
                    return;
                  }
                  const placed = store.placeBuyerBid({
                    listingId,
                    requestedQtyKg: qty,
                    offeredPricePerKg: rate,
                  });
                  if (placed) {
                    markFreeBidUsed();
                    showToast(`${t("Bid submitted","ஏலம் அனுப்பப்பட்டது","बोली भेजी गई")} #${placed.bidCode}`);
                    setBuyerTab('my-bids');
                  } else {
                    showToast(t("Unable to place bid — check stock and rate", "ஏலம் முன்வைக்க முடியவில்லை. இருப்பும் விலையும் சரிபார்.", "बोली नहीं लग सकी। स्टॉक और दर जाँचें।"));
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
                subscribed={subscribed}
                freeBidUsed={freeBidUsed}
              />
            )}
          </>
        )}
      </main>

      <BottomNav
        locale={locale}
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
          showToast(`${created.name} · ${t('added to Inventory','இருப்பில் சேர்க்கப்பட்டது','स्टॉक में जोड़ी गई')}`);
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
              ? t("Update queued — will apply once active bid closes", "மாற்றம் நிலுவையில். ஏலம் முடிந்ததும் அமலாகும்.", "बदलाव कतार में है। बोली बंद होने पर लागू होगा।")
              : t("Inventory & rate updated", "இருப்பும் விலையும் புதுப்பிக்கப்பட்டது", "स्टॉक और दर अपडेट हुए")
          );
        }}
      />

      <CounterofferSheet
        bid={counterofferBid}
        onClose={() => setCounterofferBid(null)}
        onSubmit={(bidId, counterRate) => {
          store.sendCounteroffer(bidId, counterRate);
          showToast(`${t("Counteroffer sent at","எதிர் விலை அனுப்பியது","नई दर भेजी")} ₹${Math.round(counterRate)}`);
        }}
      />

      <AcceptBidDialog
        bid={acceptDialogBid}
        role={store.state.role}
        onClose={() => setAcceptDialogBid(null)}
        onConfirm={(bidId) => {
          const order = store.acceptBid(bidId);
          if (order) {
            markFreeBidUsed();
            showToast(t("Deal accepted — contact unlocked", "ஒப்பந்தம் ஏற்கப்பட்டது. தொடர்பு திறக்கப்பட்டது.", "सौदा स्वीकार हुआ। संपर्क खुल गया।"));
          } else {
            showToast(t("Unable to accept bid — lot stock or expiry changed", "ஏலத்தை ஏற்க முடியவில்லை. இருப்பு அல்லது காலக்கெடு மாறியது.", "बोली स्वीकार नहीं हुई। स्टॉक या समय बदल गया।"));
          }
        }}
      />

      <RejectBidDialog
        bid={rejectDialogBid}
        onClose={() => setRejectDialogBid(null)}
        onConfirm={(bidId, reason) => {
          store.rejectBid(bidId, reason);
          showToast(t("Bid rejected", "ஏலம் நிராகரிக்கப்பட்டது", "बोली अस्वीकार हुई"));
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
              {t("Membership or Wallet Required", "உறுப்பினர் திட்டம் அல்லது பணப்பை தேவை", "सदस्यता या वॉलेट चाहिए")}
            </h2>
            <p className="text-[13px] text-on-surface-variant leading-relaxed">
              {t("Your 1 free contact voucher has been used. An active subscription or wallet balance is required to unlock additional contacts.", "இலவச தொடர்பு சலுகை பயன்படுத்தப்பட்டது. அடுத்த தொடர்பைத் திறக்க உறுப்பினர் திட்டம் அல்லது பணப்பை இருப்பு தேவை.", "मुफ़्त संपर्क कूपन इस्तेमाल हो चुका है। और संपर्क खोलने के लिए सदस्यता या वॉलेट बैलेंस चाहिए।")}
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
                {t("View Plans & Wallet in Profile", "திட்டங்கள் மற்றும் பணப்பையைப் பார்", "प्रोफ़ाइल में प्लान और वॉलेट देखें")}
              </button>
              <button
                type="button"
                onClick={() => setSubscribePromptOpen(false)}
                className="w-full h-11 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-high transition-all"
              >
                {t("Cancel", "ரத்து", "रद्द करें")}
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
                {t("Notifications", "அறிவிப்புகள்", "सूचनाएँ")}
              </h3>
              <div className="flex items-center gap-3">
                {store.unreadNotificationCount > 0 && (
                  <button
                    type="button"
                    onClick={store.markNotificationsRead}
                    className="text-[12px] font-semibold text-primary hover:underline"
                  >
                    {t("Mark read", "படித்ததாகக் குறி", "पढ़ा हुआ करें")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(false)}
                  className="text-[13px] font-semibold text-on-surface-variant hover:text-on-surface"
                >
                  {t("Close", "மூடு", "बंद करें")}
                </button>
              </div>
            </div>
            {store.notifications.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant py-6 text-center">
                {t("No notifications yet.", "இன்னும் அறிவிப்புகள் இல்லை.", "अभी कोई सूचना नहीं।")}
              </p>
            ) : (
              <div className="space-y-2.5">
                {store.notifications.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-surface-container-high bg-surface-container-low/60 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-bold text-on-surface">{({withdrawn:t('Bid Withdrawn','ஏலம் திரும்பப் பெறப்பட்டது','बोली वापस ली गई'),accepted:t('Deal Accepted','ஒப்பந்தம் ஏற்கப்பட்டது','सौदा स्वीकार हुआ'),countered:t('Counteroffer','எதிர் விலை','नई दर'),expired:t('Bid Expired','ஏலம் காலாவதி','बोली समाप्त'),rejected:t('Bid Rejected','ஏலம் நிராகரிக்கப்பட்டது','बोली अस्वीकार हुई')})[item.kind] ?? item.title}</span>
                      <span className="text-[11px] text-on-surface-variant">{item.timestamp==='Yesterday' ? t('Yesterday','நேற்று','कल') : item.timestamp==='Just now' ? t('Just now','இப்போது','अभी') : item.timestamp}</span>
                    </div>
                    <p className="text-[12px] text-on-surface-variant">{item.detail.replace('Waiting on buyer response.',t('Waiting on buyer response.','வாங்குபவர் பதில் நிலுவையில்.','खरीदार के जवाब का इंतज़ार।')).replace('12h timer ended.',t('12h timer ended.','12 மணி நேரம் முடிந்தது.','12 घंटे पूरे हुए।')).replace(/ accepted\.$/,t(' accepted.',' ஏற்கப்பட்டது.',' स्वीकार हुआ।'))}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
    </GrowerLocaleContext.Provider>
  );
}
