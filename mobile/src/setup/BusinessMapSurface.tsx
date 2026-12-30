import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { satelliteMapStyle, streetMapStyle, type MapCommand, type MapSurfaceProps } from './BusinessMap-provider';
import { offlineMap } from './BusinessMap-offline';
import { googleMapDocument } from './BusinessMapGoogleDocument';
import { offlineMapDocument } from './BusinessMapOfflineDocument';

export type MapHandle = { send: (command: MapCommand) => void };
const JS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js';
const CSS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css';
const JS_INTEGRITY = 'sha384-nXMl9YiLoSG5KBPTFgvxVuIqQQcqIvo0bFrvoEaGJC6r7IibIzF1S36Zbf/sKBtL';
const CSS_INTEGRITY = 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK';
const HTML_ORIGIN = 'https://swabhimaan-map.invalid/';

function mapHtml(camera: MapSurfaceProps['camera']) {
  const position = JSON.stringify([camera.x, camera.y]);
  const zoom = JSON.stringify(camera.zoom);
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'unsafe-inline' https://cdn.jsdelivr.net; worker-src blob:; img-src data: blob: https://tiles.openfreemap.org https://server.arcgisonline.com; connect-src https://tiles.openfreemap.org https://server.arcgisonline.com; font-src https://tiles.openfreemap.org;">
<link href="${CSS}" rel="stylesheet" crossorigin="anonymous" integrity="${CSS_INTEGRITY}"><style>html,body,#map{width:100%;height:100%;margin:0;overflow:hidden;background:#edf0e7}</style>
<script src="${JS}" crossorigin="anonymous" integrity="${JS_INTEGRITY}"></script></head><body><div id="map"></div><script>
const send=(event, data)=>window.ReactNativeWebView.postMessage(JSON.stringify({event, data}));
try{
const satellite=${JSON.stringify(satelliteMapStyle)};
const street=${JSON.stringify(streetMapStyle)};
const map=new maplibregl.Map({container:'map',style:satellite,center:${position},zoom:${zoom},minZoom:5,maxZoom:19,maxBounds:[[67,6],[98,38]],attributionControl:false,dragRotate:false,pitchWithRotate:false,scrollZoom:false,touchPitch:false,trackResize:false,renderWorldCopies:false});
let lastBearing=0;
map.on('rotate',()=>{const bearing=Math.round(map.getBearing());if(bearing!==lastBearing){lastBearing=bearing;send('rotate',bearing);}});
let ready=false;
const markReady=()=>{if(!ready){ready=true;map.off('render',detectTiles);send('ready');}};
const detectTiles=()=>{if(map.isStyleLoaded()&&(map.getSource('esri-imagery')||(map.getSource('openmaptiles')&&map.queryRenderedFeatures().some(feature=>feature.source==='openmaptiles'))))markReady();};
map.on('render',detectTiles);
map.on('sourcedata',e=>{if(e.tile?.state==='loaded'&&(e.sourceId==='esri-imagery'||e.sourceId==='openmaptiles'))markReady();});
map.on('error',e=>{if(!ready&&(e.error?.url===street||e.error?.url==='https://tiles.openfreemap.org/planet'))send('failure');});
map.on('webglcontextlost',()=>send('failure'));
let moving=false,resizePending=false;
map.on('movestart',()=>{moving=true;if(ready)send('moving');});
map.on('moveend',()=>{moving=false;if(ready){const point=map.getCenter();send('move',{x:point.lng,y:point.lat,zoom:map.getZoom()});}if(resizePending){resizePending=false;map.resize();}});
new ResizeObserver(()=>{if(moving)resizePending=true;else map.resize();}).observe(document.getElementById('map'));
window.mapCommand=(command)=>{
 if(command.action==='center')map.jumpTo({center:[command.camera.x,command.camera.y],zoom:command.camera.zoom});
 if(command.action==='zoom')map.jumpTo({zoom:map.getZoom()+command.amount});
 if(command.action==='pan')map.panBy([command.dx,command.dy],{duration:0});
 if(command.action==='north')map.resetNorth({duration:300});
 if(command.action==='style')map.setStyle(command.mode==='street'?street:satellite);
};
}catch{send('failure');}
</script></body></html>`;
}

export function MapSurface({ ref, camera, locale, provider, mapLabel, onReady, onFailure, onMoving, onMove, onRotate }: MapSurfaceProps & { ref: Ref<MapHandle> }) {
  const webView = useRef<WebView>(null);
  const [source] = useState(() => ({ html: provider === 'google' ? googleMapDocument(camera, locale ?? 'en') : offlineMap ? offlineMapDocument(camera,locale) : mapHtml(camera), baseUrl: HTML_ORIGIN }));
  useImperativeHandle(ref, () => ({
    send(command) { webView.current?.injectJavaScript(`window.mapCommand?.(${JSON.stringify(command)});true;`); },
  }), []);
  return <WebView ref={webView} source={source}
    testID="business-map-pan" accessibilityLabel={mapLabel}
    onShouldStartLoadWithRequest={event => {
      if (event.url === 'about:blank' || event.url === HTML_ORIGIN) return true;
      // Google's logo and terms links open outside the app, never inside this map.
      if (provider === 'google' && event.isTopFrame !== false && /^https:\/\/(www|maps)\.google\.com\//.test(event.url)) void Linking.openURL(event.url).catch(() => {});
      return false;
    }}
    originWhitelist={['*']}
    setSupportMultipleWindows={false} javaScriptCanOpenWindowsAutomatically={false}
    allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never"
    sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} domStorageEnabled={false}
    scrollEnabled={false} nestedScrollEnabled={true} onError={onFailure} onHttpError={onFailure}
    onContentProcessDidTerminate={onFailure} onRenderProcessGone={onFailure}
    onMessage={message => {
      try {
        const { event, data } = JSON.parse(message.nativeEvent.data);
        if (event === 'ready') onReady();
        else if (event === 'failure') onFailure();
        else if (event === 'moving') onMoving();
        else if (event === 'rotate' && Number.isFinite(data)) onRotate?.(data);
        else if (event === 'move' && data && Number.isFinite(data.x) && Number.isFinite(data.y) && Number.isFinite(data.zoom)) {
          if (data.x < 67 || data.x > 98 || data.y < 6 || data.y > 38 || data.zoom < 4.5 || data.zoom > 19) return;
          onMove({ x: data.x, y: data.y, zoom: data.zoom },data.selected===true);
        }
      } catch { /* Ignore a malformed bridge message. */ }
    }} />;
}
