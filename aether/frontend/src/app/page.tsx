'use client';

import React, { useState } from 'react';
import CaptureProof from '@/components/CaptureProof';
import VerificationPanel from '@/components/VerificationPanel';
import MarketplaceGallery from '@/components/MarketplaceGallery';
import { motion, AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import UserAuthButton from '@/components/UserAuthButton';
import EarthBackground from '@/components/EarthBackground';

const MapDashboard = dynamic(() => import('@/components/MapDashboard'), { ssr: false });
const AnalyticsHub = dynamic(() => import('@/components/AnalyticsHub'), { ssr: false });
const Leaderboard = dynamic(() => import('@/components/Leaderboard'), { ssr: false });
const HeroGate = dynamic(() => import('@/components/HeroGate'), { ssr: false });

export default function Home() {
  const [selectedCoords, setSelectedCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [refreshToggle, setRefreshToggle] = useState(0);
  const [showDashboard, setShowDashboard] = useState(false);

  const handleProofCapture = (base64: string, lat: number, lng: number) => {
    setImageBase64(base64);
    setSelectedCoords({ lat, lng });
  };

  const handleVerificationSuccess = React.useCallback(() => {
    setRefreshToggle(prev => prev + 1);
    setImageBase64(null);
    setSelectedCoords({ lat: null, lng: null });
  }, []);

  return (
    <div className="w-full max-w-full min-h-screen bg-zinc-950 text-white overflow-x-hidden relative">
      <AnimatePresence mode="wait">
        {!showDashboard ? (
          <motion.div
            key="hero-gate"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-full"
          >
            <HeroGate onEnter={() => setShowDashboard(true)} />
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-7xl mx-auto pb-24 relative px-4 sm:px-6 lg:px-8"
          >
            {/* Background */}
            <EarthBackground />

            {/* Dashboard Sticky Header */}
            <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-zinc-950/80 border-b border-white/10 transition-all mb-8">
              <div className="flex h-16 items-center justify-between gap-4 flex-wrap sm:flex-nowrap">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 font-bold text-zinc-950 text-xs shadow-[0_0_15px_rgba(16,185,129,0.4)]">
                    Æ
                  </div>
                  <span className="text-lg font-black tracking-tight text-white">Aether Carbon</span>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                  <button
                    onClick={() => setShowDashboard(false)}
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white transition-all cursor-pointer flex items-center gap-1"
                  >
                    ← Home
                  </button>
                  <Link
                    href="/seller"
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white transition-all"
                  >
                    Seller
                  </Link>
                  <Link
                    href="/buyer"
                    className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white transition-all"
                  >
                    My Offsets
                  </Link>
                  <UserAuthButton />
                  <ConnectButton label="Connect Wallet" chainStatus="icon" showBalance={false} />
                </div>
              </div>
            </header>

            {/* Dashboard Subheader */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center py-4 border-b border-white/10 mb-8 gap-4">
              <div>
                <span className="text-[11px] font-bold text-emerald-400 font-mono tracking-wider uppercase">
                  Live Sepolia Ethereum Protocol
                </span>
                <h1 className="text-3xl font-black tracking-tight text-white mt-0.5">
                  Æther Carbon Dashboard
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-mono text-zinc-400">Consensus Active</span>
              </div>
            </div>

            {/* Primary Workflow: Capture & Verification */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="lg:col-span-7 flex flex-col"
              >
                <div className="mb-3">
                  <h2 className="text-lg font-black text-white">Upload Tree Proof</h2>
                  <p className="text-zinc-400 text-xs">
                    Submit a geotagged photo of the planted tree. Geospatial coordinates are extracted automatically.
                  </p>
                </div>
                <div className="flex-1">
                  <CaptureProof onCapture={handleProofCapture} />
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="lg:col-span-5 flex flex-col"
              >
                <div className="mb-3">
                  <h2 className="text-lg font-black text-white">AI Verification & Minting</h2>
                  <p className="text-zinc-400 text-xs">
                    Biometric taxonomy classification and cryptographic token minting.
                  </p>
                </div>
                <div className="flex-1">
                  <VerificationPanel
                    lat={selectedCoords.lat}
                    lng={selectedCoords.lng}
                    imageBase64={imageBase64}
                    onSuccess={handleVerificationSuccess}
                  />
                </div>
              </motion.div>
            </div>

            {/* Live GIS Telemetry Map */}
            <div className="mt-14">
              <MapDashboard />
            </div>

            {/* Sequestration Analytics */}
            <div className="mt-14">
              <AnalyticsHub />
            </div>

            {/* Protocol Leaderboard */}
            <div className="mt-14">
              <Leaderboard />
            </div>

            {/* P2P Carbon Marketplace */}
            <div className="mt-14">
              <MarketplaceGallery refreshToggle={refreshToggle} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
