'use client';

import { useEffect, useState } from 'react';
import { categorizeTransactions, getNextBlock, Transaction } from '@/services/monadService';
import Navbar from '@/components/Navbar';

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
  bridge: CategoryData;
}

export default function MonadVisualization() {
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [], averageValue: 0 },
    transfer: { count: 0, transactions: [], averageValue: 0 },
    swap: { count: 0, transactions: [], averageValue: 0 },
    stake: { count: 0, transactions: [], averageValue: 0 },
    bridge: { count: 0, transactions: [], averageValue: 0 },
  });

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [blockNumber, setBlockNumber] = useState<string>('');
  const [totalTransactions, setTotalTransactions] = useState<number>(0);
  const [transitionData, setTransitionData] = useState<{
    categories: Categories;
    blockHash: string;
    blockNumber: string;
    total: number;
  } | null>(null);

  useEffect(() => {
    let isSubscribed = true;
    let transitionTimeout: NodeJS.Timeout;

    const updateStateWithTransition = (
      newCategories: Categories,
      newHash: string,
      newBlockNumber: string,
      newTotal: number
    ) => {
      setTransitionData({
        categories: newCategories,
        blockHash: newHash,
        blockNumber: newBlockNumber,
        total: newTotal
      });

      if (transitionTimeout) {
        clearTimeout(transitionTimeout);
      }

      transitionTimeout = setTimeout(() => {
        if (isSubscribed) {
          setTxCategories(newCategories);
          setLatestBlockHash(newHash);
          setBlockNumber(newBlockNumber);
          setTotalTransactions(newTotal);
          setTransitionData(null);
        }
      }, 100);
    };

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
            updateStateWithTransition(newCategories, nextBlock.hash, newBlockNumber, newTotal);
          }
        }
      } catch (error: unknown) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 50);

    return () => {
      isSubscribed = false;
      if (transitionTimeout) {
        clearTimeout(transitionTimeout);
      }
      clearInterval(interval);
    };
  }, [latestBlockHash]);

  const displayData = transitionData || {
    categories: txCategories,
    blockHash: latestBlockHash,
    blockNumber: blockNumber,
    total: totalTransactions
  };

  // Calculate percentages for the visualization
  const calculatePercentages = () => {
    const data = transitionData?.categories || txCategories;
    const total = Object.values(data).reduce(
      (sum, category) => sum + category.count,
      0
    );
    
    return {
      transfer: (data.transfer.count / total) * 100 || 0,
      nft: (data.nft.count / total) * 100 || 0,
      bridge: (data.bridge.count / total) * 100 || 0,
      swap: (data.swap.count / total) * 100 || 0
    };
  };

  const percentages = calculatePercentages();

  // Helper function to create SVG arc path based on start angle and sweep angle
  const createArcPath = (centerX: number, centerY: number, radius: number, startAngle: number, endAngle: number) => {
    const startAngleRad = (startAngle * Math.PI) / 180;
    const endAngleRad = (endAngle * Math.PI) / 180;
    
    const x1 = centerX + radius * Math.cos(startAngleRad);
    const y1 = centerY + radius * Math.sin(startAngleRad);
    const x2 = centerX + radius * Math.cos(endAngleRad);
    const y2 = centerY + radius * Math.sin(endAngleRad);
    
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
    
    return `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
  };

  // Calculate angles for each section based on percentages
  const calculateAngles = () => {
    let currentAngle = -90; // Start from top (-90 degrees)
    
    const transferAngle = (percentages.transfer / 100) * 360;
    const nftAngle = (percentages.nft / 100) * 360;
    const swapAngle = (percentages.swap / 100) * 360;
    const bridgeAngle = (percentages.bridge / 100) * 360;
    
    return {
      transfer: { start: currentAngle, end: currentAngle + transferAngle },
      nft: { start: currentAngle + transferAngle, end: currentAngle + transferAngle + nftAngle },
      swap: { start: currentAngle + transferAngle + nftAngle, end: currentAngle + transferAngle + nftAngle + swapAngle },
      bridge: { start: currentAngle + transferAngle + nftAngle + swapAngle, end: currentAngle + transferAngle + nftAngle + swapAngle + bridgeAngle }
    };
  };

  const angles = calculateAngles();

  // Find the largest section to avoid flashing
  const getLargestSection = () => {
    const sections = [
      { name: 'transfer', percentage: percentages.transfer },
      { name: 'nft', percentage: percentages.nft },
      { name: 'swap', percentage: percentages.swap },
      { name: 'bridge', percentage: percentages.bridge }
    ];
    return sections.reduce((max, section) => 
      section.percentage > max.percentage ? section : max
    ).name;
  };

  const largestSection = getLargestSection();

  // Create gradient stops based on transaction percentages
  const createGradientStops = () => {
    let currentStop = 0;
    const stops = [];
    
    if (percentages.transfer > 0) {
      stops.push(`#9333ea ${currentStop}%`);
      currentStop += percentages.transfer;
      stops.push(`#9333ea ${currentStop}%`);
    }
    
    if (percentages.nft > 0) {
      stops.push(`#3b82f6 ${currentStop}%`);
      currentStop += percentages.nft;
      stops.push(`#3b82f6 ${currentStop}%`);
    }
    
    if (percentages.swap > 0) {
      stops.push(`#ec4899 ${currentStop}%`);
      currentStop += percentages.swap;
      stops.push(`#ec4899 ${currentStop}%`);
    }
    
    if (percentages.bridge > 0) {
      stops.push(`#10b981 ${currentStop}%`);
      currentStop += percentages.bridge;
      stops.push(`#10b981 ${currentStop}%`);
    }
    
    return stops.join(', ');
  };

  const gradientStops = createGradientStops();

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden flex">
      <Navbar />

      {/* Stats Section */}
      <div className="w-80 flex flex-col gap-6 mr-8 text-white mt-16">
        <h3 className="text-xl font-bold mb-4">Transaction Categories</h3>
        
        {/* Transfer */}
        <div className="flex flex-col p-4 bg-gray-900 rounded-lg border border-purple-600/30">
          <div className="flex justify-between mb-2">
            <span className="font-mono text-purple-400">Transfer</span>
            <span className="font-mono transition-all duration-300">{displayData.categories.transfer.count}</span>
          </div>
          <div className="text-xs text-purple-300 font-mono">
            Avg: {displayData.categories.transfer.averageValue.toFixed(4)} Monad
          </div>
          <div className="text-xs text-purple-300 font-mono">
            {percentages.transfer.toFixed(1)}% of total
          </div>
        </div>

        {/* NFT */}
        <div className="flex flex-col p-4 bg-gray-900 rounded-lg border border-blue-600/30">
          <div className="flex justify-between mb-2">
            <span className="font-mono text-blue-400">NFT</span>
            <span className="font-mono">{displayData.categories.nft.count}</span>
          </div>
          <div className="text-xs text-blue-300 font-mono">
            Avg: {displayData.categories.nft.averageValue.toFixed(4)} Monad
          </div>
          <div className="text-xs text-blue-300 font-mono">
            {percentages.nft.toFixed(1)}% of total
          </div>
        </div>

        {/* Swap */}
        <div className="flex flex-col p-4 bg-gray-900 rounded-lg border border-pink-600/30">
          <div className="flex justify-between mb-2">
            <span className="font-mono text-pink-400">Swap</span>
            <span className="font-mono">{displayData.categories.swap.count}</span>
          </div>
          <div className="text-xs text-pink-300 font-mono">
            Avg: {displayData.categories.swap.averageValue.toFixed(4)} Monad
          </div>
          <div className="text-xs text-pink-300 font-mono">
            {percentages.swap.toFixed(1)}% of total
          </div>
        </div>

        {/* Others */}
        <div className="flex flex-col p-4 bg-gray-900 rounded-lg border border-green-600/30">
          <div className="flex justify-between mb-2">
            <span className="font-mono text-green-400">Others</span>
            <span className="font-mono">{displayData.categories.bridge.count}</span>
          </div>
          <div className="text-xs text-green-300 font-mono">
            Avg: {displayData.categories.bridge.averageValue.toFixed(4)} Monad
          </div>
          <div className="text-xs text-green-300 font-mono">
            {percentages.bridge.toFixed(1)}% of total
          </div>
        </div>

        {/* Total */}
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex justify-between">
            <span className="font-mono">Total Transactions</span>
            <span className="font-mono font-bold">{displayData.total}</span>
          </div>
          <div className="text-xs text-gray-400 mt-1 font-mono">
            Overall Avg: {(
              (displayData.categories.transfer.averageValue * displayData.categories.transfer.count +
               displayData.categories.nft.averageValue * displayData.categories.nft.count +
               displayData.categories.bridge.averageValue * displayData.categories.bridge.count +
               displayData.categories.swap.averageValue * displayData.categories.swap.count) /
              (displayData.total || 1)
            ).toFixed(4)} Monad
          </div>
        </div>
      </div>

      {/* Main Monad Visualization */}
      <div className="flex-1 flex flex-col items-center">
        <h1 className="text-4xl font-bold mb-16 text-center text-white mt-16">
          Monad Transaction Visualization
        </h1>
        
        <div className="text-center text-white mb-8 space-y-2">
          <div className="font-mono transition-all duration-300">
            Latest Block: {displayData.blockHash || 'Loading...'}
          </div>
          <div className="font-mono text-purple-400 transition-all duration-300">
            Block Number: {displayData.blockNumber || 'Loading...'}
          </div>
        </div>

        {/* Monad Logo with Transaction Data Visualization */}
        <div className="relative">
          <svg 
            width="400" 
            height="400" 
            viewBox="0 0 32 32"
          >
            <defs>
              <defs>
                <mask id="monadMask">
                  <rect width="32" height="32" fill="black"/>
                  <path 
                    d="M15.9999 0C11.3795 0 0 11.3792 0 15.9999C0 20.6206 11.3795 32 15.9999 32C20.6203 32 32 20.6204 32 15.9999C32 11.3794 20.6205 0 15.9999 0ZM13.5066 25.1492C11.5582 24.6183 6.31981 15.455 6.85083 13.5066C7.38185 11.5581 16.545 6.31979 18.4933 6.8508C20.4418 7.38173 25.6802 16.5449 25.1492 18.4934C24.6182 20.4418 15.455 25.6802 13.5066 25.1492Z" 
                    fill="white"
                  />
                </mask>
              </defs>
              
              <filter id="glow">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge> 
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>
            
            {/* Proportional sections based on transaction percentages */}
            {/* Transfer section */}
            {percentages.transfer > 0 && (
              <path 
                d={createArcPath(16, 16, 16, angles.transfer.start, angles.transfer.end)}
                fill="#9333ea"
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'transfer' ? 'animate-fade-in' : 'animate-pop-in'}`}
                opacity={0.9}
              />
            )}
            
            {/* NFT section */}
            {percentages.nft > 0 && (
              <path 
                d={createArcPath(16, 16, 16, angles.nft.start, angles.nft.end)}
                fill="#3b82f6"
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'nft' ? 'animate-fade-in' : 'animate-pop-in'}`}
                opacity={0.9}
              />
            )}
            
            {/* Swap section */}
            {percentages.swap > 0 && (
              <path 
                d={createArcPath(16, 16, 16, angles.swap.start, angles.swap.end)}
                fill="#ec4899"
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'swap' ? 'animate-fade-in' : 'animate-pop-in'}`}
                opacity={0.9}
              />
            )}
            
            {/* Bridge/Others section */}
            {percentages.bridge > 0 && (
              <path 
                d={createArcPath(16, 16, 16, angles.bridge.start, angles.bridge.end)}
                fill="#10b981"
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'bridge' ? 'animate-fade-in' : 'animate-pop-in'}`}
                opacity={0.9}
              />
            )}
            
            {/* Monad logo outline */}
            <path 
              d="M15.9999 0C11.3795 0 0 11.3792 0 15.9999C0 20.6206 11.3795 32 15.9999 32C20.6203 32 32 20.6204 32 15.9999C32 11.3794 20.6205 0 15.9999 0ZM13.5066 25.1492C11.5582 24.6183 6.31981 15.455 6.85083 13.5066C7.38185 11.5581 16.545 6.31979 18.4933 6.8508C20.4418 7.38173 25.6802 16.5449 25.1492 18.4934C24.6182 20.4418 15.455 25.6802 13.5066 25.1492Z" 
              fill="none"
              stroke="#836EF9"
              strokeWidth="0.3"
              className="drop-shadow-lg"
            />
          </svg>
        </div>

        {/* Legend */}
        <div className="mt-8 flex gap-6 text-white">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-purple-600 rounded"></div>
            <span className="font-mono text-sm">Transfer ({percentages.transfer.toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-600 rounded"></div>
            <span className="font-mono text-sm">NFT ({percentages.nft.toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-pink-600 rounded"></div>
            <span className="font-mono text-sm">Swap ({percentages.swap.toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-600 rounded"></div>
            <span className="font-mono text-sm">Others ({percentages.bridge.toFixed(1)}%)</span>
          </div>
        </div>
      </div>
    </main>
  );
} 