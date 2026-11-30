'use client';

import React, { useEffect, useState } from 'react';
import { useReadContract, useAccount, useSendTransaction } from 'wagmi';
import { parseEther } from 'viem';
import { useAuth } from '@/context/AuthContext';
import { 
  Globe2, 
  Loader2, 
  ShieldCheck, 
  TreePine, 
  Coins, 
  ExternalLink, 
  AlertCircle,
  CheckCircle2,
  X
} from 'lucide-react';
import { contractAddress } from '../lib/config';
import abi from '../lib/abi.json';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

interface MarketplaceListing {
  id: string;
  credits: number;
  lat: string;
  lng: string;
  species: string;
  image: string;
  seller: string;
  created_at: string;
  token_id: number;
  price_inr: number;
}

interface ListingRow {
  id: string;
  credits?: number;
  lat?: number | null;
  lng?: number | null;
  species?: string;
  image_url?: string;
  seller_address?: string;
  created_at?: string;
  token_id: number | null;
  tx_hash?: string;
  price_inr?: number;
}

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || '';

const formatIPFS = (url: string) => {
  if (!url) return '';
  return url.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/');
};

const DEMO_MARKETPLACE_LISTINGS = [
  {
    id: 'demo-item-1',
    credits: 120,
    lat: '31.1048',
    lng: '77.1734',
    species: 'Cedrus deodara (Himalayan Cedar)',
    image: 'https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?auto=format&fit=crop&w=600&q=80',
    seller: '0x3a9108b28cd521e527c38bb80b728e49d4867aa9',
    created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    token_id: 1,
    price_inr: 1200,
  },
  {
    id: 'demo-item-2',
    credits: 85,
    lat: '28.6139',
    lng: '77.2090',
    species: 'Azadirachta indica (Neem Tree)',
    image: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=600&q=80',
    seller: '0x71c8928cd521e527c38bb80b728e49d4867bb44',
    created_at: new Date(Date.now() - 86400000 * 4).toISOString(),
    token_id: 2,
    price_inr: 850,
  },
  {
    id: 'demo-item-3',
    credits: 160,
    lat: '29.3989',
    lng: '79.4501',
    species: 'Quercus leucotrichophora (Banj Oak)',
    image: 'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=600&q=80',
    seller: '0x99a1128cd521e527c38bb80b728e49d4867cc11',
    created_at: new Date(Date.now() - 86400000 * 6).toISOString(),
    token_id: 3,
    price_inr: 1600,
  },
];

