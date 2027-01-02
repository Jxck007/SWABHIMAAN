import { GrowerLocaleContext } from './locale';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { BottomNav } from './components/BottomNav';
import { BuyerBidsView, BuyerMarketplaceView } from './components/BuyerMarketplaceView';
import { IncomingBidsView } from './components/IncomingBidsView';
import { MyStockView } from './components/MyStockView';
import type { LotFilter } from './components/inventory/inventory-logic';
import { SellerDashboard } from './components/SellerDashboard';
import { Toast } from './components/Toast';
import { TopBar } from './components/TopBar';
import { NotificationsSheet } from './components/NotificationsSheet';
import { AcceptBidDialog } from './components/modals/AcceptBidDialog';
import { AddProduceSheet } from './components/modals/AddProduceSheet';
import { CounterofferSheet } from './components/modals/CounterofferSheet';
import { RejectBidDialog } from './components/modals/RejectBidDialog';
import { UpdateStockSheet } from './components/modals/UpdateStockSheet';
import { VerificationGateDialog } from './components/modals/VerificationGateDialog';
import { postToHost, useAgriStore } from './hooks/useAgriStore';
import { inShell, useHostShell } from './hooks/useHostShell';
import { parseDashboardLocale, type DashboardLocale } from './dashboard-copy';
import type { BidRecord, BuyerTab, ProduceListing, SellerTab } from './types';

