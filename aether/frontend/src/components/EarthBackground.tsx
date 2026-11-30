'use client';

import React from 'react';

export default function EarthBackground() {
  return (
    <div className="fixed inset-0 w-full h-full -z-20 overflow-hidden pointer-events-none bg-[#09090b]">
      {/* Subtle architectural coordinate grid */}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)',
          backgroundSize: '3.5rem 3.5rem',
          maskImage: 'radial-gradient(ellipse 80% 65% at 50% 25%, #000 50%, transparent 100%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 65% at 50% 25%, #000 50%, transparent 100%)',
        }}
      />

      {/* Restrained top atmospheric vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.06) 0%, rgba(9, 9, 11, 0.92) 65%)',
        }}
      />
    </div>
  );
}
