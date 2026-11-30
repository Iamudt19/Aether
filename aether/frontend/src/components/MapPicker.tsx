'use client';

import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation } from 'lucide-react';

const createCustomPickerIcon = () =>
  new L.Icon({
    iconUrl: `data:image/svg+xml;utf8,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#10b981" width="34" height="34">
        <path d="M12 2C7.58 2 4 5.58 4 10c0 4.5 8 12 8 12s8-7.5 8-12c0-4.42-3.58-8-8-8zm0 11c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z"/>
      </svg>
    `)}`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -34],
  });

const pickerIcon = createCustomPickerIcon();

// Resize invalidation helper to prevent zero-height tile collapses
function MapResizer({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    map.setView(center, map.getZoom());
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);
    return () => clearTimeout(timer);
  }, [map, center]);
  return null;
}

interface MapPickerProps {
  initialLat?: number;
  initialLng?: number;
  onLocationSelect: (lat: number, lng: number) => void;
}

function LocationMarker({ position, onLocationSelect }: { position: [number, number]; onLocationSelect: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });

  return <Marker position={position} icon={pickerIcon} />;
}

export default function MapPicker({ initialLat = 28.6139, initialLng = 77.2090, onLocationSelect }: MapPickerProps) {
  const [coords, setCoords] = useState<[number, number]>([initialLat, initialLng]);

  useEffect(() => {
    if (initialLat && initialLng) {
      setCoords([initialLat, initialLng]);
    }
  }, [initialLat, initialLng]);

  const handleSelect = (lat: number, lng: number) => {
    setCoords([lat, lng]);
    onLocationSelect(lat, lng);
  };

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-mono font-semibold text-zinc-400 flex items-center gap-1.5">
          <Navigation className="w-3 h-3 text-emerald-400" /> Click map to place tree coordinates
        </span>
        <span className="text-[11px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
          {coords[0].toFixed(4)}°N, {coords[1].toFixed(4)}°E
        </span>
      </div>

      <div className="h-[240px] sm:h-[280px] w-full min-h-[240px] rounded-2xl overflow-hidden border border-zinc-800 bg-zinc-950 relative z-0">
        <MapContainer
          center={coords}
          zoom={8}
          style={{ height: '100%', width: '100%', background: '#09090b' }}
          scrollWheelZoom={true}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://carto.com/attributions">CARTO</a>'
          />
          <MapResizer center={coords} />
          <LocationMarker position={coords} onLocationSelect={handleSelect} />
        </MapContainer>
      </div>
    </div>
  );
}
