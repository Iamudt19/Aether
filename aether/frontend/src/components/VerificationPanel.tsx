'use client';

import React, { useState } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { 
  Loader2, 
  ShieldCheck, 
  TreePine, 
  ExternalLink, 
  XCircle, 
  AlertTriangle, 
  Sparkles, 
  Cpu, 
  CheckCircle2 
} from 'lucide-react';
import { contractAddress } from '../lib/config';
import abi from '../lib/abi.json';
import { motion, AnimatePresence } from 'framer-motion';

interface VerificationResult {
  success?: boolean;
  rejected?: boolean;
  errorType?: string;
  species: string;
  scientificName?: string;
  commonName?: string;
  family?: string;
  genus?: string;
  probability: number;
  verification_score?: number;
  allocationBand?: string;
  credits: number;
  imageIPFSHash: string;
  tokenURI: string;
  signature: string;
  signerAddress?: string;
  message?: string;
}

interface VerificationPanelProps {
  lat: number | null;
  lng: number | null;
  imageBase64: string | null;
  onSuccess: () => void;
}

export default function VerificationPanel({ lat, lng, imageBase64, onSuccess }: VerificationPanelProps) {
  const { address } = useAccount();

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { writeContract, data: hash, isPending: isMinting } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: isMintSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const handleVerify = React.useCallback(async () => {
    if (lat === null || lng === null || !address || !imageBase64) return;
    setLoading(true);
    setError(null);
    setResult(null);

    // Client-side blank/dark image check to reject blacked-out frames immediately
    const isBlankOrDark = await (async () => {
      try {
        return await new Promise<boolean>((resolve) => {
          const img = new Image();
          img.src = imageBase64;
          img.crossOrigin = 'Anonymous';
          img.onload = () => {
            const w = 40;
            const h = 40;
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(false);
            ctx.drawImage(img, 0, 0, w, h);
            const data = ctx.getImageData(0, 0, w, h).data;
            let darkCount = 0;
            const total = w * h;
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i], g = data[i + 1], b = data[i + 2];
              const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
              if (lum < 15) darkCount++;
            }
            resolve(darkCount / total >= 0.94);
          };
          img.onerror = () => resolve(false);
        });
      } catch {
        return false;
      }
    })();

    if (isBlankOrDark) {
      setError('Image appears blank or completely underexposed. Please capture a clear, well-lit photograph of your tree.');
      setLoading(false);
      return;
    }

    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendUrl}/api/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng, imageBase64, userAddress: address }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.message || 'Server error occurred during verification');
      }

      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification failed. Please retry.');
    } finally {
      setLoading(false);
    }
  }, [lat, lng, address, imageBase64]);

  const handleMint = () => {
    if (!result) return;

    writeContract({
      address: contractAddress as `0x${string}`,
      abi,
      functionName: 'mintWithSignature',
      args: [
        BigInt(result.credits),
        result.species,
        result.imageIPFSHash,
        result.tokenURI,
        result.signature as `0x${string}`,
      ],
    });
  };

  const calledOnSuccess = React.useRef(false);

  React.useEffect(() => {
    const confirmMint = async () => {
      if (isMintSuccess && hash && result && address) {
        try {
          const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || '';
          await fetch(`${backendUrl}/api/listings/confirm`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              txHash: hash,
              userAddress: address,
              signature: result.signature,
            }),
          });
        } catch (err) {
          console.error('[Confirmation Error]: Failed to confirm listing update:', err);
        }
      }
    };

    if (isMintSuccess) {
      if (!calledOnSuccess.current) {
        calledOnSuccess.current = true;
        confirmMint().then(() => {
          onSuccess();
        });
      }
    } else {
      calledOnSuccess.current = false;
    }
  }, [isMintSuccess, hash, result, address, onSuccess]);

  const lastAutoVerifiedRef = React.useRef<string | null>(null);

  // Trigger verify automatically when a new image + coords + wallet are ready
  React.useEffect(() => {
    if (
      imageBase64 &&
      lat !== null &&
      lng !== null &&
      address &&
      lastAutoVerifiedRef.current !== imageBase64
    ) {
      lastAutoVerifiedRef.current = imageBase64;
      handleVerify();
    } else if (!imageBase64) {
      lastAutoVerifiedRef.current = null;
    }
  }, [imageBase64, lat, lng, address, handleVerify]);

  // State A: Wallet Not Connected
  if (!address) {
    return (
      <div className="w-full h-full min-h-[380px] flex flex-col items-center justify-center text-center p-8 bg-zinc-950 border border-zinc-800 rounded-3xl">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 text-zinc-400 flex items-center justify-center mb-4">
          <Cpu className="w-6 h-6 text-emerald-400" />
        </div>
        <h3 className="text-base font-bold text-white tracking-tight">Connect Oracle Wallet</h3>
        <p className="text-xs text-zinc-400 max-w-xs mt-1 mb-6 leading-relaxed">
          Connect your Sepolia Ethereum wallet to authenticate AI biometric taxonomy and sign on-chain carbon mints.
        </p>
        <ConnectButton label="Connect Wallet" />
      </div>
    );
  }

  // State B: Waiting for Photo
  if (!imageBase64) {
    return (
      <div className="w-full h-full min-h-[380px] flex flex-col justify-between p-7 bg-zinc-950 border border-zinc-800 rounded-3xl">
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-white tracking-tight uppercase">AI Biometric Oracle</span>
          </div>
          <span className="text-[10px] font-mono text-zinc-400 bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
            Awaiting Ingestion
          </span>
        </div>

        <div className="flex flex-col items-center text-center py-8">
          <div className="w-14 h-14 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex items-center justify-center text-zinc-500 mb-4">
            <TreePine className="w-7 h-7 text-zinc-400" />
          </div>
          <h4 className="text-sm font-bold text-white tracking-tight">Ready for Tree Telemetry</h4>
          <p className="text-xs text-zinc-400 max-w-sm mt-1 leading-relaxed">
            Upload or capture a geotagged tree photo on the left. The verification pipeline will analyze species taxonomy, compute biomass volume, and prepare the ERC-721 credit for minting.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-4 border-t border-zinc-800/80 text-center">
          <div className="p-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800/60">
            <p className="text-[9px] font-mono text-zinc-400 uppercase font-bold">Taxonomy</p>
            <p className="text-[11px] font-mono text-zinc-200 mt-0.5">Plant.id v2</p>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800/60">
            <p className="text-[9px] font-mono text-zinc-400 uppercase font-bold">Min Conf.</p>
            <p className="text-[11px] font-mono text-emerald-400 mt-0.5">&gt;= 75% Score</p>
          </div>
          <div className="p-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800/60">
            <p className="text-[9px] font-mono text-zinc-400 uppercase font-bold">Consensus</p>
            <p className="text-[11px] font-mono text-zinc-200 mt-0.5">Sepolia L1</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col justify-between bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-7 relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">Botanical Verification</h3>
        </div>

        <span
          className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
            loading
              ? 'bg-amber-500/10 text-amber-400 border-amber-500/25'
              : result?.success
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
              : error || result?.rejected
              ? 'bg-red-500/10 text-red-400 border-red-500/25'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800'
          }`}
        >
          {loading ? 'Evaluating...' : result?.success ? 'Consensus Verified' : error || result?.rejected ? 'Rejected' : 'Ready'}
        </span>
      </div>

      <div className="flex-1 flex flex-col justify-center my-4">
        <AnimatePresence mode="wait">
          {/* ─── State 1: Analyzing / Telemetry Scanning ─── */}
          {loading && (
            <motion.div
              key="analyzing-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-4 py-4"
            >
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-emerald-400 animate-spin shrink-0" />
                <div>
                  <h4 className="text-sm font-bold text-white tracking-tight">Evaluating Optical Telemetry</h4>
                  <p className="text-xs text-zinc-400">Classifying biological species & enforcing 75% threshold...</p>
                </div>
              </div>

              {/* Step Telemetry Skeleton */}
              <div className="space-y-2 mt-2 font-mono text-[11px]">
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800">
                  <span className="text-zinc-400">1. Spatial Coordinates Validated</span>
                  <span className="text-emerald-400 font-bold">{lat?.toFixed(4)}°N, {lng?.toFixed(4)}°E</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800 animate-pulse">
                  <span className="text-zinc-300">2. Plant.id Taxonomy Inference</span>
                  <span className="text-amber-400">Running...</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900/30 border border-zinc-800/40 text-zinc-500">
                  <span>3. Biomass Carbon Allocation</span>
                  <span>Pending</span>
                </div>
              </div>
            </motion.div>
          )}

          {/* ─── State 2: Error Fallback ─── */}
          {error && (
            <motion.div
              key="error-state"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="p-5 rounded-2xl bg-red-500/[0.07] border border-red-500/20 text-center flex flex-col items-center gap-3"
            >
              <AlertTriangle className="w-8 h-8 text-red-400" />
              <p className="text-xs text-red-300 leading-relaxed">{error}</p>
              <button
                onClick={() => { setError(null); handleVerify(); }}
                className="py-2 px-4 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold uppercase tracking-wider cursor-pointer transition-all"
              >
                Retry Verification
              </button>
            </motion.div>
          )}

          {/* ─── State 3: Rejection with Explicit Diagnostic ─── */}
          {result && result.rejected && (
            <motion.div
              key="rejected-state"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="p-5 rounded-2xl bg-red-500/[0.08] border border-red-500/25 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2.5">
                <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-red-300 uppercase tracking-wider">
                    {result.errorType || 'Verification Rejected'}
                  </h4>
                  <span className="text-[10px] text-zinc-400 font-mono">Classification Score: {result.probability ? `${(result.probability * 100).toFixed(1)}%` : 'Below Threshold'}</span>
                </div>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed bg-zinc-950/60 p-3 rounded-xl border border-red-500/15">
                {result.message}
              </p>

              <div className="flex justify-between items-center text-[11px] font-mono text-zinc-400 px-1">
                <span>Detected Taxonomy:</span>
                <span className="text-white font-bold">{result.species}</span>
              </div>

              <button
                onClick={() => { setResult(null); setError(null); }}
                className="mt-1 w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer transition-all"
              >
                Ingest Different Photo
              </button>
            </motion.div>
          )}

          {/* ─── State 4: Verified with Integrated Split / Spec Preview ─── */}
          {result && result.success && (
            <motion.div
              key="verified-state"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-3.5"
            >
              {/* Top: Species Card & Confidence Score */}
              <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-emerald-400 font-bold tracking-widest flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Arboreal Taxonomy Confirmed
                    </span>
                    <h4 className="text-base font-bold text-white tracking-tight mt-0.5">
                      {result.species}
                    </h4>
                    {result.family && (
                      <span className="text-[11px] text-zinc-400 font-mono">
                        Family: {result.family} · Genus: {result.genus}
                      </span>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xl font-black font-mono text-emerald-400">
                      {result.credits}
                    </span>
                    <span className="text-[10px] text-zinc-400 ml-1 uppercase font-bold">kg CO₂e</span>
                  </div>
                </div>

                {/* Strict Confidence Score Meter (Enforces >= 75%) */}
                <div className="space-y-1 pt-2 border-t border-zinc-800/80">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-zinc-400">Biometric Confidence</span>
                    <span className="text-emerald-400 font-bold">
                      {(result.probability * 100).toFixed(1)}% (Threshold: &gt;= 75%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                      style={{ width: `${Math.min(100, result.probability * 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Middle: Telemetry Data Grid */}
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                <div className="p-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800">
                  <span className="text-zinc-400 block text-[9px] uppercase font-bold">GPS Geotag</span>
                  <span className="text-zinc-200 truncate block mt-0.5 font-bold">
                    {lat?.toFixed(4)}°N, {lng?.toFixed(4)}°E
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800">
                  <span className="text-zinc-400 block text-[9px] uppercase font-bold">Allocation Band</span>
                  <span className="text-emerald-400 truncate block mt-0.5 font-bold">
                    {result.allocationBand || 'Standard'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900/40 border border-zinc-800 col-span-2 flex items-center justify-between">
                  <span className="text-zinc-400 text-[10px]">IPFS Proof CID</span>
                  <span className="text-zinc-300 text-[10px] truncate max-w-[200px]">
                    {result.imageIPFSHash?.replace('ipfs://', '') || 'Pending'}
                  </span>
                </div>
              </div>

              {/* Mint Action */}
              {!isMintSuccess ? (
                <button
                  onClick={handleMint}
                  disabled={isMinting || isWaiting}
                  className="w-full py-3.5 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg disabled:opacity-50 mt-1"
                >
                  {isMinting || isWaiting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                      Minting Verified Carbon NFT to Sepolia...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Mint Verified Credit to Wallet
                    </>
                  )}
                </button>
              ) : (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-center flex flex-col items-center gap-1 text-xs">
                  <span className="text-emerald-400 font-bold">🎉 Minting Succeeded on Sepolia L1</span>
                  {hash && (
                    <a
                      href={`https://sepolia.etherscan.io/tx/${hash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-300 underline font-mono text-[11px] flex items-center gap-1 mt-0.5 hover:text-white"
                    >
                      View on Etherscan <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Footer Info */}
      <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-[10px] font-mono text-zinc-400">
        <span>CONSENSUS: ERC-721</span>
        <span>SEPOLIA CHAIN ID: 11155111</span>
      </div>
    </div>
  );
}
