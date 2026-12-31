// Full-screen business map: street default, floating search, address sheet, and late answers that must not win.
// Map, search and address lookups are served here. MAP_REAL_TILES=1 relays the real street tiles for screenshots.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { launch, signIn } from './review-app-helper.mjs';

const exec = promisify(execFile);
const out = resolve(process.env.MAP_SCREENSHOTS ?? 'test-results/map-picker');
await mkdir(out, { recursive: true });
const browser = await launch();
const cors = { 'Access-Control-Allow-Origin': '*' };
const text = {
  en: { go: 'Continue with this location', denied: /Location permission is off/ },
  ta: { go: 'இந்த இடத்துடன் தொடரவும்', denied: /இருப்பிட அனுமதி இல்லை/ },
  hi: { go: 'इस जगह के साथ आगे बढ़ें', denied: /लोकेशन की अनुमति नहीं है/ },
};
const roads = { type: 'FeatureCollection', features: Array.from({ length: 41 }, (_, i) => i - 20).flatMap(i => [
  [[80.17, 13.08 + i * .004], [80.37, 13.08 + i * .004]], [[80.27 + i * .004, 12.98], [80.27 + i * .004, 13.18]],
].map(coordinates => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }))) };
const streetStyle = { version: 8, sources: { openmaptiles: { type: 'geojson', data: roads } }, layers: [
  { id: 'land', type: 'background', paint: { 'background-color': '#f3f0e6' } },
  { id: 'roads', type: 'line', source: 'openmaptiles', paint: { 'line-color': '#ffffff', 'line-width': 5 } },
] };
const place = (name, x, y, extra = {}) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x, y] }, properties: {
  countrycode: 'IN', country: 'India', name, city: 'Chennai', state: 'Tamil Nadu', postcode: '600107', ...extra } });
// Just enough of Google's map to become ready, then report a rejected key on demand.
const googleStub = `window.google={maps:{Map:class{constructor(node,o){window.googleOptions=o;this.o=o;this.on={};setTimeout(()=>this.on.idle?.(),50);}
addListener(name,run){this.on[name]=run;return{remove(){}};}getCenter(){const c=this.o.center;return{lat:()=>c.lat,lng:()=>c.lng};}getZoom(){return this.o.zoom;}getHeading(){return 0;}
setCenter(){}setZoom(){}setHeading(){}setMapTypeId(id){this.o.mapTypeId=id;}panBy(){}moveCamera(){}}}};window.swabhimaanGoogleReady();`;
const relayed = new Map();

