import * as gl from './vendor/maplibre-gl.mjs';
import { average, done, score } from './core.js';

gl.setWorkerUrl(new URL('vendor/maplibre-gl-worker.mjs', import.meta.url).href);
let map, ready, stale, view = { center: [-46.65, -23.56], zoom: 11 }, pins = [], chosen = null;
// The map's credits stay open for a moment, then fold into their button.
const quiet = m => setTimeout(() => m.getContainer().querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'), 5000);

const shape = places => ({ type: 'FeatureCollection', features: places.map(p => ({ type: 'Feature',
  geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
  properties: { id: p.id, name: p.name, score: average(p, 'food') ?? 0, label: average(p, 'food') === null ? (p.favourite ? '♥' : done(p, 'visit') || done(p, 'order') ? '✓' : '') : score(average(p, 'food')) } })) });

export function open(box, onPick) {
  // Without internet the first time there is no map. The next visit tries again, at the same spot.
  if (map && stale) { view = { center: map.getCenter(), zoom: map.getZoom() }; map.remove(); map = undefined; }
  if (map) { map.resize(); return ready; }
  stale = false;
  map = new gl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/bright', ...view,
    attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, fadeDuration: 0 });
  map.touchZoomRotate.disableRotation();
  map.addControl(new gl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'bottom-right');
  ready = new Promise((ok, fail) => {
    map.on('error', e => { if (!e.tile && e.sourceId !== 'pins') { stale = true; fail(e.error); } });
    map.on('style.load', () => {
    map.addSource('pins', { type: 'geojson', data: shape(pins), cluster: true, clusterMaxZoom: 13, clusterRadius: 46 });
    const one = ['!', ['has', 'point_count']], font = { 'text-font': ['Noto Sans Bold'], 'text-allow-overlap': true };
    map.addLayer({ id: 'groups', type: 'circle', source: 'pins', filter: ['has', 'point_count'],
      paint: { 'circle-color': '#c93a7e', 'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 50, 28], 'circle-stroke-width': 4, 'circle-stroke-color': 'rgba(255,220,234,.85)' } });
    map.addLayer({ id: 'group-count', type: 'symbol', source: 'pins', filter: ['has', 'point_count'],
      layout: { ...font, 'text-field': ['get', 'point_count'], 'text-size': 14 }, paint: { 'text-color': '#fff' } });
    map.addLayer({ id: 'one', type: 'circle', source: 'pins', filter: one, paint: { 'circle-radius': 16, 'circle-stroke-width': 2.5, 'circle-stroke-color': '#fff',
      'circle-color': ['case', ['>=', ['get', 'score'], 4], '#c93a7e', ['>=', ['get', 'score'], 3], '#e58bb0', ['>', ['get', 'score'], 0], '#8c6bb1', '#f08db6'] } });
    map.addLayer({ id: 'one-score', type: 'symbol', source: 'pins', filter: one, layout: { ...font, 'text-field': ['get', 'label'], 'text-size': 12 }, paint: { 'text-color': '#fff' } });
    map.addLayer({ id: 'one-name', type: 'symbol', source: 'pins', filter: one, minzoom: 13.5,
      layout: { 'text-font': ['Noto Sans Bold'], 'text-field': ['get', 'name'], 'text-size': 12, 'text-offset': [0, 1.7], 'text-anchor': 'top', 'text-max-width': 9 },
      paint: { 'text-color': '#4f2340', 'text-halo-color': '#fff', 'text-halo-width': 1.5 } });
    // The chosen one is drawn apart: never inside a group, always on top, dark, larger and with its name.
    map.addSource('chosen', { type: 'geojson', data: shape(chosen ? [chosen] : []) });
    map.addLayer({ id: 'chosen-glow', type: 'circle', source: 'chosen', paint: { 'circle-radius': 38, 'circle-color': '#c93a7e', 'circle-opacity': 0.25 } });
    map.addLayer({ id: 'chosen', type: 'circle', source: 'chosen', paint: { 'circle-radius': 23, 'circle-color': '#4f2340', 'circle-stroke-width': 4, 'circle-stroke-color': '#fff' } });
    map.addLayer({ id: 'chosen-score', type: 'symbol', source: 'chosen', layout: { ...font, 'text-field': ['case', ['==', ['get', 'label'], ''], '♥', ['get', 'label']], 'text-size': 16 }, paint: { 'text-color': '#fff' } });
    map.addLayer({ id: 'chosen-name', type: 'symbol', source: 'chosen', layout: { ...font, 'text-field': ['get', 'name'], 'text-size': 15, 'text-offset': [0, 2], 'text-anchor': 'top', 'text-max-width': 10 },
      paint: { 'text-color': '#4f2340', 'text-halo-color': '#fff', 'text-halo-width': 2.5 } });
    map.on('click', async e => {
      // A finger is wider than a pin.
      const near = [[e.point.x - 10, e.point.y - 10], [e.point.x + 10, e.point.y + 10]];
      const [hit] = map.queryRenderedFeatures(near, { layers: ['chosen', 'groups', 'one'] });
      if (!hit) return onPick(null);
      if (hit.properties.id) { map.easeTo({ center: hit.geometry.coordinates, duration: 350 }); return onPick(hit.properties.id); }
      map.easeTo({ center: hit.geometry.coordinates, zoom: await map.getSource('pins').getClusterExpansionZoom(hit.properties.cluster_id) + 0.3 });
    });
    quiet(map);
    ok();
  });
  });
  return ready;
}
export function show(places, pick) {
  chosen = pick;
  pins = places.filter(p => p.latitude !== null && p.id !== pick?.id);
  map?.getSource('pins')?.setData(shape(pins));
  map?.getSource('chosen')?.setData(shape(chosen ? [chosen] : []));
}
/** Goes to one restaurant. Another city is a jump, the same one a short slide. */
export function go(p) {
  const to = { center: [p.longitude, p.latitude], zoom: Math.max(map.getZoom(), 15) }, at = map.getCenter();
  // A little above the middle, clear of the card below.
  map.easeTo({ ...to, offset: [0, -40], duration: Math.hypot(at.lng - p.longitude, at.lat - p.latitude) > 0.5 ? 0 : 600 });
}
export function fit(places) {
  const at = places.filter(p => p.latitude !== null);
  if (!map || !at.length) return;
  const box = new gl.LngLatBounds();
  at.forEach(p => box.extend([p.longitude, p.latitude]));
  map.fitBounds(box, { padding: { top: 130, bottom: 60, left: 50, right: 50 }, maxZoom: 14.5, duration: 500 });
}
export const centre = () => map.getCenter();

/** A small still map for the page of one restaurant. */
export function small(box, p) {
  const m = new gl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/bright', center: [p.longitude, p.latitude], zoom: 15, interactive: false, attributionControl: { compact: true } });
  new gl.Marker({ color: '#c93a7e' }).setLngLat([p.longitude, p.latitude]).addTo(m);
  m.on('style.load', () => quiet(m));
  m.on('error', e => { if (!e.tile) box.hidden = true; });
  return m;
}
