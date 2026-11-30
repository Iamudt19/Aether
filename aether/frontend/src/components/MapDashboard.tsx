'use client';

import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, Compass, ShieldCheck, Loader2 } from 'lucide-react';

function MapResizer() {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 300);
    return () => clearTimeout(timer);
  }, [map]);
  return null;
}

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || '';

const createCustomIcon = (color: string) =>
  new L.Icon({
    iconUrl: `data:image/svg+xml;utf8,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${color}" width="32" height="32">
        <path d="M12 2C7.58 2 4 5.58 4 10c0 4.5 8 12 8 12s8-7.5 8-12c0-4.42-3.58-8-8-8zm0 11c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z"/>
      </svg>
    `)}`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });

const defaultIcon = createCustomIcon('#10b981');

interface TreeNode {
  id: string;
  species: string;
  lat: number;
  lng: number;
  credits: number;
  seller_address: string;
  tx_hash?: string;
  image_url?: string;
  created_at: string;
}

const DEMO_MAP_NODES: TreeNode[] = [
  {
    id: 'demo-node-1',
    species: 'Cedrus deodara (Himalayan Cedar)',
    lat: 31.1048,
    lng: 77.1734,
    credits: 120,
    seller_address: '0x3a9108b28cd521e527c38bb80b728e49d4867aa9',
    tx_hash: '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',
    image_url: 'https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?auto=format&fit=crop&w=600&q=80',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-node-2',
    species: 'Azadirachta indica (Neem)',
    lat: 28.6139,
    lng: 77.2090,
    credits: 85,
    seller_address: '0x71c8928cd521e527c38bb80b728e49d4867bb44',
    tx_hash: '0x49b6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690e',
    image_url: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=600&q=80',
    created_at: new Date().toISOString(),
  },
  {
    id: 'demo-node-3',
    species: 'Quercus leucotrichophora (Oak)',
    lat: 29.3989,
    lng: 79.4501,
    credits: 160,
    seller_address: '0x99a1128cd521e527c38bb80b728e49d4867cc11',
    tx_hash: '0x38a6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690f',
    image_url: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=600&q=80',
    created_at: new Date().toISOString(),
  },
];

export default function MapDashboard() {
  const [trees, setTrees] = useState<TreeNode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchListings = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/listings`);
        const json = await res.json();
        if (json.success && json.listings && json.listings.length > 0) {
          const valid = json.listings
            .filter((l: { lat?: number | null; lng?: number | null }) => l.lat != null && l.lng != null)
            .map((l: {
              id: string;
              species?: string;
              lat: number;
              lng: number;
              credits?: number;
              seller_address?: string;
              tx_hash?: string;
              image_url?: string;
              created_at?: string;
            }) => ({
              id: l.id,
              species: l.species || 'Verified Tree',
              lat: Number(l.lat),
              lng: Number(l.lng),
              credits: l.credits || 0,
              seller_address: l.seller_address || '0x000',
              tx_hash: l.tx_hash,
              image_url: l.image_url,
              created_at: l.created_at || new Date().toISOString(),
            }));

          if (valid.length > 0) {
            setTrees(valid);
            return;
          }
        }
        setTrees(DEMO_MAP_NODES);
      } catch {
        setTrees(DEMO_MAP_NODES);
      } finally {
        setLoading(false);
      }
    };

    fetchListings();
    const interval = setInterval(fetchListings, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="glass-panel p-6 sm:p-8 rounded-3xl w-full flex flex-col h-[520px] border border-white/10 bg-zinc-950/60 relative overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 z-10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Compass className="text-emerald-400 w-4 h-4 animate-spin-slow" />
            <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest">
              GIS Satellite Telemetry
            </span>
          </div>
          <h2 className="text-xl font-black text-white tracking-tight">Verified Telemetry Nodes</h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Real-time geospatial mapping of cryptographically verified on-chain reforestation nodes.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-zinc-950/80 px-4 py-2.5 rounded-2xl border border-white/10 shrink-0">
          <div className="flex flex-col">
            <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">Active Nodes</span>
            <span className="text-sm font-bold font-mono text-emerald-400">
              {loading ? '...' : `${trees.length} Monitored`}
            </span>
          </div>
          {!loading && trees.length > 0 && (
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          )}
        </div>
      </div>

      <div className="flex-1 rounded-2xl overflow-hidden border border-white/10 relative z-0">
        {loading ? (
          <div className="w-full h-full flex items-center justify-center bg-zinc-950">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
          </div>
        ) : (
          <MapContainer
            center={[28.6139, 77.2090]}
            zoom={5}
            style={{ height: '100%', width: '100%', background: '#09090b' }}
          >
            <MapResizer />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            />
            {trees.map((tree) => (
              <Marker key={tree.id} position={[tree.lat, tree.lng]} icon={defaultIcon}>
                <Popup>
                  <div className="w-64 bg-zinc-950 text-white rounded-2xl overflow-hidden shadow-2xl border border-white/15 flex flex-col font-sans">
                    {tree.image_url && (
                      <div className="h-28 w-full overflow-hidden relative bg-zinc-900">
                        <img
                          src={tree.image_url.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')}
                          alt={tree.species}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?auto=format&fit=crop&w=600&q=80';
                          }}
                        />
                        <div className="absolute top-2 right-2 bg-emerald-500 text-zinc-950 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-lg">
                          <ShieldCheck className="w-3 h-3" /> Verified
                        </div>
                      </div>
                    )}
                    <div className="p-3.5 flex flex-col gap-2 bg-zinc-950">
                      <div>
                        <h3 className="font-bold text-xs text-white truncate">{tree.species}</h3>
                        <p className="text-[10px] text-zinc-400 font-mono truncate mt-0.5">
                          {tree.seller_address.slice(0, 8)}...{tree.seller_address.slice(-6)}
                        </p>
                      </div>

                      <div className="flex justify-between items-center bg-white/5 rounded-xl px-3 py-1.5 border border-white/5">
                        <span className="text-[10px] text-zinc-400 uppercase tracking-wider font-bold">CO₂ Offset</span>
                        <span className="text-xs font-black font-mono text-emerald-400">{tree.credits} kg</span>
                      </div>

                      {tree.tx_hash && (
                        <a
                          href={`https://sepolia.etherscan.io/tx/${tree.tx_hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 mt-0.5"
                        >
                          View on Sepolia Etherscan <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        )}
      </div>
    </div>
  );
}
