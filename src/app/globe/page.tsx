'use client';

import { useEffect, useState } from 'react';
import { categorizeTransactions, getNextBlock, Transaction } from '@/services/monadService';
import Navbar from '@/components/Navbar';
import dynamic from 'next/dynamic';

// Dynamically import Globe3D to avoid SSR issues
const Globe3D = dynamic(() => import('@/components/Globe3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[600px] bg-gray-900/20 rounded-lg p-4 flex items-center justify-center">
      <div className="text-white text-lg">Loading 3D Globe...</div>
    </div>
  )
});

interface CategoryData {
  count: number;
  transactions: Transaction[];
  averageValue: number;
}

interface Categories {
  nft: CategoryData;
  transfer: CategoryData;
  swap: CategoryData;
  stake: CategoryData;
  others: CategoryData;
}

export default function GlobeVisualization() {
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [], averageValue: 0 },
    transfer: { count: 0, transactions: [], averageValue: 0 },
    swap: { count: 0, transactions: [], averageValue: 0 },
    stake: { count: 0, transactions: [], averageValue: 0 },
    others: { count: 0, transactions: [], averageValue: 0 },
  });

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [blockNumber, setBlockNumber] = useState<string>('');
  const [totalTransactions, setTotalTransactions] = useState<number>(0);

  useEffect(() => {
    let isSubscribed = true;

    const fetchData = async () => {
      try {
        const nextBlock = await getNextBlock();
        
        if (nextBlock && isSubscribed) {
          const newCategories = categorizeTransactions(nextBlock.transactions);
          const newBlockNumber = nextBlock.number ? parseInt(nextBlock.number, 16).toString() : '';
          const newTotal = Object.values(newCategories).reduce(
            (sum, category) => sum + category.count,
            0
          );

          if (nextBlock.hash !== latestBlockHash) {
            setTxCategories(newCategories);
            setLatestBlockHash(nextBlock.hash);
            setBlockNumber(newBlockNumber);
            setTotalTransactions(newTotal);
          }
        }
      } catch (error: unknown) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 2000); // Slower updates for 3D view

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [latestBlockHash]);

  return (
    <main className="min-h-screen bg-black text-white">
      <Navbar />
      
      <div className="container mx-auto px-4 pt-20 pb-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-6xl font-bold mb-4">
            Monad Global Network
          </h1>
          <p className="text-gray-400 text-lg">
            Real-time visualization of validator network and blockchain activity
          </p>
        </div>

        {/* Network Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 bg-gray-900/50 p-6 rounded-lg">
          <div className="text-center">
            <div className="text-2xl font-bold text-cyan-400">{totalTransactions}</div>
            <div className="text-sm text-gray-400">Live Transactions</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-400">{txCategories.transfer.count}</div>
            <div className="text-sm text-gray-400">Transfers</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-400">{txCategories.swap.count}</div>
            <div className="text-sm text-gray-400">Swaps</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-pink-400">{txCategories.nft.count}</div>
            <div className="text-sm text-gray-400">NFTs</div>
          </div>
        </div>

        {/* Block Info */}
        <div className="text-center mb-8">
          <div className="bg-gray-900/30 p-4 rounded-lg inline-block">
            <div className="text-sm text-gray-400 mb-1">Latest Block</div>
            <div className="font-mono text-xs break-all text-blue-400">
              {latestBlockHash || 'Loading...'}
            </div>
            <div className="text-sm text-purple-400 mt-1">
              Block #{blockNumber || 'Loading...'}
            </div>
          </div>
        </div>

        {/* 3D Globe Visualization */}
        <div className="w-full h-[600px] bg-gray-900/20 rounded-lg p-4">
          <Globe3D />
        </div>

        {/* Transaction Activity Indicators */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-cyan-900/20 p-4 rounded-lg border border-cyan-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-cyan-400 font-semibold">Transfers</span>
              <span className="text-cyan-400">{txCategories.transfer.count}</span>
            </div>
            <div className="text-xs text-gray-400">
              Avg: {txCategories.transfer.averageValue.toFixed(4)} MON
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2 mt-2">
              <div 
                className="bg-cyan-400 h-2 rounded-full transition-all duration-300"
                style={{ 
                  width: `${Math.min((txCategories.transfer.count / Math.max(totalTransactions, 1)) * 100, 100)}%` 
                }}
              />
            </div>
          </div>

          <div className="bg-pink-900/20 p-4 rounded-lg border border-pink-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-pink-400 font-semibold">NFTs</span>
              <span className="text-pink-400">{txCategories.nft.count}</span>
            </div>
            <div className="text-xs text-gray-400">
              Avg: {txCategories.nft.averageValue.toFixed(4)} MON
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2 mt-2">
              <div 
                className="bg-pink-400 h-2 rounded-full transition-all duration-300"
                style={{ 
                  width: `${Math.min((txCategories.nft.count / Math.max(totalTransactions, 1)) * 100, 100)}%` 
                }}
              />
            </div>
          </div>

          <div className="bg-purple-900/20 p-4 rounded-lg border border-purple-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-purple-400 font-semibold">Swaps</span>
              <span className="text-purple-400">{txCategories.swap.count}</span>
            </div>
            <div className="text-xs text-gray-400">
              Avg: {txCategories.swap.averageValue.toFixed(4)} MON
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2 mt-2">
              <div 
                className="bg-purple-400 h-2 rounded-full transition-all duration-300"
                style={{ 
                  width: `${Math.min((txCategories.swap.count / Math.max(totalTransactions, 1)) * 100, 100)}%` 
                }}
              />
            </div>
          </div>

          <div className="bg-gray-900/20 p-4 rounded-lg border border-gray-500/20">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 font-semibold">Others</span>
              <span className="text-gray-400">{txCategories.others.count}</span>
            </div>
            <div className="text-xs text-gray-400">
              Avg: {txCategories.others.averageValue.toFixed(4)} MON
            </div>
            <div className="w-full bg-gray-800 rounded-full h-2 mt-2">
              <div 
                className="bg-gray-400 h-2 rounded-full transition-all duration-300"
                style={{ 
                  width: `${Math.min((txCategories.others.count / Math.max(totalTransactions, 1)) * 100, 100)}%` 
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
} 