'use client';

import React from 'react';

export default function EarthBackground() {
  return (
    <div className="fixed inset-0 w-full h-full -z-20 overflow-hidden pointer-events-none">
      
      {/* Organic dark blend overlay */}
      <div 
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background: 'linear-gradient(180deg, rgba(13, 17, 14, 0.45) 0%, rgba(13, 17, 14, 0.85) 100%)',
        }}
      />

      {/* Earth Animation Iframe cropped to hide the 'Made in Framer' watermark */}
      <div className="absolute w-[calc(100%+80px)] h-[calc(100%+80px)] -bottom-20 -right-20 pointer-events-auto">
        <iframe
          src="https://long-forms-992661.framer.app"
          title="Aether Earth Background"
          className="w-full h-full border-none select-none"
          style={{
            opacity: 0.28,
            filter: 'grayscale(0.4) brightness(0.7) contrast(1.1)',
          }}
        />
      </div>
    </div>
  );
}
