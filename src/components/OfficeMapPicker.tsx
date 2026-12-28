"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export interface MapLocationItem {
  id: string;
  name: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  radius_meters: number;
  is_active: boolean;
}

export function OfficeMapPicker({
  latitude,
  longitude,
  radiusMeters,
  locations = [],
  selectedLocationId,
  onChangePin,
  onSelectLocation,
}: {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  locations?: MapLocationItem[];
  selectedLocationId?: string | null;
  onChangePin: (lat: number, lng: number) => void;
  onSelectLocation?: (loc: MapLocationItem) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const activeMarkerRef = useRef<any>(null);
  const activeCircleRef = useRef<any>(null);
  const savedLayerRef = useRef<any>(null);
  const onChangePinRef = useRef(onChangePin);
  const onSelectLocationRef = useRef(onSelectLocation);

  onChangePinRef.current = onChangePin;
  onSelectLocationRef.current = onSelectLocation;

  useEffect(() => {
    let mounted = true;
    let mapInstance: any = null;

    (async () => {
      const L = (await import("leaflet")).default;
      if (!mounted || !containerRef.current) return;

      const startLat = Number.isFinite(latitude) ? latitude : 17.4435;
      const startLng = Number.isFinite(longitude) ? longitude : 78.3772;

      mapInstance = L.map(containerRef.current, {
        center: [startLat, startLng],
        zoom: 16,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(mapInstance);

      const savedLayer = L.layerGroup().addTo(mapInstance);
      savedLayerRef.current = savedLayer;

      const activePinIcon = L.divIcon({
        className: "",
        html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
          <div style="width:28px;height:28px;border-radius:9999px;background:#1474BC;border:3px solid #ffffff;box-shadow:0 4px 10px rgba(15,23,42,0.3);display:flex;align-items:center;justify-content:center;">
            <div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div>
          </div>
          <div style="width:3px;height:8px;background:#1474BC;border-radius:2px;margin-top:-2px;"></div>
        </div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const activeMarker = L.marker([startLat, startLng], {
        draggable: true,
        icon: activePinIcon,
        zIndexOffset: 1000,
      }).addTo(mapInstance);

      const activeCircle = L.circle([startLat, startLng], {
        radius: Math.max(20, Number(radiusMeters) || 120),
        color: "#1474BC",
        fillColor: "#54BCB4",
        fillOpacity: 0.16,
        weight: 2,
      }).addTo(mapInstance);

      activeMarker.on("dragend", () => {
        const pos = activeMarker.getLatLng();
        onChangePinRef.current(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });

      mapInstance.on("click", (e: any) => {
        onChangePinRef.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });

      mapRef.current = mapInstance;
      activeMarkerRef.current = activeMarker;
      activeCircleRef.current = activeCircle;

      // Trigger one sync after map mounts
      setTimeout(() => {
        mapInstance?.invalidateSize();
      }, 100);
    })();

    return () => {
      mounted = false;
      if (mapInstance) {
        mapInstance.remove();
      }
      mapRef.current = null;
      activeMarkerRef.current = null;
      activeCircleRef.current = null;
      savedLayerRef.current = null;
    };
    // Initialize map once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update active pin + circle when coordinates or radius change
  useEffect(() => {
    const map = mapRef.current;
    const marker = activeMarkerRef.current;
    const circle = activeCircleRef.current;
    if (!map || !marker || !circle) return;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const currentPos = marker.getLatLng();
    const moved = Math.abs(currentPos.lat - latitude) > 0.000001 || Math.abs(currentPos.lng - longitude) > 0.000001;
    marker.setLatLng([latitude, longitude]);
    circle.setLatLng([latitude, longitude]);
    circle.setRadius(Math.max(20, Number(radiusMeters) || 120));

    if (moved) {
      map.panTo([latitude, longitude], { animate: true });
    }
  }, [latitude, longitude, radiusMeters]);

  // Render saved office markers & geofences
  useEffect(() => {
    let active = true;
    (async () => {
      const L = (await import("leaflet")).default;
      const layer = savedLayerRef.current;
      if (!active || !layer) return;

      layer.clearLayers();
      for (const loc of locations) {
        if (!Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) continue;
        if (loc.id === selectedLocationId) continue;

        const savedIcon = L.divIcon({
          className: "",
          html: `<div style="transform:translate(-50%,-50%);width:16px;height:16px;border-radius:9999px;background:${
            loc.is_active ? "#0f172a" : "#94a3b8"
          };border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);"></div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([loc.latitude, loc.longitude], { icon: savedIcon }).addTo(layer);
        marker.bindTooltip(`${loc.name} (${loc.radius_meters}m)`, { direction: "top", offset: [0, -10] });
        marker.on("click", (e: any) => {
          L.DomEvent.stopPropagation(e);
          onSelectLocationRef.current?.(loc);
        });

        L.circle([loc.latitude, loc.longitude], {
          radius: loc.radius_meters,
          color: loc.is_active ? "#64748b" : "#cbd5e1",
          fillColor: "#94a3b8",
          fillOpacity: 0.08,
          weight: 1.5,
          dashArray: "4 4",
        }).addTo(layer);
      }
    })();

    return () => {
      active = false;
    };
  }, [locations, selectedLocationId]);

  return (
    <div className="relative w-full h-[420px] rounded-[0.75rem] overflow-hidden border border-[var(--border)] bg-[var(--surface-muted)]">
      <div ref={containerRef} className="w-full h-full z-0" />
    </div>
  );
}
