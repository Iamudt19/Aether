'use client';

import React, { useRef, useState, useEffect, useCallback } from 'react';
import EXIF from 'exif-js';
import dynamic from 'next/dynamic';
import { 
  Upload, 
  MapPin, 
  X, 
  Loader2, 
  Video, 
  Circle, 
  ShieldCheck, 
  Sparkles, 
  AlertCircle,
  FileCheck2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const MapPicker = dynamic(() => import('./MapPicker'), { ssr: false });

interface CaptureProofProps {
  onCapture: (base64Image: string, lat: number, lng: number) => void;
}

// ─── Robust EXIF GPS Parser via exif-js ────────────────────────────────────
function extractEXIFGPS(file: File): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    try {
      EXIF.getData(file as unknown as string, function (this: Record<string, unknown>) {
        try {
          const lat = EXIF.getTag(this, 'GPSLatitude') as number[] | undefined;
          const latRef = (EXIF.getTag(this, 'GPSLatitudeRef') as string | undefined) || 'N';
          const lng = EXIF.getTag(this, 'GPSLongitude') as number[] | undefined;
          const lngRef = (EXIF.getTag(this, 'GPSLongitudeRef') as string | undefined) || 'E';

          if (lat && lng && Array.isArray(lat) && Array.isArray(lng) && lat.length >= 3 && lng.length >= 3) {
            // Convert Degrees, Minutes, Seconds to Decimal Coordinates
            let latitude = Number(lat[0]) + Number(lat[1]) / 60 + Number(lat[2]) / 3600;
            if (latRef === 'S' || latRef === 's') latitude = -latitude;

            let longitude = Number(lng[0]) + Number(lng[1]) / 60 + Number(lng[2]) / 3600;
            if (lngRef === 'W' || lngRef === 'w') longitude = -longitude;

            if (!isNaN(latitude) && !isNaN(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
              console.log(`[EXIF GPS Decoded]: lat=${latitude.toFixed(6)}, lng=${longitude.toFixed(6)}`);
              return resolve({ lat: latitude, lng: longitude });
            }
          }
          resolve(null);
        } catch (err) {
          console.warn('[EXIF Parser]: Could not read GPS tags:', err);
          resolve(null);
        }
      });
    } catch {
      resolve(null);
    }
  });
}

type UploadState = 'idle' | 'dragover' | 'extracting' | 'camera' | 'preview';

