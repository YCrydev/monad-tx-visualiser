'use client';

import { useEffect, useState } from 'react';
import { fetchLatestBlock, categorizeTransactions, getNextBlock } from '@/services/monadService';
import Navbar from '@/components/Navbar';

interface Transaction {
  hash?: string;
  from?: string;
  to: string;
  value: string;
  gas: string;
}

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

interface BubblePosition {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export default function BubbleVisualization() {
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
  const [positions, setPositions] = useState<Record<string, BubblePosition>>({
    nft: { x: 450, y: 200, vx: 0.2, vy: 0.1 },
    transfer: { x: 250, y: 300, vx: -0.15, vy: 0.2 },
    swap: { x: 650, y: 300, vx: 0.1, vy: -0.15 },
    stake: { x: 350, y: 400, vx: -0.1, vy: -0.2 },
    bridge: { x: 550, y: 400, vx: 0.15, vy: 0.1 },
  });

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
      } catch (error) {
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

  // Animate bubbles
  useEffect(() => {
    const animate = () => {
      setPositions(prev => {
        const updated = { ...prev };
        Object.entries(updated).forEach(([key, pos]) => {
          let newX = pos.x + pos.vx;
          let newY = pos.y + pos.vy;
          let newVx = pos.vx;
          let newVy = pos.vy;

          // Bounce off walls with some randomness
          if (newX < 100 || newX > 800) {
            newVx = -pos.vx * (0.8 + Math.random() * 0.4);
            newX = newX < 100 ? 100 : 800;
          }
          if (newY < 100 || newY > 500) {
            newVy = -pos.vy * (0.8 + Math.random() * 0.4);
            newY = newY < 100 ? 100 : 500;
          }

          // Add slight random movement
          newVx += (Math.random() - 0.5) * 0.02;
          newVy += (Math.random() - 0.5) * 0.02;

          // Limit velocity
          const maxSpeed = 2;
          const speed = Math.sqrt(newVx * newVx + newVy * newVy);
          if (speed > maxSpeed) {
            newVx = (newVx / speed) * maxSpeed;
            newVy = (newVy / speed) * maxSpeed;
          }

          updated[key] = { x: newX, y: newY, vx: newVx, vy: newVy };
        });
        return updated;
      });
    };

    const animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  // Calculate bubble sizes
  const maxCount = Math.max(...Object.values(txCategories).map(cat => cat.count));
  const calculateSize = (count: number) => {
    const minSize = 40;
    const maxSize = 100;
    const scale = maxCount > 0 ? (maxSize - minSize) / maxCount : 0;
    return minSize + (count * scale);
  };

  // Calculate percentages for progress bars
  const calculatePercentages = () => {
    const data = transitionData?.categories || txCategories;
    const total = Object.values(data).reduce(
      (sum, category) => sum + category.count,
      0
    );
    
    return {
      transfer: (data.transfer.count / total) * 100 || 0,
      nft: (data.nft.count / total) * 100 || 0,
      others: (data.bridge.count / total) * 100 || 0,
      swap: (data.swap.count / total) * 100 || 0
    };
  };

  const displayData = transitionData || {
    categories: txCategories,
    blockHash: latestBlockHash,
    blockNumber: blockNumber,
    total: totalTransactions
  };

  const percentages = calculatePercentages();

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden">
      <Navbar />

      <div className="flex mt-16">
        {/* Progress Bars Section */}
        <div className="w-64 flex flex-col gap-6 mr-8 text-white">
          <h3 className="text-xl font-bold mb-4">Transaction Types</h3>
          
          {/* Transfer Progress Bar */}
          <div className="flex flex-col">
            <div className="flex justify-between mb-2">
              <span className="font-mono">Transfer</span>
              <span className="font-mono transition-all duration-300">{displayData.categories.transfer.count}</span>
            </div>
            <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
                style={{ width: `${percentages.transfer}%` }}
              />
            </div>
            <div className="text-xs text-purple-400 mt-1 font-mono">
              Avg: {displayData.categories.transfer.averageValue.toFixed(4)} Monad
            </div>
          </div>

          {/* NFT Progress Bar */}
          <div className="flex flex-col">
            <div className="flex justify-between mb-2">
              <span className="font-mono">NFT</span>
              <span className="font-mono">{displayData.categories.nft.count}</span>
            </div>
            <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
                style={{ width: `${percentages.nft}%` }}
              />
            </div>
            <div className="text-xs text-purple-400 mt-1 font-mono">
              Avg: {displayData.categories.nft.averageValue.toFixed(4)} Monad
            </div>
          </div>

          {/* Others Progress Bar */}
          <div className="flex flex-col">
            <div className="flex justify-between mb-2">
              <span className="font-mono">Others</span>
              <span className="font-mono">{displayData.categories.bridge.count}</span>
            </div>
            <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
                style={{ width: `${percentages.others}%` }}
              />
            </div>
            <div className="text-xs text-purple-400 mt-1 font-mono">
              Avg: {displayData.categories.bridge.averageValue.toFixed(4)} Monad
            </div>
          </div>

          {/* Swap Progress Bar */}
          <div className="flex flex-col">
            <div className="flex justify-between mb-2">
              <span className="font-mono">Swap</span>
              <span className="font-mono">{displayData.categories.swap.count}</span>
            </div>
            <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
                style={{ width: `${percentages.swap}%` }}
              />
            </div>
            <div className="text-xs text-purple-400 mt-1 font-mono">
              Avg: {displayData.categories.swap.averageValue.toFixed(4)} Monad
            </div>
          </div>

          {/* Total Transactions */}
          <div className="mt-4 pt-4 border-t border-gray-700">
            <div className="flex justify-between">
              <span className="font-mono">Total</span>
              <span className="font-mono">{displayData.total}</span>
            </div>
            <div className="text-xs text-purple-400 mt-1 font-mono">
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

        {/* Main Visualization */}
        <div className="flex-1">
          <h1 className="text-4xl font-bold mb-16 text-center text-white">
            Transaction Bubble Visualization
          </h1>
          
          <div className="text-center text-white mb-8 space-y-2">
            <div className="font-mono transition-all duration-300">
              Latest Block: {displayData.blockHash || 'Loading...'}
            </div>
            <div className="font-mono text-purple-400 transition-all duration-300">
              Block Number: {displayData.blockNumber || 'Loading...'}
            </div>
            <div className="font-mono text-purple-400 transition-all duration-300">
              Total Transactions: {displayData.total}
            </div>
          </div>

          <svg width="900" height="600" className="mx-auto">
            <defs>
              <radialGradient id="bubble-gradient" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                <stop offset="0%" style={{ stopColor: '#836EF9', stopOpacity: 0.9 }} />
                <stop offset="100%" style={{ stopColor: '#200052', stopOpacity: 0.7 }} />
              </radialGradient>
            </defs>

            {Object.entries(displayData.categories).map(([category, data]) => {
              const position = positions[category];
              const size = calculateSize(data.count);
              const label = category === 'bridge' ? 'others' : category;
              
              return (
                <g key={category} className="transition-all duration-500">
                  {/* Glow effect */}
                  <circle
                    cx={position.x}
                    cy={position.y}
                    r={size + 10}
                    fill="url(#bubble-gradient)"
                    opacity="0.3"
                  />
                  {/* Main bubble */}
                  <circle
                    cx={position.x}
                    cy={position.y}
                    r={size}
                    fill="url(#bubble-gradient)"
                    stroke="#836EF9"
                    strokeWidth="2"
                    className="transition-all duration-500"
                  />
                  {/* Category Label */}
                  <text
                    x={position.x}
                    y={position.y - 10}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#FFFFFF"
                    fontSize="14"
                    className="font-mono"
                  >
                    {label}
                  </text>
                  {/* Count */}
                  <text
                    x={position.x}
                    y={position.y + 10}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#FFFFFF"
                    fontSize="14"
                    className="font-mono"
                  >
                    {data.count}
                  </text>
                  {/* Average Value */}
                  <text
                    x={position.x}
                    y={position.y + 30}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#836EF9"
                    fontSize="12"
                    className="font-mono"
                  >
                    Avg: {data.averageValue.toFixed(4)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </main>
  );
} 