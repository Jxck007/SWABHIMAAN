import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { googleScriptUrl } from './BusinessMap-google';
import { liveMaxZoom, liveMinZoom, type Camera, type MapSurfaceProps } from './BusinessMap-provider';
import type { MapHandle } from './BusinessMapSurface.web';

type LatLng = { lat: () => number; lng: () => number };
type GoogleMap = {
  getCenter: () => LatLng | undefined; getZoom: () => number | undefined; getHeading: () => number | undefined;
  setCenter: (point: { lat: number; lng: number }) => void; setZoom: (zoom: number) => void; setHeading: (heading: number) => void;
  setMapTypeId: (id: string) => void; panBy: (x: number, y: number) => void;
  moveCamera: (options: { center: { lat: number; lng: number }; zoom: number }) => void;
  addListener: (event: string, handler: () => void) => { remove: () => void };
};
type GoogleWindow = Window & {
  google?: { maps?: { Map?: new (node: HTMLElement, options: object) => GoogleMap } };
  gm_authFailure?: () => void; swabhimaanGoogleReady?: () => void;
};

let loading: Promise<void> | undefined;
function loadGoogle(locale: string) {
  const page = window as GoogleWindow;
  if (page.google?.maps?.Map) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    page.swabhimaanGoogleReady = resolve;
    script.src = googleScriptUrl(locale, 'swabhimaanGoogleReady');
    script.async = true;
    script.onerror = () => { loading = undefined; script.remove(); reject(new Error('Google Maps did not load')); };
    document.head.append(script);
  });
  return loading;
}

/** Same contract as the MapLibre surface. Keep in step with BusinessMapGoogleDocument.ts. */
export function GoogleMapSurface({ ref, ...props }: MapSurfaceProps & { ref: Ref<MapHandle> }) {
  const node = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const run = useRef<MapHandle['send'] | null>(null);
  useImperativeHandle(ref, () => ({ send(command) { run.current?.(command); } }), []);

  useEffect(() => {
    let mounted = true;
    let resize: ResizeObserver | undefined;
    const listeners: { remove: () => void }[] = [];
    const page = window as GoogleWindow;
    // Google calls this for a missing, wrong, restricted or exhausted key.
    const failed = () => { if (mounted) latest.current.onFailure(); };
    page.gm_authFailure = failed;
    void loadGoogle(latest.current.locale ?? 'en').then(() => {
      const MapClass = page.google?.maps?.Map;
      const element = node.current;
      if (!mounted || !element || !MapClass) return;
      const { x, y, zoom } = latest.current.camera;
      let last: Camera = { x, y, zoom };
      const map = new MapClass(element, {
        center: { lat: y, lng: x }, zoom, minZoom: liveMinZoom, maxZoom: liveMaxZoom, mapTypeId: 'roadmap',
        renderingType: 'VECTOR', headingInteractionEnabled: true, tiltInteractionEnabled: false,
        disableDefaultUI: true, clickableIcons: false, gestureHandling: 'greedy',
        restriction: { latLngBounds: { west: 67, east: 98, south: 6, north: 38 }, strictBounds: false },
      });
      let ready = false, moving = false;
      let height = element.clientHeight;
      const begin = () => { if (ready && !moving) { moving = true; latest.current.onMoving(); } };
      const publish = () => {
        const center = map.getCenter();
        if (!center) return;
        last = { x: center.lng(), y: center.lat(), zoom: map.getZoom() ?? last.zoom };
        latest.current.onMove(last);
      };
      // The sheet below changes height between moves. Put the pin back rather than report a new place.
      const settle = () => { height = element.clientHeight; map.setCenter({ lat: last.y, lng: last.x }); };
      listeners.push(map.addListener('dragstart', begin), map.addListener('zoom_changed', begin),
        map.addListener('heading_changed', () => { begin(); latest.current.onRotate?.(map.getHeading() ?? 0); }),
        map.addListener('idle', () => {
          if (!mounted) return;
          if (!ready) { ready = true; latest.current.onReady(); return; }
          const center = map.getCenter();
          const shifted = !!center && (Math.abs(center.lng() - last.x) > 0.000001 || Math.abs(center.lat() - last.y) > 0.000001);
          const resized = element.clientHeight !== height;
          if (moving || (shifted && !resized)) { moving = false; publish(); }
          if (element.clientHeight !== height) settle();
        }));
      resize = new ResizeObserver(() => { if (!moving && element.clientHeight !== height) settle(); });
      resize.observe(element);
      run.current = command => {
        switch (command.action) {
          case 'center': {
            const target = command.camera;
            last = { ...last, x: target.x, y: target.y, zoom: target.zoom };
            map.moveCamera({ center: { lat: target.y, lng: target.x }, zoom: target.zoom });
            latest.current.onMove(last);
            break;
          }
          case 'zoom': map.setZoom(Math.round(map.getZoom() ?? last.zoom) + command.amount); break;
          case 'pan': begin(); map.panBy(command.dx, command.dy); break;
          case 'north': map.setHeading(0); break;
          case 'style': map.setMapTypeId(command.mode === 'street' ? 'roadmap' : 'hybrid'); break;
        }
      };
    }).catch(failed);
    return () => {
      mounted = false; run.current = null; resize?.disconnect(); listeners.forEach(listener => listener.remove());
      if (page.gm_authFailure === failed) page.gm_authFailure = undefined;
    };
  }, []);

  return <div ref={node} role="application" aria-label={props.mapLabel} data-testid="business-map-pan" data-provider="google" style={{ width: '100%', height: '100%' }} />;
}