const localeKey = 'agriconnect_locale_v1';
const FIRST_LOT_KEY = 'swabhimaan.grower.firstLotCelebrated.v1';
function readStoredLocale(): DashboardLocale {
  try { return parseDashboardLocale(window.localStorage.getItem(localeKey)) ?? 'en'; } catch { return 'en'; }
}
export default function App() {
  const store = useAgriStore();
  // Host verification state is display-only and session scoped. Standalone
  // grower fixtures never synthesize completed profile checks.
  const [bothWorkspaces,setBothWorkspaces]=useState(false);
  const [profileCompletion,setProfileCompletion] = useState<1|2|3|null>(null);
  const profileHostOrigin=useRef<string|null>(null);
  const embedded=window.parent!==window||typeof (window as unknown as {ReactNativeWebView?:{postMessage?:unknown}}).ReactNativeWebView?.postMessage==='function';
  const [hostIdentity,setHostIdentity]=useState<{name:string;location:string}|null>(null);
  useEffect(()=>{
    if(window.parent!==window){
      try { const origin=new URL(document.referrer); if(origin.protocol==='https:'||origin.protocol==='http:')profileHostOrigin.current=origin.origin; }catch{/* no trusted referrer */}
    }
    const bridge=(window as unknown as {ReactNativeWebView?:{postMessage?:unknown}}).ReactNativeWebView;
    const receive=(event:MessageEvent)=>{
      const trusted=window.parent!==window
        ? !!profileHostOrigin.current&&event.source===window.parent&&event.origin===profileHostOrigin.current
        : typeof bridge?.postMessage==='function'&&event.source===window&&event.origin===window.location.origin;
      if(!trusted)return;
      const message=event.data;
      if(message?.type==='agriconnect:profile-sync'){
        const name=typeof message.farmName==='string'?message.farmName.trim():'';
        const location=typeof message.location==='string'?message.location.trim():'';
        if(name||location)setHostIdentity(prev=>({name:name||prev?.name||'',location:location||prev?.location||''}));
        return;
      }
      if(message?.type!=='agriconnect:profile-progress'||typeof message.phoneConfirmed!=='boolean'||typeof message.businessVerified!=='boolean'||typeof message.identityVerified!=='boolean')return;
      setProfileCompletion(!message.phoneConfirmed?null:!message.businessVerified?1:message.identityVerified?3:2);
      setBothWorkspaces(message.bothWorkspaces===true);
    };
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[]);
  function continueProfileProgress(){
    if(profileCompletion!==1&&profileCompletion!==2)return;
    const message={type:'agriconnect:continue-profile'};
    if(window.parent!==window&&profileHostOrigin.current){window.parent.postMessage(message,profileHostOrigin.current);return;}
    const bridge=(window as unknown as {ReactNativeWebView?:{postMessage?:(message:string)=>void}}).ReactNativeWebView;
    bridge?.postMessage?.(JSON.stringify(message));
  }
  function selectBuyerWorkspace(){
    if(!bothWorkspaces)return;
    const message={type:'agriconnect:workspace-buyer'};
    if(window.parent!==window&&profileHostOrigin.current){window.parent.postMessage(message,profileHostOrigin.current);return;}
    const bridge=(window as unknown as {ReactNativeWebView?:{postMessage?:(message:string)=>void}}).ReactNativeWebView;
    bridge?.postMessage?.(JSON.stringify(message));
  }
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
  const [stockSheetRestock, setStockSheetRestock] = useState(false);
  // The lot the grower just saved or added glows once on the Inventory page.
  const [stockFlash, setStockFlash] = useState<{ id: string; key: number } | null>(null);
  const flashLot = (id: string) => setStockFlash(old => ({ id, key: (old?.key ?? 0) + 1 }));
  const [firstLotShown, setFirstLotShown] = useState(false);
  const [stockFilter, setStockFilter] = useState<LotFilter>('all');
  const [counterofferBid, setCounterofferBid] = useState<BidRecord | null>(null);
  const [acceptDialogBid, setAcceptDialogBid] = useState<BidRecord | null>(null);
  const [rejectDialogBid, setRejectDialogBid] = useState<BidRecord | null>(null);
  const [verifyGateOpen, setVerifyGateOpen] = useState(false);
  const needsVerification = embedded && profileCompletion !== 3;
  const requireVerified = (action: () => void) => {
    if (needsVerification) {
      setVerifyGateOpen(true);
      return;
    }
    action();
  };
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const closeNotifications = useCallback(() => setNotificationsOpen(false), []);
  useEffect(() => {
    // The embedded Android host consumes Back while this sheet is open.
    const bridge = (window as unknown as { ReactNativeWebView?: { postMessage: (message: string) => void } }).ReactNativeWebView;
    bridge?.postMessage(JSON.stringify({ type: 'agriconnect:notification-sheet', open: notificationsOpen }));
    const onHostClose = (event: MessageEvent) => {
      if (window.parent !== window || event.source !== window || event.origin !== window.location.origin || !bridge) return;
      if (event.data?.type === 'agriconnect:close-notification-sheet') closeNotifications();
    };
    window.addEventListener('message', onHostClose);
    return () => window.removeEventListener('message', onHostClose);
  }, [notificationsOpen, closeNotifications]);
  const [freeBidUsed, setFreeBidUsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('agriconnect_free_bid_used_v1') === '1';
    } catch {
      return false;
    }
  });
  const [layerOpen,setLayerOpen]=useState(false);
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

  // Only the content pane scrolls. Reset that pane when changing tabs;
  // the bottom navigation and top bar remain outside the scrolling region.
  const mainRef = useRef<HTMLElement>(null);
  const [workspaceCompact,setWorkspaceCompact]=useState(false);
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    setWorkspaceCompact(false);
  }, [sellerTab, buyerTab, store.state.role]);

  const openTab=(tab:SellerTab)=>{if(tab==='bids')setBidListingFilter(null);setSellerTab(tab);};
  const host=useHostShell({tab:sellerTab,bids:store.pendingIncomingCount,unread:store.unreadNotificationCount,layer:layerOpen,onTab:openTab,onNotifications:()=>setNotificationsOpen(true),scroller:mainRef});
  // Inside the app there is one pass for the whole account, and only the app knows whether it is still there.
  const contactsBlocked=inShell?host.way==='none':freeBidUsed&&!subscribed;

  const handleOpenBids = (listingId?: string) => {
    setBidListingFilter(listingId ?? null);
    setSellerTab('bids');
  };

  // Close active modal or sheet with Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || notificationsOpen) return;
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
    notificationsOpen,
  ]);

  // Embedded host owns system Back. Report only the current local layer
  // depth; no private listing/contact data is sent.
  const postBackDepth=(depth:number)=>{
    const message={type:'agriconnect:back-depth',depth};
    if(window.parent!==window&&profileHostOrigin.current)window.parent.postMessage(message,profileHostOrigin.current);
    else {
      const bridge=(window as unknown as {ReactNativeWebView?:{postMessage?:(message:string)=>void}}).ReactNativeWebView;
      bridge?.postMessage?.(JSON.stringify(message));
    }
  };
  useEffect(()=>{
    const currentTabDepth=store.state.role==='seller'?(sellerTab==='dashboard'?0:1):(buyerTab==='marketplace'?0:1);
    let lastDepth=-1;
    const report=()=>{
      const dialogs=[...document.querySelectorAll<HTMLElement>('[aria-modal="true"],dialog[open]')].filter(el=>el.getClientRects().length>0);
      const next=currentTabDepth+dialogs.length;
      setLayerOpen(dialogs.length>0);
      if(lastDepth!==next){lastDepth=next;postBackDepth(next);}
    };
    const observer=new MutationObserver(report);
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','aria-modal']});
    report();
    return()=>observer.disconnect();
  },[sellerTab,buyerTab,store.state.role,notificationsOpen]);
  useEffect(()=>{
    const receive=(event:MessageEvent)=>{
      const bridge=(window as unknown as {ReactNativeWebView?:{postMessage?:unknown}}).ReactNativeWebView;
      const trusted=window.parent!==window
        ?!!profileHostOrigin.current&&event.source===window.parent&&event.origin===profileHostOrigin.current
        :typeof bridge?.postMessage==='function'&&event.source===window&&event.origin===window.location.origin;
      if(!trusted||event.data?.type!=='agriconnect:back')return;
      if(notificationsOpen){setNotificationsOpen(false);return;}
      const handled=!document.dispatchEvent(new Event('swabhimaan:back',{cancelable:true}));
      if(handled)return;
      if(subscribePromptOpen){setSubscribePromptOpen(false);return;}
      if(store.state.role==='seller'&&sellerTab!=='dashboard'){setBidListingFilter(null);setSellerTab('dashboard');return;}
      if(store.state.role==='buyer'&&buyerTab!=='marketplace')setBuyerTab('marketplace');
    };
    window.addEventListener('message',receive);
    return()=>window.removeEventListener('message',receive);
  },[notificationsOpen,subscribePromptOpen,sellerTab,buyerTab,store.state.role]);

  const recentSellerOrder = store.sellerOrders[0] ?? null;
  const verifiedHostProfile = embedded && (profileCompletion===2||profileCompletion===3);
  const headerName = embedded ? (verifiedHostProfile&&hostIdentity?.name||'SWABHIMAAN') : store.state.profile.farmName;
  const headerLocation = embedded ? (verifiedHostProfile&&hostIdentity?.location||'') : store.state.profile.location;

  return (
    <GrowerLocaleContext.Provider value={{locale,changeLocale}}>
    <div className={`grower-app-shell ${inShell?'':'bg-background'} text-on-surface flex flex-col`}>
      {!inShell&&<TopBar
        locale={locale}
        farmName={headerName}
        location={headerLocation}
        role={store.state.role}
        open={bothWorkspaces&&store.state.role==='seller'}
        bothWorkspaces={bothWorkspaces}
        workspaceCompact={workspaceCompact}
        unreadNotifications={store.unreadNotificationCount}
        onOpenNotifications={() => {
          setNotificationsOpen(true);
        }}
        onSelectSellerTab={(tab) => {
          if (tab === 'bids') setBidListingFilter(null);
          setSellerTab(tab);
        }}
        onSelectBuyerTab={setBuyerTab}
      />}

      <main ref={mainRef} data-testid="grower-scroll-content" onScroll={event=>{const y=event.currentTarget.scrollTop;setWorkspaceCompact(old=>old?y>8:y>=48);host.onScroll(y);}} style={host.style} className="grower-scroll-content w-full">
      {!inShell&&bothWorkspaces&&store.state.role==='seller'&&<div className="shrink-0 px-3 pt-2 pb-3.5 rounded-b-3xl bg-primary" data-testid="grower-workspace-switch-inset">
        <div role="radiogroup" aria-label={t('Trading workspace','வர்த்தகப் பகுதி','व्यापार का क्षेत्र')} data-testid="trading-mode-switch" className="mx-auto flex w-full max-w-[480px] gap-1 rounded-2xl border border-[#DCE3DB] bg-white p-0.5">
          <button type="button" data-testid="trading-mode-buyer" role="radio" aria-checked="false" tabIndex={-1} className="min-h-12 min-w-0 flex-1 rounded-xl m-px px-1 py-2 text-primary text-[16px] leading-6 font-display font-bold" onClick={selectBuyerWorkspace}>{t('Buyer','வாங்குபவர்','खरीदार')}</button>
          <button type="button" data-testid="trading-mode-grower" role="radio" aria-checked="true" tabIndex={0} className="min-h-12 min-w-0 flex-1 rounded-xl m-px px-1 py-2 bg-[#E5F0E8] text-primary text-[16px] leading-6 font-display font-bold" onKeyDown={event=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key)){event.preventDefault();selectBuyerWorkspace();}}}>{t('Grower','விவசாயி','उत्पादक')}</button>
        </div>
      </div>}

        <div
          key={`${store.state.role}-${store.state.role === 'seller' ? sellerTab : buyerTab}`}
          className={`animate-tab-enter w-full max-w-6xl mx-auto px-4 pb-6 ${store.state.role==='seller'&&sellerTab==='dashboard'?'pt-3':'sm:px-6 lg:px-8 pt-4 sm:pt-6'}`}
        >
        {store.state.role === 'seller' ? (
          <>
            {sellerTab === 'dashboard' && (
              <SellerDashboard
                locale={locale}
                farmName={store.state.profile.farmName}
                location={store.state.profile.location}
                pendingBidsCount={store.pendingIncomingCount}
                negotiatingLotsCount={store.ownListings.filter(lot=>store.getActiveBidCountForListing(lot.id)>0).length}
                recentOrder={recentSellerOrder}
                recentOrders={store.sellerOrders}
                ownListings={store.ownListings}
                incomingBids={store.incomingBids}
                onAddProduce={() => requireVerified(() => setIsAddProduceOpen(true))}
                onOpenBids={handleOpenBids}
                onOpenStock={() => setSellerTab('stock')}
                profileCompletion={profileCompletion}
                onContinueProfile={continueProfileProgress}
              />
            )}

            {sellerTab === 'stock' && (
              <MyStockView
                query={host.query}
                listings={store.ownListings}
                bids={store.incomingBids}
                onAddProduce={() => requireVerified(() => setIsAddProduceOpen(true))}
                flash={stockFlash}
                firstLot={firstLotShown}
                filter={stockFilter}
                onFilterChange={setStockFilter}
                onDismissFirstLot={() => setFirstLotShown(false)}
                onUpdateStock={(listing) => requireVerified(() => { setStockSheetRestock(false); setStockSheetListing(listing); })}
                onRestock={(listing) => requireVerified(() => { setStockSheetRestock(true); setStockSheetListing(listing); })}
                onToggleListInBids={(listing, listed, reason) => requireVerified(() => {
                  const res = store.toggleListInBids(listing.id, listed, reason);
                  if (!res.ok) {
                    showToast(res.reason==='active-bids'?t('Cannot unlist while active bids are open','ஏலம் நடக்கும்போது பட்டியலிலிருந்து நீக்க முடியாது','बोली चलने के दौरान सूची से नहीं हटा सकते'):t('Could not update this listing.','பட்டியலைப் புதுப்பிக்க முடியவில்லை.','सूची अपडेट नहीं हुई।'));
                  } else if (res.listed) {
                    showToast(`${listing.name} · ${t('listed for bids','ஏலத்தில் சேர்க்கப்பட்டது','बोली सूची में जोड़ी गई')}`);
                    setBidListingFilter(null);
                    setSellerTab('bids');
                  } else {
                    showToast(`${listing.name} · ${t('unlisted','ஏலத்திலிருந்து நீக்கப்பட்டது','बोली सूची से हटाई गई')}`);
                  }
                })}
                onViewBids={(listingId) => handleOpenBids(listingId)}
              />
            )}

            {sellerTab === 'bids' && (
              <IncomingBidsView
                bids={store.incomingBids}
                listingFilterId={bidListingFilter}
                listings={store.ownListings}
                onClearListingFilter={() => setBidListingFilter(null)}
                onRequestAccept={(bid) => requireVerified(() => {
                  if (contactsBlocked) {
                    setSubscribePromptOpen(true);
                    return;
                  }
                  setAcceptDialogBid(bid);
                })}
                onRequestCounter={(bid) => requireVerified(() => {
                  if (contactsBlocked) {
                    setSubscribePromptOpen(true);
                    return;
                  }
                  setCounterofferBid(bid);
                })}
                onRequestReject={(bid) => requireVerified(() => setRejectDialogBid(bid))}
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
                onUpdateProfile={(updates) => requireVerified(() => store.updateProfile(updates))}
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
                onPlaceBid={(listingId, qty, rate) => requireVerified(() => {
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
                })}
              />
            )}

            {buyerTab === 'my-bids' && (
              <BuyerBidsView
                bids={store.buyerPlacedBids}
                onAcceptCounter={(bid) => requireVerified(() => setAcceptDialogBid(bid))}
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
                onUpdateProfile={(updates) => requireVerified(() => store.updateProfile(updates))}
                onResetDemoData={store.resetDemoData}
                onShowToast={showToast}
                subscribed={subscribed}
                freeBidUsed={freeBidUsed}
              />
            )}
          </>
        )}
        </div>
      </main>

      {!inShell&&<BottomNav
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
      />}

      {/* Interactive Bottom Sheets & Confirmation Dialogs */}
      <VerificationGateDialog
        isOpen={verifyGateOpen}
        profileCompletion={profileCompletion}
        onClose={() => setVerifyGateOpen(false)}
        onContinue={() => {
          setVerifyGateOpen(false);
          continueProfileProgress();
        }}
      />

      <AddProduceSheet
        isOpen={isAddProduceOpen}
        onClose={() => setIsAddProduceOpen(false)}
        onPublish={(input) => {
          const wasEmpty = store.ownListings.length === 0;
          const created = store.addProduce(input);
          flashLot(created.id);
          // The first lot in an empty inventory gets one small celebration, never again.
          if (wasEmpty) {
            try {
              if (window.localStorage.getItem(FIRST_LOT_KEY) !== '1') {
                window.localStorage.setItem(FIRST_LOT_KEY, '1');
                setFirstLotShown(true);
              }
            } catch { /* Without storage the banner is skipped rather than repeated. */ }
          }
          showToast(`${created.name} · ${t('added to Inventory','இருப்பில் சேர்க்கப்பட்டது','स्टॉक में जोड़ी गई')}`);
          setSellerTab('stock');
        }}
      />

      <UpdateStockSheet
        listing={stockSheetListing}
        focusQuantity={stockSheetRestock}
        hasActiveBids={
          stockSheetListing ? store.getActiveBidCountForListing(stockSheetListing.id) > 0 : false
        }
        onClose={() => setStockSheetListing(null)}
        onSave={(listingId, newStockKg, newPricePerUnit) => {
          const isLive = store.getActiveBidCountForListing(listingId) > 0;
          store.updateStock(listingId, newStockKg, newPricePerUnit);
          flashLot(listingId);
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
            if(inShell)postToHost({type:'agriconnect:contact-opened',id:bidId});else markFreeBidUsed();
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
          className="fixed inset-0 z-50 bg-scrim backdrop-blur-[2px] flex items-center justify-center p-4 animate-fade-in"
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
                  if(inShell){postToHost({type:'open-profile'});return;}
                  if (store.state.role === 'seller') setSellerTab('account');
                  else setBuyerTab('account');
                }}
                className="w-full h-11 rounded-xl bg-primary-container text-on-primary text-[14px] font-semibold hover:bg-primary transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                {t("View Plans & Wallet in Profile", "திட்டங்கள் மற்றும் பணப்பையைப் பார்", "प्रोफ़ाइल में प्लान और वॉलेट देखें")}
              </button>
              <button
                type="button"
                onClick={() => setSubscribePromptOpen(false)}
                className="w-full h-11 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface text-[14px] font-semibold hover:bg-surface-container-high transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]"
              >
                {t("Cancel", "ரத்து", "रद्द करें")}
              </button>
            </div>
          </div>
        </div>
      )}

      <NotificationsSheet
        open={notificationsOpen}
        locale={locale}
        notifications={store.notifications}
        onClose={closeNotifications}
        onMarkRead={store.markNotificationsRead}
      />
    </div>
    </GrowerLocaleContext.Provider>
  );
}
