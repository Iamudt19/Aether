'use client';

import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { 
  ArrowRight, 
  Globe, 
  Coins, 
  Activity, 
  Sparkles, 
  ShieldCheck,
  LogIn
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import Link from 'next/link';
import DepthGlobe from './DepthGlobe';
import UserAuthButton from './UserAuthButton';

interface HeroGateProps {
  onEnter: () => void;
}

export default function HeroGate({ onEnter }: HeroGateProps) {
  const { isConnected } = useAccount();
  const { user, signInAsDemoUser } = useAuth();

  return (
    <div className="w-full min-h-screen relative overflow-hidden flex flex-col justify-between bg-zinc-950 text-white">
      {/* ─── Ambient Glow Gradients ─── */}
      <div className="absolute top-[-10%] left-[-5%] w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-[140px] -z-20 pointer-events-none" />
      <div className="absolute bottom-[10%] right-[-10%] w-[550px] h-[550px] bg-emerald-500/5 rounded-full blur-[150px] -z-20 pointer-events-none" />

      {/* Grid mesh */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:4rem_4rem] -z-10 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)]" />

      {/* ─── 1. Navigation Header ─── */}
      <header className="w-full border-b border-white/10 bg-zinc-950/80 backdrop-blur-xl relative z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500 font-bold text-zinc-950 shadow-[0_0_20px_rgba(16,185,129,0.3)] text-base">
              Æ
            </div>
            <div>
              <span className="text-lg font-black tracking-tight text-white block">Aether Carbon</span>
              <span className="text-[10px] text-zinc-400 font-mono tracking-widest uppercase hidden sm:block">AI Carbon Protocol</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <UserAuthButton />
            <ConnectButton label="Connect Wallet" chainStatus="icon" showBalance={false} />
            <button
              onClick={onEnter}
              className="py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer shadow-md flex items-center gap-1.5"
            >
              Enter App <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ─── 2. Split-Screen Hero ─── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-12 items-center gap-12 relative z-10">
        {/* Left Side: Copywriting & Clear CTAs */}
        <div className="lg:col-span-7 flex flex-col items-start text-left">
          {/* Tagline */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-zinc-300 text-xs font-bold tracking-wider uppercase mb-6 backdrop-blur-xl"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            Autonomous Ecological Consensus Network
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-white leading-[1.08]"
          >
            Capture Impact.<br />
            <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-200 bg-clip-text text-transparent">
              Mint dynamic ecology.
            </span>
          </motion.h1>

          {/* Subpitch */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.15, duration: 0.5 }}
            className="mt-6 text-sm sm:text-base md:text-lg text-zinc-300 leading-relaxed max-w-xl"
          >
            Aether verifies real-world reforestation using computer vision plant taxonomy and GIS telemetry, issuing cryptographically signed carbon credit NFTs directly on Ethereum Sepolia.
          </motion.p>

          {/* Action CTAs */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="flex flex-col sm:flex-row gap-3.5 w-full sm:w-auto mt-8"
          >
            <button
              onClick={onEnter}
              className="py-4 px-8 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg hover:shadow-emerald-500/25"
            >
              <Sparkles className="w-4 h-4" />
              Launch Carbon Dashboard
            </button>

            {!user ? (
              <button
                onClick={() => {
                  signInAsDemoUser();
                  onEnter();
                }}
                className="py-4 px-6 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Demo Account Access
              </button>
            ) : (
              <Link
                href="/buyer"
                className="py-4 px-6 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all"
              >
                My Offsets <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </motion.div>
        </div>

        {/* Right Side: DepthGlobe */}
        <div className="lg:col-span-5 w-full flex items-center justify-center">
          <DepthGlobe />
        </div>
      </main>

      {/* ─── 3. Minimalist Features Showcase ─── */}
      <section className="w-full bg-zinc-950/60 border-t border-white/10 py-10 relative z-10 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel p-5 rounded-2xl flex flex-col gap-2.5 border border-white/10 bg-zinc-950/40">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 w-fit">
                <Globe className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-white">GIS Telemetry</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Verifiable coordinates dynamically mapped with real-time geospatial Leaflet server layers.
              </p>
            </div>

            <div className="glass-panel p-5 rounded-2xl flex flex-col gap-2.5 border border-white/10 bg-zinc-950/40">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 w-fit">
                <Coins className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-white">On-Chain Growth NFTs</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Dynamic ERC-721 tokens that scale their verified carbon offset metadata directly on Ethereum.
              </p>
            </div>

            <div className="glass-panel p-5 rounded-2xl flex flex-col gap-2.5 border border-white/10 bg-zinc-950/40">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 w-fit">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-white">Telemetry Analytics</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Carbon sequestration charts and species composition indexes calculated directly from on-chain data.
              </p>
            </div>

            <div className="glass-panel p-5 rounded-2xl flex flex-col gap-2.5 border border-white/10 bg-zinc-950/40">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 w-fit">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-white">P2P Carbon Trading</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Direct peer-to-peer carbon credit trading on Sepolia with permanent retirement certificates.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