async function openMap(options = {}) {
  const net = { google: 0, googleWorks: false, satellite: 0, reverse: 0, search: [], failStreet: false, failReverse: false, reverseDelay: 0, searchDelay: 0, answers: [] };
  const serve = async (route, url) => {
    if (url.hostname === 'server.arcgisonline.com') {
      if (url.pathname.includes('World_Imagery')) net.satellite++;
      return route.abort();
    }
    if (url.hostname === 'maps.googleapis.com') {
      net.google++;
      return net.googleWorks ? route.fulfill({ contentType: 'text/javascript', body: googleStub }) : route.abort();
    }
    if (url.hostname === 'tiles.openfreemap.org') {
      if (net.failStreet) return route.abort();
      if (!process.env.MAP_REAL_TILES) return route.fulfill({ json: streetStyle, headers: cors });
      if (!relayed.has(url.href)) relayed.set(url.href, exec('curl', ['-fsS', '--compressed', '--max-time', '14', url.href], { encoding: 'buffer', maxBuffer: 9e6 }));
      return relayed.get(url.href).then(({ stdout }) => route.fulfill({ body: stdout, headers: cors }), () => route.abort());
    }
    const lookup = url.pathname.includes('reverse');
    if (url.hostname === 'nominatim.openstreetmap.org') return lookup ? route.abort() : route.fulfill({ json: [], headers: cors });
    if (url.hostname !== 'photon.komoot.io') return route.abort();
    if (lookup) {
      const turn = ++net.reverse, x = Number(url.searchParams.get('lon')), y = Number(url.searchParams.get('lat'));
      if (net.reverseDelay) await new Promise(done => setTimeout(done, net.reverseDelay));
      if (net.failReverse) return route.abort().catch(() => {});
      return route.fulfill({ headers: cors, json: { features: [place('Looked up ' + turn, x, y, { street: 'Market Road', postcode: '600001' })] } }).catch(() => {});
    }
    net.search.push(url.searchParams.get('q'));
    if (net.searchDelay) await new Promise(done => setTimeout(done, net.searchDelay));
    if (net.failSearch) return route.fulfill({ status: 503, headers: cors }).catch(() => {});
    return route.fulfill({ headers: cors, json: { features: net.answers } }).catch(() => {});
  };
  const app = await signIn(browser, { ...options, serve });
  const { page, by } = app;
  const name = `${options.locale ?? 'en'}-${options.width ?? 412}`;
  const shot = async label => { assert(await app.fits(), label + ' fits the width'); await page.screenshot({ path: resolve(out, `${name}-${label}.png`) }); };
  await by('market-profile').tap();
  await by('profile-verification-status').tap();
  await by('business-full-name').fill('Review Person');
  await by('business-market-name').fill('Fictional Orchard');
  const show = async () => { await by('business-map-expand').tap(); await by('business-map-surface').waitFor(); };
  const street = async why => {
    await by('business-map-layer-street').waitFor();
    assert.equal(await by('business-map-layer-street').getAttribute('aria-pressed'), 'true', why);
    assert.equal(await by('business-map-layer-satellite').getAttribute('aria-pressed'), 'false', why);
  };
  const address = () => by('business-location-preview-address').textContent();
  const waitAddress = value => page.waitForFunction(v => [...document.querySelectorAll('[data-testid="business-location-preview-address"]')].some(n => n.textContent === v), value);
  const drag = async (dx, dy) => {
    const box = await by('business-map-surface').boundingBox(), cdp = await page.context().newCDPSession(page);
    const x = box.x + box.width / 2, y = box.y + box.height * .62;
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await touch('touchStart', [{ x, y }]);
    for (let i = 1; i <= 5; i++) { await touch('touchMove', [{ x: x + dx * i / 5, y: y + dy * i / 5 }]); await page.waitForTimeout(16); }
    await page.waitForTimeout(80);
    await touch('touchEnd', []);
  };
  const go = () => page.getByTestId('business-map-continue').filter({ visible: true });
  const search = async term => { await by('business-location-search').fill(term); await by('business-location-search-submit').tap(); };
  // Nothing the thumb needs may sit under something else.
  const reachable = async ids => {
    for (const id of ids) {
      const hit = await by(id).evaluate(node => { const r = node.getBoundingClientRect(); return { w: r.width, h: r.height, top: node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)), in: r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 }; });
      assert(hit.top && hit.in && hit.w >= 48 && hit.h >= 48, `${name} ${id} is a clear 48 dp target ${JSON.stringify(hit)}`);
    }
  };
  return { ...app, net, shot, show, street, address, waitAddress, drag, go, search, reachable };
}
const controls = ['business-map-back', 'business-map-zoom-in', 'business-map-zoom-out', 'business-map-compass', 'business-map-recenter', 'business-map-layer-street', 'business-map-layer-satellite', 'business-map-continue', 'business-map-manual'];