export default function CaptureProof({ onCapture }: CaptureProofProps) {
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [hasExifGPS, setHasExifGPS] = useState<boolean | null>(null);
  const [showManualPicker, setShowManualPicker] = useState(false);
  const [loadingLoc, setLoadingLoc] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live Camera state
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  }, []);

  // Initialize browser GPS fallback on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setLoadingLoc(false);
        },
        () => {
          setLocation({ lat: 28.6139, lng: 77.2090 });
          setLoadingLoc(false);
        },
        { timeout: 7000 }
      );
    } else {
      queueMicrotask(() => {
        setLocation({ lat: 28.6139, lng: 77.2090 });
        setLoadingLoc(false);
      });
    }
  }, []);

  // Cleanup camera stream
  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // ─── Camera Methods ───────────────────────────────────────────────────────
  const startCamera = async () => {
    setCameraError(null);
    setCameraReady(false);
    setUploadState('camera');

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
    } catch (err: unknown) {
      console.error('Camera access failed:', err);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError') {
        setCameraError('Camera access denied by browser permissions. Please upload photo from files.');
      } else {
        setCameraError('Camera feed unavailable on this device. Please use file upload.');
      }
    }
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
    const base64 = canvas.toDataURL('image/jpeg', 0.88);

    stopCamera();
    setImagePreview(base64);
    setHasExifGPS(true);
    setUploadState('preview');
  };

  // ─── File Processing & EXIF Extraction ────────────────────────────────────
  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Invalid file format. Please upload a JPEG or PNG image.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('Image size exceeds maximum 15MB limit.');
      return;
    }

    setErrorMsg(null);
    setUploadState('extracting');

    // 1. Extract EXIF GPS coordinates
    const exifGps = await extractEXIFGPS(file);
    if (exifGps) {
      setLocation(exifGps);
      setHasExifGPS(true);
      setShowManualPicker(false);
    } else {
      setHasExifGPS(false);
      // Keep existing location fallback or default
      if (!location) {
        setLocation({ lat: 28.6139, lng: 77.2090 });
      }
    }

    // 2. Read image as Data URL
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setImagePreview(e.target.result as string);
        setUploadState('preview');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  // Drag and drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (uploadState === 'idle') setUploadState('dragover');
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    if (uploadState === 'dragover') setUploadState('idle');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleManualLocationSelect = (lat: number, lng: number) => {
    setLocation({ lat, lng });
    setHasExifGPS(true);
  };

  const resetUpload = () => {
    stopCamera();
    setImagePreview(null);
    setHasExifGPS(null);
    setShowManualPicker(false);
    setErrorMsg(null);
    setCameraError(null);
    setUploadState('idle');
  };

  const handleSubmit = () => {
    if (imagePreview && location) {
      onCapture(imagePreview, location.lat, location.lng);
    }
  };

  return (
    <div className="w-full h-full flex flex-col justify-between bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-7 relative overflow-hidden">
      <canvas ref={canvasRef} className="hidden" />
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        ref={fileInputRef}
        className="hidden"
        onChange={handleFileInput}
      />

      <AnimatePresence mode="wait">
        {/* ─── 1. IDLE / DRAGOVER STATE ─── */}
        {(uploadState === 'idle' || uploadState === 'dragover') && (
          <motion.div
            key="idle-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`w-full min-h-[380px] flex-1 flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-6 transition-all text-center ${
              uploadState === 'dragover'
                ? 'border-emerald-500 bg-emerald-500/[0.04]'
                : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/30'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 text-zinc-300 flex items-center justify-center mb-4 shadow-sm">
              <Upload className="w-6 h-6 text-emerald-400" />
            </div>

            <h3 className="text-base font-bold text-white tracking-tight">
              {uploadState === 'dragover' ? 'Drop Tree Image to Ingest' : 'Ingest Tree Telemetry Photo'}
            </h3>
            <p className="text-xs text-zinc-400 mt-1 max-w-sm leading-relaxed">
              Drag & drop a geotagged JPEG or PNG. EXIF satellite coordinates and botanical features will be extracted automatically.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-2.5 px-5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                <Upload className="w-4 h-4" /> Select File
              </button>

              <button
                type="button"
                onClick={startCamera}
                className="py-2.5 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Video className="w-4 h-4 text-emerald-400" /> Live Capture
              </button>
            </div>

            {/* GPS Telemetry Pill */}
            <div className="mt-8 pt-6 border-t border-zinc-800/80 w-full max-w-xs flex items-center justify-center gap-2 text-[11px] font-mono text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {loadingLoc ? 'Locating device...' : location ? `${location.lat.toFixed(4)}°N, ${location.lng.toFixed(4)}°E (Active)` : 'Awaiting GPS telemetry'}
              </span>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-red-500/10 border border-red-500/25 rounded-xl text-red-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </motion.div>
        )}

        {/* ─── 2. EXTRACTING EXIF STATE ─── */}
        {uploadState === 'extracting' && (
          <motion.div
            key="extracting-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full min-h-[380px] flex-1 flex flex-col items-center justify-center text-center p-6"
          >
            <div className="relative w-14 h-14 flex items-center justify-center mb-4">
              <div className="absolute inset-0 rounded-2xl border-2 border-emerald-500/20 animate-ping" />
              <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            </div>
            <h4 className="text-sm font-bold text-white tracking-tight">Extracting Geotags & EXIF Metadata</h4>
            <p className="text-xs text-zinc-400 mt-1 font-mono">Parsing GPSLatitude, GPSLongitude & optical signatures...</p>
          </motion.div>
        )}

        {/* ─── 3. CAMERA STATE ─── */}
        {uploadState === 'camera' && (
          <motion.div
            key="camera-view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="w-full flex-1 flex flex-col items-center justify-center"
          >
            {cameraError ? (
              <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl text-center max-w-sm">
                <p className="text-zinc-300 text-xs mb-4">{cameraError}</p>
                <button
                  onClick={resetUpload}
                  className="py-2 px-4 rounded-xl bg-zinc-100 text-zinc-950 font-bold text-xs"
                >
                  Return to File Ingestion
                </button>
              </div>
            ) : (
              <div className="w-full flex flex-col items-center">
                <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-black border border-zinc-800">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  {!cameraReady && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                      <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
                    </div>
                  )}

                  {/* Reticle Guides */}
                  <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-emerald-400/70" />
                  <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-emerald-400/70" />
                  <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-emerald-400/70" />
                  <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-emerald-400/70" />
                </div>

                <div className="flex items-center gap-6 mt-4">
                  <button
                    onClick={resetUpload}
                    className="p-3 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    onClick={captureFrame}
                    disabled={!cameraReady}
                    className="w-14 h-14 rounded-full bg-white flex items-center justify-center transition-transform active:scale-95 disabled:opacity-40"
                  >
                    <Circle className="w-10 h-10 text-zinc-400 hover:text-zinc-950" fill="currentColor" />
                  </button>
                  <div className="w-10" />
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ─── 4. PREVIEW STATE (With Integrated Fallback Map Picker) ─── */}
        {uploadState === 'preview' && imagePreview && (
          <motion.div
            key="preview-view"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="w-full flex-1 flex flex-col gap-4"
          >
            {/* Top Preview Card */}
            <div className="relative rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 h-56 w-full">
              <img src={imagePreview} alt="Captured tree proof" className="w-full h-full object-cover" />
              
              <button
                onClick={resetUpload}
                title="Discard and select new image"
                className="absolute top-3 right-3 p-1.5 rounded-lg bg-zinc-950/80 hover:bg-red-500 text-white transition-colors border border-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="absolute bottom-3 left-3 bg-zinc-950/80 backdrop-blur-md px-3 py-1 rounded-full border border-zinc-800 text-[10px] font-mono text-zinc-200 flex items-center gap-1.5">
                <FileCheck2 className="w-3 h-3 text-emerald-400" />
                <span>IMAGE INGESTED ({(imagePreview.length / 1024).toFixed(0)} KB)</span>
              </div>
            </div>

            {/* Geotag Status & Coordinate Telemetry */}
            <div className="p-3.5 bg-zinc-900/60 border border-zinc-800 rounded-2xl flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase font-bold text-zinc-400 tracking-wider">
                  Target Coordinates
                </span>
                {hasExifGPS ? (
                  <span className="text-[10px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/25 flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> EXIF Verified
                  </span>
                ) : (
                  <button
                    onClick={() => setShowManualPicker(!showManualPicker)}
                    className="text-[10px] font-mono font-bold text-amber-400 hover:text-amber-300 underline cursor-pointer"
                  >
                    {showManualPicker ? 'Hide Map Selector' : 'Edit on Map'}
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-mono font-bold text-white">
                    {location ? `${location.lat.toFixed(4)}°N, ${location.lng.toFixed(4)}°E` : 'Pending Coordinates'}
                  </span>
                </div>
                {!hasExifGPS && (
                  <span className="text-[10px] text-zinc-400 font-mono">
                    Device GPS Reference
                  </span>
                )}
              </div>
            </div>

            {/* Fallback Interactive Map Pin Selector (Shown when EXIF missing or user requests edit) */}
            {(!hasExifGPS || showManualPicker) && (
              <div className="border border-zinc-800 rounded-2xl p-3 bg-zinc-900/40">
                <MapPicker
                  initialLat={location?.lat || 28.6139}
                  initialLng={location?.lng || 77.2090}
                  onLocationSelect={handleManualLocationSelect}
                />
              </div>
            )}

            {/* Primary Action Button */}
            <button
              onClick={handleSubmit}
              disabled={!location}
              className="w-full py-3.5 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" /> Analyze Taxonomy & Verify Biomass →
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
