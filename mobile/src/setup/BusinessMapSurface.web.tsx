import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { Map } from 'maplibre-gl';
import { OfflineMapSurface } from './BusinessMapOfflineSurface.web';
import { offlineMap } from './BusinessMap-offline';
import { mapStyle, type MapCommand, type MapSurfaceProps } from './BusinessMap-provider';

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
        container: node.current, style: mapStyle, center: [x, y], zoom,
        minZoom: 5, maxZoom: 18, maxBounds: [[67, 6], [98, 38]], attributionControl: false,
        dragRotate: false, pitchWithRotate: false, scrollZoom: true, touchPitch: false, renderWorldCopies: false,
      });
      mapRef.current = map;
      map.touchZoomRotate.disableRotation();
      function markReady() {
        if (ready || !mounted) return;
        ready = true;
        map.off('render', detectStreets);
        latest.current.onReady();
      }
      function detectStreets() {
        if (!map.isStyleLoaded() || !map.getSource('openmaptiles')) return;
        // Source event metadata can vary; visible features prove a real tile rendered.
        if (map.queryRenderedFeatures().some(feature => feature.source === 'openmaptiles')) markReady();
      }
      map.on('render', detectStreets);
      map.on('sourcedata', event => {
        if (event.tile?.state === 'loaded' && event.sourceId === 'openmaptiles') markReady();
      });
      map.on('error', event => {
        const url = (event.error as { url?: string }).url;
        if (mounted && !ready && (url === mapStyle || url === 'https://tiles.openfreemap.org/planet')) latest.current.onFailure();
      });
      map.on('webglcontextlost', () => latest.current.onFailure());
      map.on('movestart', () => { if (ready) latest.current.onMoving(); });
      map.on('moveend', () => {
        if (!ready) return;
        const point = map.getCenter();
        latest.current.onMove({ x: point.lng, y: point.lat, zoom: map.getZoom() });
      });
      // Tap anywhere on the real map to smoothly place the pin right there.
      map.on('click', event => {
        if (!ready) return;
        map.easeTo({ center: event.lngLat, zoom: Math.max(map.getZoom(), 15), duration: 280 });
      });
      map.getCanvas().setAttribute('aria-label', latest.current.mapLabel);
      resize = new ResizeObserver(() => map.resize());
      resize.observe(node.current);
    }).catch(() => { if (mounted && !ready) latest.current.onFailure(); });
    return () => { mounted = false; resize?.disconnect(); mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  return <div ref={node} data-testid="business-map-pan" style={{ width: '100%', height: '100%' }}>
    <style>{'[data-testid="business-map-pan"] .maplibregl-canvas:focus:not(:focus-visible){outline:none}[data-testid="business-map-pan"] .maplibregl-canvas:focus-visible{outline:2px solid #235b42;outline-offset:-3px}'}</style>
  </div>;
}

export function MapSurface(props: MapSurfaceProps & { ref: Ref<MapHandle> }) {
  return offlineMap ? <OfflineMapSurface {...props} /> : <LiveMapSurface {...props} />;
}