const cases = {
  async 'browse, search, drag and confirm'(o) {
    const { page, by, net, shot, show, street, waitAddress, drag, go, search, reachable, errors, ctx } = await openMap(o);
    await show();
    await street('street on open');
    await waitAddress('Looked up 1');
    await page.waitForTimeout(process.env.MAP_REAL_TILES ? 5000 : 200);
    await reachable(controls);
    const bar = await by('business-map-search-header').boundingBox(), map = await by('business-map-surface').boundingBox();
    assert(bar.y >= map.y && bar.y + bar.height < map.y + map.height, 'the search floats inside the map');
    await shot('1-open');
    net.answers = [place('Koyambedu Wholesale Market', 80.1948, 13.0694, { street: 'Kaliamman Koil Street', locality: 'Koyambedu' }), place('Koyambedu Metro', 80.1949, 13.0735, { locality: 'Koyambedu' }), place('Koyambedu Bus Terminus', 80.2056, 13.0673, { locality: 'Koyambedu' })];
    await by('business-location-search').fill('Koyambedu');
    await page.waitForTimeout(500);
    assert.deepEqual(net.search, [], 'the shared open search waits for an explicit search');
    await by('business-location-search-submit').tap();
    await by('business-location-result').waitFor();
    await reachable(['business-location-search-clear', 'business-location-search-submit', 'business-location-result']);
    await shot('2-results');
    const looked = net.reverse;
    await by('business-location-result').tap();
    await waitAddress('Koyambedu Wholesale Market');
    await page.waitForTimeout(process.env.MAP_REAL_TILES ? 5000 : 700);
    assert.equal(net.reverse, looked, 'a complete result is not looked up again');
    assert(await go().isEnabled());
    await shot('3-selected');
    await drag(-60, 40);
    await waitAddress('Looked up ' + (looked + 1));
    await page.waitForTimeout(process.env.MAP_REAL_TILES ? 3000 : 100);
    await shot('4-dragged');
    // Reopening after a satellite look starts on the street map again.
    assert.equal(net.satellite, 0, 'no satellite tile before anyone asks');
    await by('business-map-layer-satellite').tap();
    assert.equal(await by('business-map-layer-satellite').getAttribute('aria-pressed'), 'true');
    await by('business-map-back').tap();
    await by('business-map-fullscreen').waitFor({ state: 'hidden' });
    await show();
    await street('street on reopen');
    await waitAddress('Looked up ' + (looked + 2));
    await search('Koyambedu');
    await by('business-location-result').tap();
    await waitAddress('Koyambedu Wholesale Market');
    await page.getByRole('button', { name: text[o.locale].go, exact: true }).tap();
    await by('business-location-summary').waitFor();
    assert.match(await by('business-location-summary').textContent(), /Koyambedu.*600107/);
    assert.deepEqual(errors, []);
    await ctx.close();
  },
  async 'late answers, GPS and failures'(o) {
    const { page, by, net, shot, show, address, waitAddress, drag, go, search, errors, ctx } = await openMap(o);
    await show();
    await waitAddress('Looked up 1');
    // A slow lookup for the old pin must not replace the newer pin's address.
    net.reverseDelay = 1500;
    await drag(-50, 0);
    await page.waitForTimeout(600);
    assert.equal(net.reverse, 2);
    assert(await go().isDisabled(), 'no confirming while the address is unknown');
    net.reverseDelay = 0;
    await drag(-50, 0);
    await waitAddress('Looked up 3');
    await page.waitForTimeout(1300);
    assert.equal(await address(), 'Looked up 3');
    // A pin moved during a search closes it, so the late list does not cover the new choice.
    net.answers = [place('Late Result', 80.3, 13.1)]; net.searchDelay = 1200;
    await search('Late place');
    await page.waitForTimeout(150);
    await drag(40, 0);
    await waitAddress('Looked up 4');
    await page.waitForTimeout(1300);
    assert.equal(await page.getByTestId('business-location-result').count(), 0);
    assert.equal(await address(), 'Looked up 4');
    net.searchDelay = 0;
    await by('business-map-recenter').tap();
    await page.getByText(text[o.locale].denied).filter({ visible: true }).waitFor();
    await shot('5-gps-denied');
    // A slow GPS fix also gives way to a newer pin.
    await ctx.grantPermissions(['geolocation']);
    await page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => setTimeout(() => ok({ coords: { latitude: 12.9, longitude: 80.2, accuracy: 9 }, timestamp: Date.now() }), 1200); });
    await by('business-map-recenter').tap();
    await page.waitForTimeout(200);
    assert(await go().isDisabled(), 'no confirming while GPS is still looking');
    await drag(0, 50);
    await waitAddress('Looked up 5');
    await page.waitForTimeout(1300);
    assert.equal(await address(), 'Looked up 5');
    await by('business-map-recenter').tap();
    await waitAddress('Looked up 6');
    net.answers = [];
    await page.waitForTimeout(1000);
    await search('Nowhere at all');
    await by('business-location-search-status').waitFor();
    await page.waitForTimeout(200);
    await shot('6-no-results');
    await page.waitForTimeout(1000);
    net.failSearch = true;
    await search('Server down');
    await by('business-location-search-status').waitFor();
    await page.waitForTimeout(200);
    await by('business-location-search-clear').tap();
    assert.equal(await by('business-location-search').inputValue(), '');
    assert.equal(await page.getByTestId('business-location-search-status').count(), 0);
    // No address for the pin: Continue leads to the form, and nothing is invented.
    net.failReverse = true;
    await drag(30, -40);
    await page.waitForTimeout(1200);
    await shot('7-no-address');
    await go().tap();
    await by('business-location-address').waitFor();
    assert.equal(await by('business-location-address').inputValue(), '');
    assert.deepEqual(errors, []);
    await ctx.close();
  },
  async 'street map failure keeps a way forward'(o) {
    const { page, by, net, shot, show, street, reachable, errors, ctx } = await openMap(o);
    net.failStreet = true;
    await show();
    await page.getByTestId('business-map-layer-toggle').waitFor({ state: 'detached' });
    await by('business-map-retry').waitFor();
    await page.waitForFunction(() => !document.querySelector('[data-testid="business-map-pan"]'), null, { timeout: 14000 });
    assert.equal(net.satellite, 0, 'a failed street map does not switch to satellite');
    await page.waitForTimeout(250);
    await reachable(['business-map-manual', 'business-map-back']);
    await shot('8-map-failed');
    net.failStreet = false;
    await by('business-map-retry').tap();
    await street('street after retry');
    net.failReverse = true;
    await by('business-map-manual').tap();
    await by('business-location-address').waitFor();
    assert.deepEqual(errors, []);
    await ctx.close();
  },
  async 'Google opens on streets and falls back to streets'(o) {
    for (const googleWorks of [true, false]) {
      const { page, by, net, show, street, reachable, errors, ctx } = await openMap({ ...o, googleKey: 'test-key-not-real' });
      net.googleWorks = googleWorks;
      await show();
      await street('street on open');
      assert.equal(net.google, 1, 'Google is asked first when a key is set');
      if (googleWorks) {
        assert.equal(await page.evaluate(() => window.googleOptions.mapTypeId), 'roadmap');
        await by('business-map-layer-satellite').tap();
        assert.equal(await page.evaluate(() => window.googleOptions.mapTypeId), 'hybrid');
        await page.evaluate(() => window.gm_authFailure()); // The key stops working while satellite is on.
      }
      await page.getByText('© OpenMapTiles', { exact: true }).waitFor();
      await street('street after the fallback');
      assert.equal(net.satellite, 0);
      await reachable(controls);
      assert.deepEqual(errors, []);
      await ctx.close();
    }
  },
  async 'keyboard, short screen and large text'(o) {
    const { page, by, net, shot, show, waitAddress, go, reachable, errors, ctx } = await openMap(o);
    await show();
    await waitAddress('Looked up 1');
    await page.setViewportSize({ width: o.width, height: 420 });
    await page.waitForTimeout(300);
    await reachable(controls.filter(id => !id.includes('layer')));
    await page.setViewportSize({ width: o.width, height: o.height });
    await page.waitForTimeout(300);
    net.answers = [place('Koyambedu Wholesale Market', 80.1948, 13.0694, { locality: 'Koyambedu' }), place('Koyambedu Metro', 80.1949, 13.0735)];
    await by('business-location-search').tap();
    await by('business-location-search').fill('Koyambedu');
    await page.setViewportSize({ width: o.width, height: o.height - 290 });
    await by('business-map-sheet').waitFor({ state: 'hidden' });
    await by('business-location-search-submit').tap();
    await by('business-location-result').waitFor();
    await reachable(['business-location-result', 'business-location-search-clear', 'business-map-back']);
    await page.waitForTimeout(200);
    await shot('9-keyboard');
    await by('business-location-result').tap();
    await page.setViewportSize({ width: o.width, height: o.height });
    await by('business-map-sheet').waitFor();
    await waitAddress('Koyambedu Wholesale Market');
    await page.addStyleTag({ content: '[data-testid="business-map-sheet"] *, [data-testid="business-map-recenter"] * {font-size:23px!important;line-height:32px!important}' });
    await page.waitForTimeout(400);
    await shot('10-large-text');
    await reachable(['business-map-continue', 'business-map-manual', 'business-map-zoom-in', 'business-map-recenter']);
    assert(await go().isEnabled());
    assert.deepEqual(errors, []);
    await ctx.close();
  },
};
const names = Object.keys(cases);
const sizes = { en: { locale: 'en', width: 412, height: 844, reducedMotion: 'no-preference' }, hi: { locale: 'hi', width: 360, height: 740 }, ta: { locale: 'ta', width: 320, height: 640 } };
const only = process.env.MAP_CASES?.split(',').map(Number);
const jobs = [[0, sizes.en], [0, sizes.ta], [0, sizes.hi], [1, sizes.en], [1, sizes.ta], [2, sizes.ta], [4, sizes.ta], [4, sizes.en], [3, sizes.hi]].filter(([i]) => !only || only.includes(i));
let failed = 0;
try {
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [i, o] = job;
      await cases[names[i]]({ scale: Number(process.env.MAP_SCALE ?? 1), ...o }).then(() => console.log('PASS', names[i], o.locale, o.width),
        error => { failed++; console.error('FAIL', names[i], o.locale, o.width, error.stack.split('\n').filter(line => !line.includes('node_modules')).slice(0, 7).join('\n')); });
    }
  };
  await Promise.all([worker(), worker(), worker()]);
} finally { await browser.close(); }
process.exitCode = failed ? 1 : 0;