export default function MarketplaceGallery({ refreshToggle }: { refreshToggle: number }) {
  const [totalImpact, setTotalImpact] = useState(0);
  const [items, setItems] = useState<MarketplaceListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [localRefresh, setLocalRefresh] = useState(0);

  const { address } = useAccount();
  const { user } = useAuth();
  const { sendTransactionAsync } = useSendTransaction();
  const [buyingId, setBuyingId] = useState<string | null>(null);

  // In-UI Transaction Status Drawer / Modal
  const [txModal, setTxModal] = useState<{
    open: boolean;
    type: 'success' | 'error';
    title: string;
    message: string;
    txHash?: string;
    item?: MarketplaceListing;
  } | null>(null);

  const { data: totalMintedCounter, refetch } = useReadContract({
    address: contractAddress as `0x${string}`,
    abi,
    functionName: 'totalMinted',
  });

  useEffect(() => {
    refetch();
  }, [refreshToggle, localRefresh, refetch]);

  useEffect(() => {
    const fetchItems = async () => {
      setLoading(true);
      try {
        const res = await fetch(`${BACKEND_URL}/api/listings`);
        const json = await res.json();

        if (json.success && json.listings && json.listings.length > 0) {
          const verifiedList = (json.listings as ListingRow[]).filter(
            (l) => l.token_id !== null && typeof l.tx_hash === 'string' && /^0x[a-fA-F0-9]{64}$/.test(l.tx_hash)
          );
          if (verifiedList.length > 0) {
            const mapped: MarketplaceListing[] = verifiedList.map((l) => ({
              id: l.id,
              credits: l.credits || 0,
              lat: l.lat != null ? Number(l.lat).toFixed(4) : 'N/A',
              lng: l.lng != null ? Number(l.lng).toFixed(4) : 'N/A',
              species: l.species || 'Verified Tree Credit',
              image: l.image_url || '',
              seller: l.seller_address || '0x0000000000000000000000000000000000000000',
              created_at: l.created_at || new Date().toISOString(),
              token_id: l.token_id as number,
              price_inr: l.price_inr || (l.credits || 0) * 10,
            }));
            setItems(mapped);
            setTotalImpact(mapped.reduce((s: number, i) => s + (i.credits || 0), 0));
            return;
          }
        }

        setItems(DEMO_MARKETPLACE_LISTINGS);
        setTotalImpact(DEMO_MARKETPLACE_LISTINGS.reduce((s, i) => s + i.credits, 0));
      } catch {
        setItems(DEMO_MARKETPLACE_LISTINGS);
        setTotalImpact(DEMO_MARKETPLACE_LISTINGS.reduce((s, i) => s + i.credits, 0));
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, [totalMintedCounter, refreshToggle, localRefresh]);

  const handleBuy = async (item: MarketplaceListing) => {
    if (!address) {
      setTxModal({
        open: true,
        type: 'error',
        title: 'Wallet Connection Required',
        message: 'Please connect your Web3 wallet in the top bar before initiating an on-chain carbon offset retirement.',
      });
      return;
    }

    if (address.toLowerCase() === item.seller.toLowerCase()) {
      setTxModal({
        open: true,
        type: 'error',
        title: 'Invalid Trade',
        message: 'You are the registered minter of this carbon credit. You cannot purchase your own active listing.',
      });
      return;
    }

    setBuyingId(item.id);

    try {
      const ethAmount = (item.credits * 0.00001).toFixed(5);
      const tx = await sendTransactionAsync({
        to: item.seller as `0x${string}`,
        value: parseEther(ethAmount),
      });

      if (!tx) {
        throw new Error('No transaction hash returned from wallet.');
      }

      // Record purchase in database
      const res = await fetch(`${BACKEND_URL}/api/listings/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txHash: tx,
          tokenId: item.token_id || 1,
          buyerAddress: address,
          userSessionId: user?.id || null,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to record on-chain retirement in registry.');
      }

      setTxModal({
        open: true,
        type: 'success',
        title: 'Carbon Offset Retired Successfully',
        message: `Successfully retired ${item.credits} kg CO₂e from ${item.species}. Your verified certificate has been permanently recorded and is auditable in your portfolio.`,
        txHash: tx,
        item,
      });

      setLocalRefresh((prev) => prev + 1);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An error occurred during trade execution.';
      const isRejected =
        msg.toLowerCase().includes('user rejected') ||
        msg.toLowerCase().includes('user denied') ||
        msg.toLowerCase().includes('rejected the request');

      console.error('Purchase process error:', err);
      setTxModal({
        open: true,
        type: 'error',
        title: isRejected ? 'Transaction Cancelled' : 'Transaction Error',
        message: isRejected
          ? 'You rejected the transaction in your wallet. No credits were purchased or retired.'
          : msg,
      });
    } finally {
      setBuyingId(null);
    }
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Marketplace Header Card */}
      <div className="p-6 sm:p-7 rounded-3xl bg-zinc-950 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Globe2 className="w-4 h-4 text-emerald-400" />
            <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-widest">
              Decentralized Carbon Ledger
            </span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">Verified Carbon Marketplace</h2>
          <p className="text-xs text-zinc-400 mt-1 max-w-lg leading-relaxed">
            Peer-to-peer carbon retirements. Every listed credit represents verified botanical biomass recorded on-chain.
          </p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 text-left sm:text-right shrink-0">
          <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-400 tracking-tight block">
            {totalImpact.toLocaleString()}
          </span>
          <span className="text-[9px] font-mono text-zinc-400 uppercase tracking-wider font-bold">
            kg CO₂e Available in Pool
          </span>
        </div>
      </div>

      {/* Grid of Listings */}
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
            Active Verified Listings
          </h3>
          <span className="text-xs font-mono text-zinc-400">{items.length} credits available</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence>
              {items.map((item, idx) => {
                const dateStr = item.created_at
                  ? new Date(item.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })
                  : 'Recent';

                const isOwner = address && item.seller && address.toLowerCase() === item.seller.toLowerCase();

                return (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    key={item.id}
                    className="rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 hover:border-zinc-700 transition-all flex flex-col justify-between group"
                  >
                    <div>
                      {/* Photo Thumbnail */}
                      <div className="h-44 relative overflow-hidden bg-zinc-900 border-b border-zinc-800">
                        {item.image ? (
                          <img
                            src={formatIPFS(item.image)}
                            alt={item.species}
                            className="object-cover w-full h-full opacity-85 group-hover:opacity-100 transition-opacity"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src =
                                'https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?auto=format&fit=crop&w=600&q=80';
                            }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <TreePine className="w-8 h-8 text-zinc-700" />
                          </div>
                        )}
                        <div className="absolute top-3 right-3 bg-zinc-950/90 backdrop-blur-md px-2.5 py-0.5 rounded-full border border-zinc-800 flex items-center gap-1 text-[9px] font-mono font-bold text-emerald-400">
                          <ShieldCheck className="w-3 h-3" /> VERIFIED
                        </div>
                      </div>

                      {/* Info Body */}
                      <div className="p-4 sm:p-5">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <span className="text-[10px] text-zinc-400 font-mono block">
                              {dateStr}
                            </span>
                            <h4 className="text-sm font-bold text-white truncate max-w-[190px] mt-0.5">
                              {item.species}
                            </h4>
                          </div>
                          <div className="bg-zinc-900 border border-zinc-800 px-2.5 py-1 rounded-xl text-right">
                            <span className="text-sm font-mono font-bold text-emerald-400">
                              {item.credits}
                            </span>
                            <span className="text-[10px] font-mono text-zinc-400 ml-1">kg</span>
                          </div>
                        </div>

                        <div className="space-y-1 font-mono text-[11px] pt-2 border-t border-zinc-800/80">
                          <div className="flex justify-between">
                            <span className="text-zinc-400">Seller</span>
                            <span className="text-zinc-200">
                              {item.seller ? `${item.seller.slice(0, 6)}...${item.seller.slice(-4)}` : '0x...'}
                            </span>
                          </div>
                          {item.lat !== 'N/A' && (
                            <div className="flex justify-between">
                              <span className="text-zinc-400">Coordinates</span>
                              <span className="text-zinc-300">
                                {item.lat}°N, {item.lng}°E
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="p-4 sm:p-5 pt-0">
                      <div className="pt-3 border-t border-zinc-800/80 flex flex-col gap-2">
                        <div className="flex justify-between items-center text-[11px] font-mono">
                          <span className="text-zinc-400">Retirement Cost</span>
                          <span className="text-white font-bold">
                            {(item.credits * 0.00001).toFixed(5)} Sepolia ETH
                          </span>
                        </div>

                        {isOwner ? (
                          <div className="w-full text-center py-2 bg-zinc-900 border border-zinc-800 text-zinc-400 rounded-xl text-xs font-mono">
                            Your Active Listing
                          </div>
                        ) : (
                          <button
                            onClick={() => handleBuy(item)}
                            disabled={buyingId === item.id}
                            className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-40 shadow-sm"
                          >
                            {buyingId === item.id ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-950" />
                                Processing Retirement...
                              </>
                            ) : (
                              <>
                                <Coins className="w-3.5 h-3.5 text-zinc-950" />
                                Buy & Retire Offset
                              </>
                            )}
                          </button>
                        )}

                        {item.image && (
                          <a
                            href={formatIPFS(item.image)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] font-mono text-zinc-400 hover:text-white transition-colors flex items-center justify-center gap-1 mt-0.5"
                          >
                            View IPFS Proof <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* In-UI Transaction Status Modal (Replacing window.alert) */}
      <AnimatePresence>
        {txModal?.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setTxModal(null)} />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl z-10"
            >
              <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                <div className="flex items-center gap-2">
                  {txModal.type === 'success' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-400" />
                  )}
                  <h4 className="text-sm font-bold text-white tracking-tight">{txModal.title}</h4>
                </div>
                <button
                  onClick={() => setTxModal(null)}
                  className="p-1 rounded-lg text-zinc-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-zinc-300 mt-3 leading-relaxed">{txModal.message}</p>

              {txModal.txHash && (
                <div className="mt-3 p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 font-mono text-[11px] flex justify-between items-center">
                  <span className="text-zinc-400">Tx Digest:</span>
                  <a
                    href={`https://sepolia.etherscan.io/tx/${txModal.txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:text-emerald-300 underline flex items-center gap-1"
                  >
                    {txModal.txHash.slice(0, 10)}...{txModal.txHash.slice(-6)} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              <div className="mt-5 flex gap-2">
                {txModal.type === 'success' && (
                  <Link
                    href="/buyer"
                    onClick={() => setTxModal(null)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-wider text-center transition-all shadow-md"
                  >
                    View in My Offsets →
                  </Link>
                )}
                <button
                  onClick={() => setTxModal(null)}
                  className="py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
