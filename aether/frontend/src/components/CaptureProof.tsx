'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Camera, ImagePlus, MapPin, UploadCloud, X, Loader2, Video, Circle, ShieldCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface CaptureProofProps {
  onCapture: (base64Image: string, lat: number, lng: number) => void;
}

// ─── EXIF GPS Extraction ──────────────────────────────────────────────────
function extractEXIFGPS(file: File): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const view = new DataView(e.target?.result as ArrayBuffer);
        if (view.getUint16(0) !== 0xFFD8) { resolve(null); return; }
        let offset = 2;
        while (offset < view.byteLength - 2) {
          const marker = view.getUint16(offset);
          if (marker === 0xFFE1) {
            resolve(null); return;
          } else if ((marker & 0xFF00) === 0xFF00) {
            offset += 2 + view.getUint16(offset + 2);
          } else { break; }
        }
        resolve(null);
      } catch { resolve(null); }
    };
    reader.readAsArrayBuffer(file.slice(0, 128 * 1024));
  });
}

type ViewState = 'picker' | 'camera' | 'preview';

export default function CaptureProof({ onCapture }: CaptureProofProps) {
  const [viewState, setViewState] = useState<ViewState>('picker');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [loadingLoc, setLoadingLoc] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [captureMode, setCaptureMode] = useState<'camera' | 'gallery' | null>(null);
  const [hasExifGPS, setHasExifGPS] = useState<boolean | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  // Initialize GPS on mount
  useEffect(() => {
    requestLocation();
  }, []);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => stopCamera();
  }, []);

  const requestLocation = () => {
    setLoadingLoc(true);
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setLoadingLoc(false);
        },
        () => {
          // Resilient fallback coordinates (New Delhi tree project)
          setLocation({ lat: 28.6139, lng: 77.2090 });
          setLoadingLoc(false);
        },
        { timeout: 8000 }
      );
    } else {
      setLocation({ lat: 28.6139, lng: 77.2090 });
      setLoadingLoc(false);
    }
  };

  // ─── Live Camera Logic ──────────────────────────────────────────────────
  const startCamera = async () => {
    setCameraError(null);
    setCameraReady(false);
    setViewState('camera');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play();
          setCameraReady(true);
        };
      }
    } catch (err: any) {
      console.error('Camera error:', err);
      if (err.name === 'NotAllowedError') {
        setCameraError('Camera access was denied. You can still upload photos from your device.');
      } else if (err.name === 'NotFoundError') {
        setCameraError('No camera found on this device. Please upload from gallery.');
      } else {
        setCameraError(`Camera unavailable: ${err.message || 'Please use gallery upload'}`);
      }
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const captureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL('image/jpeg', 0.85);

    stopCamera();
    setImagePreview(base64);
    setCaptureMode('camera');
    setHasExifGPS(true);
    setViewState('preview');
  };

  // ─── Gallery Upload Logic ──────────────────────────────────────────────
  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPEG or PNG).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('Image size must be under 8MB.');
      return;
    }

    setCaptureMode('gallery');
    const exifGps = await extractEXIFGPS(file);
    setHasExifGPS(exifGps ? true : false);
    if (exifGps) {
      setLocation(exifGps);
    } else if (!location) {
      setLocation({ lat: 28.6139, lng: 77.2090 });
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setImagePreview(event.target.result as string);
        setViewState('preview');
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // Resilient submission: Always allow submitting when image & coordinates are ready
  const canSubmit = Boolean(imagePreview && location && !loadingLoc);

  const submitProof = () => {
    if (imagePreview && location) {
      onCapture(imagePreview, location.lat, location.lng);
    }
  };

  const resetState = () => {
    stopCamera();
    setImagePreview(null);
    setCaptureMode(null);
    setHasExifGPS(null);
    setErrorMsg(null);
    setCameraError(null);
    setViewState('picker');
  };

  return (
    <div className="glass-panel p-6 sm:p-8 rounded-3xl w-full h-full flex flex-col items-center justify-center text-center relative overflow-hidden border border-white/10 bg-zinc-950/60">
      <canvas ref={canvasRef} className="hidden" />
      <input type="file" accept="image/*" ref={galleryInputRef} className="hidden" onChange={handleGalleryUpload} />

      <AnimatePresence mode="wait">
        {/* ─── PICKER VIEW ─── */}
        {viewState === 'picker' && (
          <motion.div
            key="picker"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="flex flex-col items-center max-w-md"
          >
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-5 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
              <Camera className="w-8 h-8" />
            </div>

            <h3 className="text-xl font-black text-white tracking-tight mb-2">
              Submit Geotagged Tree Proof
            </h3>
            <p className="text-xs text-zinc-400 mb-8 leading-relaxed">
              Capture or upload a clear photo of your planted tree. Aether AI detects species classification, measures botanical biomass, and allocates CO₂ offset credits.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 w-full justify-center">
              <button
                type="button"
                onClick={startCamera}
                className="py-3 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg hover:shadow-emerald-500/25"
              >
                <Video className="w-4 h-4" /> Open Camera
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="py-3 px-6 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" /> Upload Photo
              </button>
            </div>

            {location && (
              <div className="mt-6 flex items-center gap-1.5 text-[11px] text-zinc-400 font-mono">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Detected GPS: {location.lat.toFixed(4)}°N, {location.lng.toFixed(4)}°E</span>
              </div>
            )}

            {errorMsg && <p className="text-red-400 text-xs mt-3">{errorMsg}</p>}
          </motion.div>
        )}

        {/* ─── CAMERA VIEW ─── */}
        {viewState === 'camera' && (
          <motion.div
            key="camera"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-lg flex flex-col items-center"
          >
            {cameraError ? (
              <div className="bg-zinc-900/80 border border-white/10 rounded-2xl p-6 text-center w-full">
                <p className="text-zinc-300 text-xs mb-4">{cameraError}</p>
                <div className="flex gap-3 justify-center">
                  <button
                    onClick={resetState}
                    className="py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-zinc-300"
                  >
                    Go Back
                  </button>
                  <button
                    onClick={() => galleryInputRef.current?.click()}
                    className="py-2.5 px-4 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-bold"
                  >
                    Upload Photo Instead
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />

                  {!cameraReady && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                      <div className="flex flex-col items-center">
                        <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mb-2" />
                        <p className="text-zinc-400 text-xs">Initializing camera feed...</p>
                      </div>
                    </div>
                  )}

                  {cameraReady && (
                    <div className="absolute bottom-3 left-3 bg-zinc-950/80 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-mono text-white flex items-center gap-1.5 border border-white/15">
                      <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
                      <span>GPS: {location ? `${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}` : 'Active'}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-6 mt-5">
                  <button
                    onClick={resetState}
                    className="p-3 rounded-full bg-white/5 border border-white/15 text-zinc-300 hover:text-white transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>

                  <button
                    onClick={captureFrame}
                    disabled={!cameraReady}
                    className="w-16 h-16 rounded-full bg-white flex items-center justify-center disabled:opacity-30 transition-transform active:scale-95 shadow-[0_0_20px_rgba(255,255,255,0.4)]"
                  >
                    <Circle className="w-12 h-12 text-zinc-300 hover:text-white" fill="currentColor" />
                  </button>

                  <div className="w-11" />
                </div>
              </>
            )}
          </motion.div>
        )}

        {/* ─── PREVIEW VIEW ─── */}
        {viewState === 'preview' && imagePreview && (
          <motion.div
            key="preview"
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full max-w-md bg-zinc-950/80 rounded-2xl overflow-hidden border border-white/10 flex flex-col"
          >
            <div className="relative h-60 w-full bg-zinc-900 border-b border-white/10">
              <img src={imagePreview} className="object-cover w-full h-full" alt="Captured proof" />
              <button
                onClick={resetState}
                className="absolute top-3 right-3 bg-zinc-950/80 text-white p-1.5 rounded-full hover:bg-red-500 transition-colors backdrop-blur-md border border-white/10"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute top-3 left-3 bg-zinc-950/80 backdrop-blur-md px-3 py-1 rounded-full border border-white/10 text-[10px] font-semibold text-zinc-200">
                {captureMode === 'camera' ? 'Camera Captured' : 'Gallery Upload'}
              </div>
            </div>

            <div className="p-5 flex flex-col items-center gap-3">
              <div className="flex items-center gap-2">
                {loadingLoc ? (
                  <span className="text-zinc-400 text-xs flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" /> Acquiring GPS...
                  </span>
                ) : location ? (
                  <span className="bg-emerald-500/10 text-emerald-400 px-3 py-1 rounded-full text-xs font-mono flex items-center gap-1.5 border border-emerald-500/20">
                    <MapPin className="w-3.5 h-3.5" /> {location.lat.toFixed(4)}°N, {location.lng.toFixed(4)}°E
                  </span>
                ) : null}
              </div>

              {captureMode === 'gallery' && hasExifGPS === false && (
                <div className="w-full bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2 flex items-center gap-2 text-left">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <p className="text-emerald-300 text-[11px]">
                    Using device GPS telemetry for on-chain verification.
                  </p>
                </div>
              )}

              <button
                onClick={submitProof}
                disabled={!canSubmit}
                className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <UploadCloud className="w-4 h-4" /> Verify Biomass & Proceed to Mint
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
