"use client";
import { supportsPublicRoute } from "@/lib/data/recordEvidence";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createLeafletContext, LeafletProvider } from "@react-leaflet/core";
import {
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { CATEGORY_LABELS } from "@/lib/labels";
import { serviceArtPath } from "@/components/AtlasRecordArt";
import { isDemoPlace } from "@/lib/data/provenance";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import type { KyivAlertStatus, KyivShelter } from "@/lib/safety/types";
import { NearestShelterButton } from "@/components/NearestShelterButton";
import type { Coordinates, PlaceWithDistance } from "@/lib/types";

const KYIV: Coordinates = { latitude: 50.4501, longitude: 30.5234 };
const placeIcons = new Map<string, L.DivIcon>();

function placeIcon(place: PlaceWithDistance, active: boolean): L.DivIcon {
  const emergency = isPhoneConfirmedEmergency(place);
  // The engraving names the kind; red is only for an intake confirmed by phone.
  const ring = emergency ? "#8f2b22" : "#142f28";
  const size = active ? 46 : (emergency ? 40 : 36);
  const key = [place.category, emergency, active].join(":");
  const cached = placeIcons.get(key);
  if (cached) return cached;
  // Artwork URLs are closed over the local atlas, never provider-controlled.
  const art = serviceArtPath(place.category);
  const imageSize = active ? 30 : 23;
  // Leaflet sets `width: auto` on every picture in the marker pane: without an inline size the 240px engraving covers the map.
  const glyph = art ? `<img src="${art}" alt="" style="display:block;width:${imageSize}px;height:${imageSize}px;object-fit:contain;max-width:none">` : "◆";
  const icon = L.divIcon({
    className: "vetnear-pin",
    html: `<div class="vn-pin${active ? " vn-pin--selected" : ""}" style="--ring:${ring};width:${size}px;height:${size}px;">
        <span class="vn-pin__pulse"></span>
        <div class="vn-pin__body">
          <span>${glyph}</span>
        </div></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size],
  });
  placeIcons.set(key, icon);
  return icon;
}

let _userIcon: L.DivIcon | null = null;
function userIcon(): L.DivIcon {
  if (!_userIcon) {
    _userIcon = L.divIcon({
      className: "vetnear-user",
      html: `<div style="position:relative;width:20px;height:20px;">
          <span style="position:absolute;inset:0;border-radius:50%;background:#142f28;opacity:.25;
            animation:vnpulse 2s infinite ease-out;"></span>
          <span style="position:absolute;inset:5px;border-radius:50%;background:#f59b12;border:2px solid #142f28;"></span>
        </div>
        <style>@keyframes vnpulse{0%{transform:scale(1);opacity:.4}100%{transform:scale(2.4);opacity:0}}</style>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
  }
  return _userIcon;
}

let _shelterIcon: L.DivIcon | null = null;
function shelterIcon(): L.DivIcon {
  if (!_shelterIcon) {
    _shelterIcon = L.divIcon({
      className: "vetnear-shelter-pin",
      html: `<div style="width:38px;height:38px;border-radius:4px;background:#8f2b22;border:2px solid #fff;box-shadow:0 4px 12px rgba(20,47,40,.35);display:grid;place-items:center;color:#fff;font-size:20px;">⌂</div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
      popupAnchor: [0, -20],
    });
  }
  return _shelterIcon;
}

function allowMapMotion() {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Leaflet owns the DOM inside this element. Pair creation and removal in
// the same effect, including when React replays effects or remounts a view.
function MapCanvas({ children }: { children: ReactNode }) {
  const element = useRef<HTMLDivElement>(null);
  const [context, setContext] = useState<ReturnType<typeof createLeafletContext> | null>(null);
  useEffect(() => {
    if (!element.current) return;
    const animate = allowMapMotion();
    const map = L.map(element.current, {
      scrollWheelZoom: true, zoomAnimation: animate, fadeAnimation: animate, markerZoomAnimation: animate,
    });
    setContext(createLeafletContext(map));
    return () => { map.remove(); };
  }, []);

  return (
    <>
      <div ref={element} className="h-full w-full" role="region" aria-label="Карта закладів" />
      {context && <LeafletProvider value={context}>{children}</LeafletProvider>}
    </>
  );
}

function Recenter({ center, zoom }: { center: Coordinates; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([center.latitude, center.longitude], zoom, { animate: allowMapMotion() });
  }, [map, center.latitude, center.longitude, zoom]);
  return null;
}

function FitSafetyRoute({ origin, shelter }: { origin: Coordinates; shelter: KyivShelter }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(
      L.latLngBounds([
        L.latLng(origin.latitude, origin.longitude),
        L.latLng(shelter.latitude, shelter.longitude),
      ]),
      { padding: [48, 48], maxZoom: 16, animate: allowMapMotion() },
    );
  }, [map, origin.latitude, origin.longitude, shelter.latitude, shelter.longitude]);
  return null;
}

/** Draws a route from origin to dest. Tries OSRM; falls back to a straight line. */
function Routing({
  origin,
  dest,
}: {
  origin: Coordinates;
  dest: Coordinates;
}) {
  const [line, setLine] = useState<[number, number][]>([
    [origin.latitude, origin.longitude],
    [dest.latitude, dest.longitude],
  ]);
  const [routed, setRouted] = useState(false);
  const map = useMap();

  useEffect(() => {
    let cancelled = false;
    const straight: [number, number][] = [
      [origin.latitude, origin.longitude],
      [dest.latitude, dest.longitude],
    ];
    setLine(straight);
    setRouted(false);

    (async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${origin.longitude},${origin.latitude};${dest.longitude},${dest.latitude}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("routing unavailable");
        const data = await res.json();
        const coords: [number, number][] =
          data?.routes?.[0]?.geometry?.coordinates?.map(
            (c: [number, number]) => [c[1], c[0]],
          ) ?? straight;
        if (!cancelled) {
          setLine(coords);
          setRouted(true);
        }
      } catch {
        // Keep the straight-line fallback; external "Open route" link still works.
        if (!cancelled) setRouted(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [origin.latitude, origin.longitude, dest.latitude, dest.longitude]);

  useEffect(() => {
    const bounds = L.latLngBounds(line.map(([a, b]) => L.latLng(a, b)));
    map.fitBounds(bounds, { padding: [48, 48], animate: allowMapMotion() });
  }, [map, line]);

  return (
    <Polyline
      positions={line}
      pathOptions={{
        color: "#142f28",
        weight: 5,
        opacity: 0.85,
        dashArray: routed ? undefined : "8 10",
      }}
    />
  );
}

export default function MapView({
  places: records,
  origin,
  center,
  zoom = 13,
  activeId,
  routeTo,
  shelters = [],
  selectedShelterId,
  onSelectShelter,
  alert, onAlertStatus,
  onSelect,
}: {
  places: PlaceWithDistance[];
  origin?: Coordinates | null;
  center?: Coordinates | null;
  zoom?: number;
  activeId?: string | null;
  routeTo?: PlaceWithDistance | null;
  shelters?: KyivShelter[];
  selectedShelterId?: string | null;
  onSelectShelter?: (id: string) => void;
  alert?: KyivAlertStatus | null;
  onAlertStatus?: (value: KyivAlertStatus) => void;
  onSelect?: (id: string) => void;
}) {
  const places = records.filter(supportsPublicRoute);
  const selectedShelter = shelters.find((shelter) => shelter.id === selectedShelterId);
  const selectedPlace = places.find((p) => p.id === activeId);
  const c = (!selectedShelter && selectedPlace) || center || origin || KYIV;
  return (
    <MapCanvas>
      <Recenter center={c} zoom={selectedPlace && !selectedShelter ? Math.max(14, zoom) : zoom} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {origin && <Marker position={[origin.latitude, origin.longitude]} icon={userIcon()} />}

      {places.map((p) => (
        <Marker
          key={p.id}
          title={p.name}
          alt={p.name}
          zIndexOffset={p.id === activeId ? 400 : 0}
          position={[p.latitude, p.longitude]}
          icon={placeIcon(p, p.id === activeId)}
          eventHandlers={{ click: () => onSelect?.(p.id) }}
        >
          <Popup>
            <strong>{p.name}</strong>
            <br />
            {CATEGORY_LABELS[p.category]}
            {p.routeByAddress && <small style={{ display: "block" }}>Орієнтир за адресою, не точний вхід</small>}
            {isDemoPlace(p) && (
              <span style={{ display: "block", fontWeight: 700, marginTop: 2 }}>
                Демо-дані — телефонуйте, щоб підтвердити
              </span>
            )}
          </Popup>
        </Marker>
      ))}

      {shelters.map((shelter) => (
        <Marker
          key={`shelter-${shelter.id}`}
          position={[shelter.latitude, shelter.longitude]}
          icon={shelterIcon()}
          eventHandlers={{ click: () => onSelectShelter?.(shelter.id) }}
          zIndexOffset={1000}
        >
          <Popup>
            <strong>Укриття: {shelter.address}</strong>
            <br />
            <span>{shelter.shelterType ?? "Тип не вказано"}</span>
            <br />
            <span>{shelter.declaredOpen24h ? "У наборі: цілодобово" : "Графік потребує перевірки"}</span>
            <br />
            <span>Доступ до входу не перевірено наживо.</span>
            {onAlertStatus && <NearestShelterButton alert={alert ?? null} onAlertStatus={onAlertStatus} shelterId={shelter.id} />}
          </Popup>
        </Marker>
      ))}

      {origin && selectedShelter && (
        <>
          <FitSafetyRoute origin={origin} shelter={selectedShelter} />
          <Polyline
            positions={[
              [origin.latitude, origin.longitude],
              [selectedShelter.latitude, selectedShelter.longitude],
            ]}
            pathOptions={{ color: "#8f2b22", weight: 4, opacity: 0.85, dashArray: "7 8" }}
          />
        </>
      )}

      {origin && routeTo && supportsPublicRoute(routeTo) && (
        <Routing
          origin={origin}
          dest={{ latitude: routeTo.latitude, longitude: routeTo.longitude }}
        />
      )}
    </MapCanvas>
  );
}
