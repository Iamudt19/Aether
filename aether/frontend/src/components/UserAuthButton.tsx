'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { LogIn, LogOut, User, Loader2, Sparkles, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';

export default function UserAuthButton() {
  const { user, loading, signOut, signInWithGoogle, signInAsDemoUser } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-2 rounded-xl bg-white/5 border border-white/10">
        <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <div className="relative flex items-center">
      <AnimatePresence mode="wait">
        {user ? (
          <div className="relative">
            <motion.button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 hover:border-emerald-500/40 transition-all cursor-pointer group"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              {user.user_metadata?.avatar_url ? (
                <img
                  src={user.user_metadata.avatar_url}
                  alt={user.user_metadata.full_name || 'User'}
                  className="w-5 h-5 rounded-full border border-white/20 object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 text-[10px] font-bold">
                  {user.email?.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
              <span className="text-xs font-semibold text-zinc-200 hidden sm:block max-w-[100px] truncate">
                {user.user_metadata?.full_name?.split(' ')[0] || user.email.split('@')[0]}
              </span>
              <ChevronDown className="w-3 h-3 text-zinc-400 group-hover:text-white transition-colors" />
            </motion.button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <>
                <div className="fixed inset-0 z-40 cursor-default" onClick={() => setDropdownOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  className="absolute right-0 mt-2 w-56 rounded-2xl bg-zinc-950/95 border border-white/15 p-2 shadow-2xl backdrop-blur-2xl z-50 flex flex-col gap-1"
                >
                  <div className="px-3 py-2.5 border-b border-white/10 flex flex-col">
                    <span className="text-xs font-bold text-white truncate">
                      {user.user_metadata?.full_name || 'Aether Member'}
                    </span>
                    <span className="text-[11px] text-zinc-400 truncate mt-0.5">
                      {user.email}
                    </span>
                  </div>

                  <Link
                    href="/buyer"
                    onClick={() => setDropdownOpen(false)}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/10 text-zinc-200 hover:text-white transition-colors text-xs font-medium flex items-center gap-2 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-emerald-400" /> My Offsets & Certificates
                  </Link>

                  <button
                    onClick={() => {
                      setDropdownOpen(false);
                      signOut();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-red-500/10 text-red-400 hover:text-red-300 transition-colors text-xs font-medium flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                </motion.div>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="glass-btn px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:border-emerald-500/40"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In
            </Link>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
