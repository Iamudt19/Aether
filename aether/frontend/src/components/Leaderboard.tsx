'use client';

import React, { useEffect, useState } from 'react';
import { Award, Medal, Trophy, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || '';

interface Leader {
  rank: number;
  address: string;
  credits: number;
  species_count: number;
}

const DEMO_LEADERS: Leader[] = [
  {
    rank: 1,
    address: '0x3a9108b28cd521e527c38bb80b728e49d4867aa9',
    credits: 1240,
    species_count: 5,
  },
  {
    rank: 2,
    address: '0x71c8928cd521e527c38bb80b728e49d4867bb44',
    credits: 890,
    species_count: 3,
  },
  {
    rank: 3,
    address: '0x99a1128cd521e527c38bb80b728e49d4867cc11',
    credits: 640,
    species_count: 3,
  },
  {
    rank: 4,
    address: '0x55d398326f99059ff775485246999027b3197955',
    credits: 420,
    species_count: 2,
  },
  {
    rank: 5,
    address: '0x22125a07530e70ab260a996f8c772cb307c879d1',
    credits: 280,
    species_count: 2,
  },
];

export default function Leaderboard() {
  const [leaders, setLeaders] = useState<Leader[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaders = async () => {
      try {
        const res = await fetch(`${BACKEND_URL}/api/listings`);
        const json = await res.json();

        if (json.success && json.listings && json.listings.length > 0) {
          const addressMap: Record<string, { credits: number; species: Set<string> }> = {};
          json.listings.forEach((l: { seller_address?: string; credits?: number; species?: string }) => {
            const addr = l.seller_address?.toLowerCase();
            if (!addr) return;
            if (!addressMap[addr]) addressMap[addr] = { credits: 0, species: new Set() };
            addressMap[addr].credits += l.credits || 0;
            if (l.species) addressMap[addr].species.add(l.species);
          });

          const sorted = Object.entries(addressMap)
            .sort(([, a], [, b]) => b.credits - a.credits)
            .slice(0, 10)
            .map(([address, data], i) => ({
              rank: i + 1,
              address,
              credits: data.credits,
              species_count: data.species.size,
            }));

          setLeaders(sorted.length > 0 ? sorted : DEMO_LEADERS);
        } else {
          setLeaders(DEMO_LEADERS);
        }
      } catch {
        setLeaders(DEMO_LEADERS);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaders();
  }, []);

  const getRankBadge = (rank: number) => {
    if (rank === 1) return <Trophy className="w-4 h-4 text-amber-400" />;
    if (rank === 2) return <Medal className="w-4 h-4 text-zinc-300" />;
    if (rank === 3) return <Medal className="w-4 h-4 text-amber-600" />;
    return <span className="text-xs font-mono font-bold text-zinc-400">{rank}</span>;
  };

  return (
    <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-white/10 bg-zinc-950/60 w-full flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Award className="text-emerald-400 w-4 h-4" />
            <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-widest">
              Global Reforestation Ranking
            </span>
          </div>
          <h2 className="text-xl font-black text-white tracking-tight">Ecology Consensus Leaderboard</h2>
          <p className="text-xs text-zinc-400 mt-0.5">Top verifiable carbon offset producers on the Sepolia network.</p>
        </div>
        <span className="text-xs font-mono text-zinc-400 bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl self-start sm:self-auto">
          Epoch 2026.Q2
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
        </div>
      ) : (
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[500px]">
            <thead>
              <tr className="border-b border-white/10 text-[10px] text-zinc-400 uppercase font-bold tracking-wider">
                <th className="py-3 px-4 w-16 text-center">Rank</th>
                <th className="py-3 px-4">Node Address</th>
                <th className="py-3 px-4 text-center">Biodiversity</th>
                <th className="py-3 px-4 text-right">CO₂ Sequestered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {leaders.map((leader, idx) => (
                <motion.tr
                  key={leader.address}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className="hover:bg-white/[0.02] transition-colors group"
                >
                  <td className="py-3.5 px-4 text-center">
                    <div className="flex items-center justify-center w-7 h-7 mx-auto rounded-lg bg-white/5 border border-white/5">
                      {getRankBadge(leader.rank)}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-xs font-mono font-medium text-zinc-300 group-hover:text-white transition-colors">
                      {leader.address.slice(0, 10)}...{leader.address.slice(-6)}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="text-xs font-mono text-zinc-400">
                      {leader.species_count} {leader.species_count === 1 ? 'species' : 'species'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      {leader.credits.toLocaleString()} kg
                    </span>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
