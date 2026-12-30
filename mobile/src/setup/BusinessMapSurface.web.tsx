import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { Map } from 'maplibre-gl';
import { OfflineMapSurface } from './BusinessMapOfflineSurface.web';
import { GoogleMapSurface } from './BusinessMapGoogleSurface.web';
import { offlineMap } from './BusinessMap-offline';
import { satelliteMapStyle, streetMapStyle, type MapCommand, type MapSurfaceProps } from './BusinessMap-provider';

export type MapHandle = { send: (command: MapCommand) => void };

function LiveMapSurface({ ref, ...props }: MapSurfaceProps & { ref: Ref<MapHandle> }) {
  const node = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const latest = useRef(props);
  latest.current = props;

  useImperativeHandle(ref, () => ({
    send(command) {
      const map = mapRef.current;
      if (!map) return;
      switch (command.action) {
        case 'center': map.easeTo({ center: [command.camera.x, command.camera.y], zoom: command.camera.zoom, duration: 320 }); break;
        case 'zoom': map.easeTo({ zoom: map.getZoom() + command.amount, duration: 200 }); break;
        case 'pan': map.panBy([command.dx, command.dy], { duration: 0 }); break;
        case 'north': map.resetNorth({ duration: 300 }); break;
        case 'style': map.setStyle(command.mode === 'street' ? streetMapStyle : satelliteMapStyle); break;
      }
    },
  }), []);

  useEffect(() => {
    let mounted = true;
    let ready = false;
    let resize: ResizeObserver | undefined;
    void import('maplibre-gl').then(({ Map }) => {
      if (!mounted || !node.current) return;
      const { x, y, zoom } = latest.current.camera;
      const map = new Map({
        container: node.current, style: satelliteMapStyle, center: [x, y], zoom,
        minZoom: 5, maxZoom: 19, maxBounds: [[67, 6], [98, 38]], attributionControl: false,
        dragRotate: true, pitchWithRotate: false, dragPan: true, scrollZoom: true, touchPitch: false, trackResize: false, renderWorldCopies: false,
      });
      mapRef.current = map;
      map.on('rotate', () => latest.current.onRotate?.(map.getBearing()));
      let fellBackToStreet = false;
      function markReady() {
        if (ready || !mounted) return;
        ready = true;
        map.off('render', detectTiles);
        latest.current.onReady();
      }
      function detectTiles() {
        if (!map.isStyleLoaded()) return;
        if (map.getSource('esri-imagery')) { markReady(); return; }
        if (map.getSource('openmaptiles') && map.queryRenderedFeatures().some(feature => feature.source === 'openmaptiles')) markReady();
      }
      map.on('render', detectTiles);
      map.on('sourcedata', event => {
        if (event.tile?.state === 'loaded' && (event.sourceId === 'esri-imagery' || event.sourceId === 'openmaptiles')) markReady();
      });
      map.on('error', event => {
        const url = (event.error as { url?: string }).url ?? '';
        if (!mounted || ready) return;
        if (url.includes('arcgisonline.com') && !fellBackToStreet) {
          fellBackToStreet = true;
          map.setStyle(streetMapStyle);
          return;
        }
        if (url === streetMapStyle || url === 'https://tiles.openfreemap.org/planet') latest.current.onFailure();
      });
      map.on('webglcontextlost', () => latest.current.onFailure());
      // The sheet below changes height while the map moves. Resizing mid-animation
      // shifts the centre, and so the pin, by metres: wait for the move to finish.
      let isUserMoving = false;
      let resizePending = false;
      map.on('movestart', () => {
        if (!ready) return;
        isUserMoving = true;
        latest.current.onMoving();
      });
      map.on('moveend', () => {
        if (!ready) return;
        isUserMoving = false;
        const point = map.getCenter();
        latest.current.onMove({ x: point.lng, y: point.lat, zoom: map.getZoom() });
        if (resizePending) { resizePending = false; map.resize(); }
      });
      map.getCanvas().setAttribute('aria-label', latest.current.mapLabel);
      resize = new ResizeObserver(() => {
        if (isUserMoving) resizePending = true;
        else map.resize();
      });
      resize.observe(node.current);
    }).catch(() => { if (mounted && !ready) latest.current.onFailure(); });
    return () => { mounted = false; resize?.disconnect(); mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  return <div ref={node} data-testid="business-map-pan" style={{ width: '100%', height: '100%' }}>
    <style>{'[data-testid="business-map-pan"] .maplibregl-canvas:focus:not(:focus-visible){outline:none}[data-testid="business-map-pan"] .maplibregl-canvas:focus-visible{outline:2px solid #235b42;outline-offset:-3px}'}</style>
  </div>;
}

export function MapSurface(props: MapSurfaceProps & { ref: Ref<MapHandle> }) {
  if (props.provider === 'google') return <GoogleMapSurface {...props} />;
  return offlineMap ? <OfflineMapSurface {...props} /> : <LiveMapSurface {...props} />;
}
