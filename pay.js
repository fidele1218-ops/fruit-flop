// Pro subscription through the stores (Google Play Billing now, App Store later) via @capgo/native-purchases.
// One subscription product with two base plans. On the web there is no store: the plan buttons only explain that.
// store.pro is the cached entitlement: set from the store's own purchase list at launch, on resume and after a buy/restore,
// and left as it was when the store cannot be reached (offline keeps Pro working).
const PAY = (() => {
  const SUB = 'fruitflop_pro', PLAN = { m: 'monthly', y: 'yearly' }, SUBS = 'subs';
  const NP = window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() && Capacitor.Plugins.NativePurchases;
  const note = t => { const n = $('#proNote'); if (n) n.textContent = t; };
  const live = t => t.productIdentifier === SUB && t.isActive !== false && !/^(expired|revoked)$/.test(t.subscriptionState || '') && t.purchaseState !== '2';   // 2 = pending
  let busy = false;

  async function refresh() {                       // ask the store what this account owns; true/false, or null if unknown
    if (!NP) return null;
    try {
      const { purchases } = await NP.getPurchases({ productType: SUBS });
      const on = (purchases || []).some(live);
      store.set({ pro: on }); paintJuice(); return on;
    } catch (e) { return null; }
  }
  async function prices() {                        // replace the placeholder prices with the store's own, in the buyer's currency
    if (!NP) return;
    try {
      const { products } = await NP.getProducts({ productIdentifiers: [SUB], productType: SUBS });
      for (const [k, id] of Object.entries(PLAN)) {
        const p = (products || []).find(x => x.planIdentifier === id || x.identifier === id || x.offerId === id);
        const s = p && $(`#proSheet .proPlans [data-p="${k}"] span`); if (s) s.textContent = p.priceString;
      }
    } catch (e) {}
  }
  async function buy(k) {
    if (!NP) { note('Pro is bought in the Fruit Flop app (Play Store / App Store). The web version cannot take payments.'); return; }
    if (busy) return; busy = true; note('Connecting to the store…');
    try {
      const t = await NP.purchaseProduct({ productIdentifier: SUB, planIdentifier: PLAN[k], productType: SUBS });
      if (t && t.purchaseState === '2') note('Payment pending. Pro turns on when the store confirms it.');
      else { store.set({ pro: true }); paintJuice(); note('Pro is on. Thank you!'); sfx('buy'); setTimeout(() => $('#proSheet').classList.add('hidden'), 1200); }
    } catch (e) {
      const c = (e && (e.code || e.message) || '') + '';
      note(/CANCEL/i.test(c) ? '' : /ALREADY_OWNED/.test(c) ? (await refresh(), 'You already have Pro.') : 'The store did not finish the purchase. Try again later.');
    } finally { busy = false; }
  }
  async function restore() {
    if (!NP) return;
    note('Checking your purchases…');
    try { await NP.restorePurchases(); } catch (e) {}
    const on = await refresh();
    note(on ? 'Pro is on.' : on === false ? 'No Pro subscription on this account.' : 'Could not reach the store.');
  }
  const manage = () => NP && NP.manageSubscriptions().catch(() => {});

  if (NP) {
    refresh(); prices();
    NP.addListener('transactionUpdated', t => { if (t && t.productIdentifier === SUB) refresh(); });   // renewals, pending payments that cleared
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });          // back from the Play subscription page
  }
  return { native: !!NP, buy, restore, manage, refresh };
})();
