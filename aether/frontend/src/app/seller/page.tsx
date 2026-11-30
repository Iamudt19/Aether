'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { motion, AnimatePresence } from 'framer-motion';
import {
  TreePine, Leaf, BarChart3, Package, ArrowLeft,
  ExternalLink, ShieldCheck, Loader2, RefreshCw,
  Coins, Globe2, Sparkles, Copy, Check, AlertCircle, CheckCircle2, X
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import EarthBackground from '@/components/EarthBackground';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || '';

interface Listing {
  id: string;
  species: string;
  credits: number;
  price_inr: number;
  tx_hash: string;
  token_id: number | null;
  status: 'active' | 'sold';
  created_at: string;
  lat?: number;
  lng?: number;
}

function isVerifiedWalletTransaction(txHash?: string | null) {
  return typeof txHash === 'string' && /^0x[a-fA-F0-9]{64}$/.test(txHash);
}

interface StatCardProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  sub?: string;
  delay?: number;
}

function StatCard({ icon: Icon, label, value, sub, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="glass-panel p-5 rounded-2xl flex flex-col gap-2 relative overflow-hidden group hover:border-emerald-500/40 transition-all border border-white/10 bg-zinc-950/60"
    >
      <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-all" />
      <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 w-fit text-emerald-400">
        <Icon className="w-4 h-4" />
      </div>
      <div>
        <p className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">{label}</p>
        <p className="text-2xl font-black text-white font-mono mt-0.5">{value}</p>
        {sub && <p className="text-[11px] text-zinc-400 mt-0.5">{sub}</p>}
      </div>
    </motion.div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={copy}
      title="Copy Address"
      className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white transition-colors cursor-pointer"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

export default function SellerDashboard() {
  const { address, isConnected } = useAccount();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [growingTokenId, setGrowingTokenId] = useState<number | null>(null);
  const [loadingGrowth, setLoadingGrowth] = useState(false);
  const [cancellingTokenId, setCancellingTokenId] = useState<number | null>(null);
  const [confirmCancelTokenId, setConfirmCancelTokenId] = useState<number | null>(null);
  const [statusModal, setStatusModal] = useState<{
    open: boolean;
    type: 'success' | 'error';
    title: string;
    message: string;
  } | null>(null);

  const fetchListings = useCallback(async () => {
    if (!address) return;
    setRefreshing(true);
    try {
      const { data, error } = await supabase
        .from('carbon_listings')
        .select('*')
        .eq('seller_address', address.toLowerCase())
        .eq('status', 'active')
        .not('token_id', 'is', null)
        .order('created_at', { ascending: false });

      if (!error && data) {
        setListings(data.filter((listing) => listing.token_id !== null && isVerifiedWalletTransaction(listing.tx_hash)));
      } else {
        setListings([]);
      }
    } catch {
      setListings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [address]);

  const executeCancelListing = async (tokenId: number) => {
    if (!address) return;
    setConfirmCancelTokenId(null);
    setCancellingTokenId(tokenId);

    try {
      const res = await fetch(`${BACKEND_URL}/api/listings`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tokenId,
          userAddress: address,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Deactivation request failed');
      }

      setStatusModal({
        open: true,
        type: 'success',
        title: 'Listing Cancelled',
        message: `Token #${tokenId} has been removed from marketplace sales. The NFT remains in your wallet.`,
      });
      fetchListings();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("Cancel listing failed:", err);
      setStatusModal({
        open: true,
        type: 'error',
        title: 'Cancellation Failed',
        message: message || 'Unable to cancel listing.',
      });
    } finally {
      setCancellingTokenId(null);
    }
  };

  const handleRecordGrowth = async (tokenId: number) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e: Event) => {
      const target = e.target as HTMLInputElement | null;
      const file = target?.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result as string;
        setGrowingTokenId(tokenId);
        setLoadingGrowth(true);

        try {
          const res = await fetch(`${BACKEND_URL}/api/listings/grow`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tokenId,
              imageBase64: base64,
              userAddress: address,
            }),
          });

          const json = await res.json();
          if (!res.ok || json.error) {
            throw new Error(json.error || 'Growth update failed');
          }

          setStatusModal({
            open: true,
            type: 'success',
            title: 'Tree Evolved Successfully',
            message: `Added ${json.additionalCredits} kg of verified carbon credits. New total: ${json.newTotalCredits} kg CO₂.`,
          });
          fetchListings();
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          console.error("Growth evolution failed:", err);
          setStatusModal({
            open: true,
            type: 'error',
            title: 'Growth Verification Failed',
            message: message || 'Unable to verify tree growth.',
          });
        } finally {
          setGrowingTokenId(null);
          setLoadingGrowth(false);
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  useEffect(() => {
    if (address) fetchListings();
    else setLoading(false);
  }, [address, fetchListings]);

  const totalCredits = listings.reduce((sum, l) => sum + (l.credits || 0), 0);
  const activeListings = listings.filter(l => l.status === 'active');
  const soldListings = listings.filter(l => l.status === 'sold');
  const totalEarnings = soldListings.reduce((sum, l) => sum + (l.price_inr || 0), 0);

  if (!isConnected) {
    return (
      <div className="min-h-screen relative flex flex-col items-center justify-center px-4 bg-zinc-950 overflow-x-hidden text-white">
        <EarthBackground />
        <div className="glass-panel p-8 rounded-3xl bg-zinc-950/80 border border-white/15 max-w-md w-full text-center relative z-10 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4">
            <TreePine className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-black text-white mb-2">Seller Credit Portfolio</h1>
          <p className="text-zinc-400 text-xs mb-6">
            Connect your Web3 wallet to manage your verified carbon credit NFT listings and trigger tree growth evolutions.
          </p>
          <div className="flex justify-center">
            <ConnectButton label="Connect Wallet to Access" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative bg-zinc-950 text-white overflow-x-hidden flex flex-col">
      <EarthBackground />

      {/* Header */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-xl bg-zinc-950/80 border-b border-white/10 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 font-bold text-zinc-950 text-xs">
                Æ
              </div>
              <span className="text-base font-black text-white">Aether Carbon</span>
            </Link>
            <span className="text-zinc-600">/</span>
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Seller Portfolio</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchListings}
              disabled={refreshing}
              title="Refresh Listings"
              className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-300 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
            <Link
              href="/"
              className="px-3.5 py-1.5 bg-white/5 border border-white/10 hover:bg-white/10 text-xs font-semibold rounded-xl text-zinc-200 transition-all flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
            </Link>
            <ConnectButton showBalance={false} chainStatus="icon" />
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10 flex-1 flex flex-col gap-8">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <TreePine className="w-4 h-4 text-emerald-400" />
              <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest">
                Carbon Credit Minter & Seller
              </span>
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white">Your Credit Portfolio</h1>
            {address && (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400 font-mono">
                <span>{address.slice(0, 10)}...{address.slice(-6)}</span>
                <CopyButton text={address} />
              </div>
            )}
          </div>
          <Link
            href="/"
            className="self-start md:self-auto py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold rounded-xl uppercase tracking-wider flex items-center gap-2 transition-all shadow-md"
          >
            <Sparkles className="w-4 h-4" /> Mint New Tree Credit
          </Link>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            icon={Leaf}
            label="Total Credits Minted"
            value={`${totalCredits.toLocaleString()} kg`}
            sub="CO₂ sequestered"
            delay={0}
          />
          <StatCard
            icon={Package}
            label="Active Listings"
            value={activeListings.length}
            sub="Available in market"
            delay={0.05}
          />
          <StatCard
            icon={ShieldCheck}
            label="Sold Credits"
            value={soldListings.length}
            sub="Completed purchases"
            delay={0.1}
          />
          <StatCard
            icon={Coins}
            label="Total Earnings"
            value={`₹${totalEarnings.toLocaleString()}`}
            sub="INR value generated"
            delay={0.15}
          />
        </div>

        {/* Listings Table */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel rounded-2xl overflow-hidden border border-white/10 bg-zinc-950/60"
        >
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-white/[0.02]">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white">Your Verified On-Chain Listings</h2>
            </div>
            <span className="text-xs text-zinc-400 font-mono">{listings.length} listings</span>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
            </div>
          ) : listings.length === 0 ? (
            <div className="text-center py-20 px-8">
              <TreePine className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
              <p className="text-white font-bold text-sm">No carbon credits minted yet</p>
              <p className="text-zinc-400 text-xs mt-1 mb-6 max-w-sm mx-auto">
                Visit the main dashboard, submit a geotagged tree photo, and verify with AI to mint your first NFT.
              </p>
              <Link
                href="/"
                className="py-2.5 px-5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs rounded-xl uppercase tracking-wider transition-all inline-flex items-center gap-2"
              >
                Mint Your First Credit →
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {listings.map((listing) => (
                <div
                  key={listing.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4 hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                      <TreePine className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white truncate max-w-[240px]">
                        {listing.species || 'Verified Tree NFT'}
                      </p>
                      <div className="flex items-center gap-3 mt-1 text-[11px] text-zinc-400 font-mono">
                        <span>Token #{listing.token_id}</span>
                        {listing.lat && (
                          <>
                            <span>·</span>
                            <span className="flex items-center gap-1">
                              <Globe2 className="w-3 h-3 text-emerald-400" />
                              {Number(listing.lat).toFixed(2)}°N, {Number(listing.lng).toFixed(2)}°E
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 sm:gap-6 flex-wrap">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] text-zinc-400 uppercase tracking-wider font-bold">Credits</p>
                      <p className="text-sm font-black font-mono text-emerald-400">{listing.credits} kg CO₂</p>
                    </div>

                    <div className="text-left sm:text-right">
                      <p className="text-[10px] text-zinc-400 uppercase tracking-wider font-bold">Price</p>
                      <p className="text-sm font-black font-mono text-white">₹{listing.price_inr?.toLocaleString() || 0}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                        listing.status === 'active'
                          ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}>
                        {listing.status}
                      </span>

                      {listing.status === 'active' && (
                        <div className="flex items-center gap-1.5">
                          <button
                            disabled={growingTokenId === listing.token_id || loadingGrowth}
                            onClick={() => handleRecordGrowth(listing.token_id!)}
                            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/15 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 flex items-center gap-1 transition-all"
                          >
                            {growingTokenId === listing.token_id ? (
                              <><Loader2 className="w-3 h-3 animate-spin text-emerald-400" /> Evolving...</>
                            ) : (
                              "Record Growth"
                            )}
                          </button>

                          <button
                            disabled={cancellingTokenId === listing.token_id || loadingGrowth}
                            onClick={() => setConfirmCancelTokenId(listing.token_id!)}
                            className="px-2.5 py-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 transition-all"
                          >
                            {cancellingTokenId === listing.token_id ? (
                              <Loader2 className="w-3 h-3 animate-spin text-red-400" />
                            ) : (
                              "Cancel"
                            )}
                          </button>
                        </div>
                      )}

                      <a
                        href={`https://sepolia.etherscan.io/tx/${listing.tx_hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="View on Sepolia Etherscan"
                        className="p-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-zinc-400 hover:text-white transition-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </main>

      {/* Cancel Listing Confirmation Modal */}
      <AnimatePresence>
        {confirmCancelTokenId !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Cancel Token #{confirmCancelTokenId} Listing?</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">Marketplace deactivation</p>
                  </div>
                </div>
                <button
                  onClick={() => setConfirmCancelTokenId(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed mb-6">
                The NFT remains in your connected wallet, but it will be removed from active marketplace listings.
              </p>
              <div className="flex gap-2.5 justify-end">
                <button
                  onClick={() => setConfirmCancelTokenId(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                >
                  Keep Active
                </button>
                <button
                  onClick={() => executeCancelListing(confirmCancelTokenId)}
                  className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-400 text-zinc-950 text-xs font-bold cursor-pointer"
                >
                  Confirm Cancel
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Action Status Modal */}
      <AnimatePresence>
        {statusModal?.open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-md rounded-2xl bg-zinc-950 border border-zinc-800 p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                      statusModal.type === 'success'
                        ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                        : 'bg-red-500/15 border border-red-500/30 text-red-400'
                    }`}
                  >
                    {statusModal.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <AlertCircle className="w-4 h-4" />
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white">{statusModal.title}</h3>
                </div>
                <button
                  onClick={() => setStatusModal(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed mb-5">{statusModal.message}</p>
              <button
                onClick={() => setStatusModal(null)}
                className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-bold text-white cursor-pointer"
              >
                Dismiss
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
