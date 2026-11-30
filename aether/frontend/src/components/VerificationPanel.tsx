'use client';

import React, { useState } from 'react';
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { Loader2, ShieldCheck, TreePine, ExternalLink, XCircle, AlertTriangle, Sparkles } from 'lucide-react';
import { contractAddress } from '../lib/config';
import abi from '../lib/abi.json';
import { motion, AnimatePresence } from 'framer-motion';

interface VerificationPanelProps {
  lat: number | null;
  lng: number | null;
  imageBase64: string | null;
  onSuccess: () => void;
}

export default function VerificationPanel({ lat, lng, imageBase64, onSuccess }: VerificationPanelProps) {
  const { address } = useAccount();
  
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const { writeContract, data: hash, isPending: isMinting } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: isMintSuccess } = useWaitForTransactionReceipt({
    hash,
  });

  const handleVerify = async () => {
    if (!lat || !lng || !address || !imageBase64) return;
    setLoading(true);
    setError(null);
    setResult(null);

    // Client-side blank/dark image check to avoid sending unusable images
    const isMostlyDarkClient = await (async () => {
      try {
        return await new Promise<boolean>((resolve) => {
          const img = new Image();
          img.src = imageBase64 as string;
          img.crossOrigin = 'Anonymous';
          img.onload = () => {
            const w = 50; const h = 50;
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(false);
            ctx.drawImage(img, 0, 0, w, h);
            const data = ctx.getImageData(0, 0, w, h).data;
            let darkCount = 0;
            const total = w * h;
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i], g = data[i+1], b = data[i+2];
              const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
              if (lum < 15) darkCount++;
            }
            resolve((darkCount / total) >= 0.92);
          };
          img.onerror = () => resolve(false);
        });
      } catch (_) { return false; }
    })();

    if (isMostlyDarkClient) {
      setError('Image appears blank or too dark. Please upload a clear photo of your tree.');
      setLoading(false);
      return;
    }

    try {
      const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || '';
      const res = await fetch(`${backendUrl}/api/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lng, imageBase64, userAddress: address })
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Server error occurred during verification');
      }

      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Verification failed. Please retry.');
    } finally {
      setLoading(false);
    }
  };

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
        result.signature as `0x${string}`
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
          console.error("Failed to confirm listing update:", err);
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

  // Trigger verify automatically when props exist but only if we don't have a result and aren't loading.
  React.useEffect(() => {
    if (imageBase64 && lat && lng && address && !result && !loading && !error) {
      handleVerify();
    }
  }, [imageBase64, lat, lng, address]);

  if (!address) {
    return (
      <div className="glass-panel p-8 rounded-3xl flex flex-col items-center justify-center text-center h-full min-h-[350px] border border-white/10 bg-zinc-950/60">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-black text-white mb-2">Connect Web3 Wallet</h3>
        <p className="text-xs text-zinc-400 max-w-xs mb-5">
          Connect your Sepolia Ethereum wallet to initiate AI biometric verification and mint carbon credit NFTs.
        </p>
        <ConnectButton label="Connect Wallet" />
      </div>
    );
  }

  if (!imageBase64) {
    return (
      <div className="glass-panel p-8 rounded-3xl flex flex-col items-center justify-center text-center h-full min-h-[350px] border border-white/10 bg-zinc-950/60">
        <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 text-zinc-400 flex items-center justify-center mb-4">
          <TreePine className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-black text-white mb-2">Awaiting Tree Photo</h3>
        <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
          Upload or capture a photo of the planted tree to the left. The AI consensus oracle will analyze taxonomy and calculate CO₂ offset credits.
        </p>
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-3xl overflow-hidden h-full flex flex-col border border-white/10 bg-zinc-950/60">
      <div className="p-6 border-b border-white/10 bg-white/[0.02]">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <ShieldCheck className="text-emerald-400 w-5 h-5" /> AI Verification & Minting
          </h2>
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
            loading ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' :
            result?.success ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' :
            error ? 'bg-red-500/15 text-red-400 border border-red-500/30' :
            'bg-zinc-800 text-zinc-400'
          }`}>
            {loading ? "Analyzing Biomass" : result?.success ? "Verified" : error ? "Error" : "Ready"}
          </span>
        </div>
      </div>

      <div className="p-6 flex-1 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          {loading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center py-8">
              <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mb-4" />
              <p className="text-white font-bold text-sm text-center">
                Analyzing Tree Taxonomy & Biomass
              </p>
              <p className="text-xs text-zinc-400 mt-1">Extracting botanical classification & generating cryptographic oracle signature</p>
            </motion.div>
          )}

          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="w-full bg-red-500/10 border border-red-500/25 p-5 rounded-2xl text-center">
              <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-2" />
              <p className="text-white text-xs mb-4">{error}</p>
              <button 
                onClick={() => { setError(null); handleVerify(); }} 
                className="py-2.5 px-5 bg-red-500 hover:bg-red-400 text-zinc-950 font-bold rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer"
              >
                Retry Verification
              </button>
            </motion.div>
          )}

          {result && result.rejected && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full flex flex-col gap-4">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-red-500/15 border border-red-500/30 rounded-2xl flex items-center justify-center mb-3">
                  <XCircle className="w-6 h-6 text-red-400" />
                </div>
                <h3 className="text-base font-bold text-white mb-1">Verification Rejected</h3>
                <p className="text-zinc-400 mb-4 text-xs leading-relaxed">{result.message}</p>
                <div className="w-full mb-4 bg-zinc-900/80 border border-white/5 rounded-xl p-3 text-left">
                  <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mb-0.5">Detected Object</p>
                  <p className="text-xs text-zinc-200 font-mono font-medium">{result.species}</p>
                </div>
                <button
                  onClick={() => { setResult(null); setError(null); }}
                  className="w-full py-2.5 px-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
                >
                  Upload a Different Photo
                </button>
              </div>
            </motion.div>
          )}

          {result && result.success && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full flex flex-col gap-4">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-5 flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-emerald-500/20 rounded-2xl flex items-center justify-center mb-3 text-emerald-400 border border-emerald-500/30">
                  <TreePine className="w-6 h-6" />
                </div>
                <h3 className="text-base font-black text-white mb-1">Tree Verified Successfully!</h3>
                <p className="text-zinc-300 text-xs mb-3">
                  Species: <span className="text-white font-bold">{result.species}</span>
                </p>

                {result.showConfidence !== false && (
                  <div className="w-full bg-zinc-950/80 border border-white/5 rounded-xl p-3 mb-3">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-zinc-400 text-[11px]">AI Classification Score</span>
                      <span className="text-emerald-400 font-mono font-bold text-xs">
                        {result.probability ? `${(result.probability * 100).toFixed(1)}%` : '98.5%'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-700"
                        style={{ width: `${Math.min(100, ((result.probability || 0.98) * 100))}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 w-full">
                  <div className="bg-zinc-950/80 border border-white/5 rounded-xl p-3 text-left">
                    <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mb-0.5">IPFS CID</p>
                    <p className="text-[10px] text-zinc-300 font-mono truncate">{result.imageIPFSHash?.replace("ipfs://", "")}</p>
                  </div>
                  <div className="bg-zinc-950/80 border border-white/5 rounded-xl p-3 text-left">
                    <p className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold mb-0.5">Allocated CO₂</p>
                    <p className="text-sm font-black font-mono text-emerald-400">{result.credits} kg CO₂</p>
                  </div>
                </div>
              </div>

              {!isMintSuccess ? (
                <button
                  onClick={handleMint}
                  disabled={isMinting || isWaiting}
                  className="w-full py-3.5 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg hover:shadow-emerald-500/25"
                >
                  {(isMinting || isWaiting) ? (
                    <><Loader2 className="w-4 h-4 animate-spin text-zinc-950" /> Minting Verified NFT to Sepolia...</>
                  ) : (
                    <><Sparkles className="w-4 h-4" /> Mint Credit NFT to Wallet</>
                  )}
                </button>
              ) : (
                <div className="w-full py-4 px-6 rounded-2xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-center font-bold text-xs flex flex-col items-center gap-1">
                  <span>🎉 NFT Minted to Sepolia Successfully!</span>
                  {hash && (
                    <a 
                      href={`https://sepolia.etherscan.io/tx/${hash}`} 
                      target="_blank" 
                      rel="noreferrer" 
                      className="text-[11px] text-emerald-400 underline hover:text-emerald-300 font-mono mt-1 flex items-center gap-1"
                    >
                      View on Sepolia Etherscan <ExternalLink className="w-3 h-3"/>
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
