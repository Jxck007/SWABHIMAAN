import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { WebView } from 'react-native-webview';
import { mapStyle, type MapCommand, type MapSurfaceProps } from './BusinessMap-provider';

export type MapHandle = { send: (command: MapCommand) => void };
const JS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.15.0/dist/maplibre-gl.js';
const CSS = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.15.0/dist/maplibre-gl.css';
const JS_INTEGRITY = 'sha384-YhF9vhIfvucb/wOyTQ2aaSCaHO3Tzp/lb74ZMq7t2VBHZfrW3+FojKSxIEVynxN8';
const CSS_INTEGRITY = 'sha384-mnM9NG1099tBMNxdDQNDKIxYcn/fmqQXFJvbT5l1MsrWvzfxBEffceBsw75/cW2R';
const HTML_ORIGIN = 'https://swabhimaan-map.invalid/';

function mapHtml(camera: MapSurfaceProps['camera']) {
  const position = JSON.stringify([camera.x, camera.y]);
  const zoom = JSON.stringify(camera.zoom);
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'unsafe-inline' https://cdn.jsdelivr.net; worker-src blob:; img-src data: blob: https://tiles.openfreemap.org; connect-src https://tiles.openfreemap.org; font-src https://tiles.openfreemap.org;">
<link href="${CSS}" rel="stylesheet" crossorigin="anonymous" integrity="${CSS_INTEGRITY}"><style>html,body,#map{width:100%;height:100%;margin:0;overflow:hidden;background:#edf0e7}</style>
<script src="${JS}" crossorigin="anonymous" integrity="${JS_INTEGRITY}"></script></head><body><div id="map"></div><script>
const send=(event, data)=>window.ReactNativeWebView.postMessage(JSON.stringify({event, data}));
try{
const map=new maplibregl.Map({container:'map',style:${JSON.stringify(mapStyle)},center:${position},zoom:${zoom},minZoom:5,maxZoom:18,maxBounds:[[67,6],[98,38]],attributionControl:false,dragRotate:false,pitchWithRotate:false,scrollZoom:false,touchPitch:false,renderWorldCopies:false});
map.touchZoomRotate.disableRotation();
let ready=false;
const markReady=()=>{if(!ready){ready=true;map.off('render',detectStreets);send('ready');}};
const detectStreets=()=>{if(map.isStyleLoaded()&&map.getSource('openmaptiles')&&map.queryRenderedFeatures().some(feature=>feature.source==='openmaptiles'))markReady();};
map.on('render',detectStreets);
map.on('sourcedata',e=>{if(e.tile?.state==='loaded'&&e.sourceId==='openmaptiles')markReady();});
map.on('error',e=>{if(!ready&&(e.error?.url===${JSON.stringify(mapStyle)}||e.error?.url==='https://tiles.openfreemap.org/planet'))send('failure');});
map.on('webglcontextlost',()=>send('failure'));
map.on('movestart',()=>{if(ready)send('moving');});
map.on('moveend',()=>{if(ready){const point=map.getCenter();send('move',{x:point.lng,y:point.lat,zoom:map.getZoom()});}});
window.mapCommand=(command)=>{
 if(command.action==='center')map.jumpTo({center:[command.camera.x,command.camera.y],zoom:command.camera.zoom});
 if(command.action==='zoom')map.jumpTo({zoom:map.getZoom()+command.amount});
 if(command.action==='pan')map.panBy([command.dx,command.dy],{duration:0});
};
}catch{send('failure');}
</script></body></html>`;
}

export function MapSurface({ ref, camera, mapLabel, onReady, onFailure, onMoving, onMove }: MapSurfaceProps & { ref: Ref<MapHandle> }) {
  const webView = useRef<WebView>(null);
  const [source] = useState(() => ({ html: mapHtml(camera), baseUrl: HTML_ORIGIN }));
  useImperativeHandle(ref, () => ({
    send(command) { webView.current?.injectJavaScript(`window.mapCommand?.(${JSON.stringify(command)});true;`); },
  }), []);
  return <WebView ref={webView} source={source}
    testID="business-map-pan" accessibilityLabel={mapLabel}
    onShouldStartLoadWithRequest={event => event.url === 'about:blank' || event.url === HTML_ORIGIN}
    originWhitelist={['about:blank', 'https://swabhimaan-map.invalid']}
    setSupportMultipleWindows={false} javaScriptCanOpenWindowsAutomatically={false}
    allowFileAccess={false} allowUniversalAccessFromFileURLs={false} mixedContentMode="never"
    sharedCookiesEnabled={false} thirdPartyCookiesEnabled={false} domStorageEnabled={false}
    scrollEnabled={false} onError={onFailure} onHttpError={onFailure}
    onContentProcessDidTerminate={onFailure} onRenderProcessGone={onFailure}
    onMessage={message => {
      try {
        const { event, data } = JSON.parse(message.nativeEvent.data);
        if (event === 'ready') onReady();
        else if (event === 'failure') onFailure();
        else if (event === 'moving') onMoving();
        else if (event === 'move' && data && Number.isFinite(data.x) && Number.isFinite(data.y) && Number.isFinite(data.zoom)) {
          onMove({ x: data.x, y: data.y, zoom: data.zoom });
        }
      } catch { /* Ignore a malformed bridge message. */ }
    }} />;
}
