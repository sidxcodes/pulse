import { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents, Circle } from 'react-leaflet';
import L from 'leaflet';
import { sportOf } from '../lib/sports.js';

// Free OpenStreetMap tiles, darkened with a CSS filter to match the app. No API key needed.
// To use another provider (Stadia, MapTiler, Thunderforest…), set VITE_MAP_TILE_URL and
// VITE_MAP_TILE_ATTRIBUTION in client/.env.
const CUSTOM_TILE_URL = import.meta.env.VITE_MAP_TILE_URL;
const TILE_URL = CUSTOM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const TILE_CLASS = CUSTOM_TILE_URL ? '' : 'tiles--dark';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function gameIcon(game, selected) {
  const s = sportOf(game.sport);
  const total = (game.reactions || []).reduce((n, r) => n + r.count, 0);
  const top = [...(game.reactions || [])].sort((a, b) => b.count - a.count)[0];
  const variant = game.status === 'live' ? 'live' : game.kind === 'match' ? 'match' : 'soon';
  return L.divIcon({
    className: 'pin-wrap',
    iconSize: [46, 46],
    iconAnchor: [23, 23],
    html: `<div class="pin pin--${variant}${selected ? ' is-selected' : ''}">
      ${variant === 'live' ? '<span class="pin__pulse"></span>' : ''}
      <span class="pin__body">${esc(s.short)}</span>
      ${total ? `<span class="pin__react">${esc(top.emoji)} ${total}</span>` : ''}
    </div>`,
  });
}

function clubIcon(club, selected) {
  return L.divIcon({
    className: 'pin-wrap',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<div class="pin pin--club${selected ? ' is-selected' : ''}"><span class="pin__body">${
      club.liveCount ? '<i class="pin__dot"></i>' : ''
    }</span></div>`,
  });
}

const meIcon = L.divIcon({
  className: 'pin-wrap',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
  html: '<div class="pin-me"><span></span></div>',
});

const pickIcon = L.divIcon({
  className: 'pin-wrap',
  iconSize: [40, 48],
  iconAnchor: [20, 46],
  html: '<div class="pin-drop"><span></span></div>',
});

function Recenter({ center, zoom, token }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lng], zoom ?? map.getZoom(), { animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);
  return null;
}

function FocusOn({ point }) {
  const map = useMap();
  useEffect(() => {
    if (point) map.panTo([point.lat, point.lng], { animate: true });
  }, [point, map]);
  return null;
}

function ClickToPick({ onPick }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/** Keeps Leaflet's size correct when the map's container changes size (panels, sheets). */
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    if (!('ResizeObserver' in window)) return undefined;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

export default function MapView({
  center,
  zoom = 14,
  me,
  games = [],
  clubs = [],
  selected,
  onSelect,
  pick,
  onPick,
  radiusKm,
  recenterToken,
  className = '',
  interactive = true,
}) {
  const focus = useMemo(() => {
    if (!selected) return null;
    const item = selected.type === 'club' ? clubs.find((c) => c.id === selected.id) : games.find((g) => g.id === selected.id);
    return item?.location || null;
    // Only pan when the selection itself changes, not on every live update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.type, selected?.id]);

  return (
    <div className={`map ${className}`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        zoomControl={false}
        scrollWheelZoom={interactive}
        dragging={interactive}
        doubleClickZoom={interactive}
        attributionControl
        style={{ height: '100%', width: '100%' }}
      >
        {/* OSM's tile servers refuse requests without a Referer, so always send the origin. */}
        <TileLayer
          url={TILE_URL}
          attribution={ATTRIBUTION}
          className={TILE_CLASS}
          referrerPolicy="strict-origin-when-cross-origin"
          maxZoom={19}
        />
        <AutoResize />
        <Recenter center={center} zoom={zoom} token={recenterToken} />
        <FocusOn point={focus} />
        {onPick && <ClickToPick onPick={onPick} />}
        {me && radiusKm ? (
          <Circle
            center={[me.lat, me.lng]}
            radius={radiusKm * 1000}
            pathOptions={{ color: '#D4FF3F', weight: 1, opacity: 0.25, fillOpacity: 0.03, dashArray: '4 8' }}
          />
        ) : null}
        {clubs.map((c) =>
          c.location ? (
            <Marker
              key={`c-${c.id}`}
              position={[c.location.lat, c.location.lng]}
              icon={clubIcon(c, selected?.type === 'club' && selected.id === c.id)}
              eventHandlers={onSelect ? { click: () => onSelect({ type: 'club', id: c.id }) } : undefined}
              keyboard={!!onSelect}
              title={c.name}
              zIndexOffset={0}
            />
          ) : null
        )}
        {games.map((g) =>
          g.location ? (
            <Marker
              key={`g-${g.id}`}
              position={[g.location.lat, g.location.lng]}
              icon={gameIcon(g, selected?.type === 'game' && selected.id === g.id)}
              eventHandlers={onSelect ? { click: () => onSelect({ type: 'game', id: g.id }) } : undefined}
              keyboard={!!onSelect}
              title={g.title}
              zIndexOffset={g.status === 'live' ? 500 : 200}
            />
          ) : null
        )}
        {me && <Marker position={[me.lat, me.lng]} icon={meIcon} interactive={false} zIndexOffset={900} />}
        {pick && <Marker position={[pick.lat, pick.lng]} icon={pickIcon} interactive={false} zIndexOffset={1000} />}
      </MapContainer>
    </div>
  );
}
