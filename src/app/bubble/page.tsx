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
    const checkCollision = (pos1: BubblePosition, size1: number, pos2: BubblePosition, size2: number) => {
      const dx = pos1.x - pos2.x;
      const dy = pos1.y - pos2.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const minDistance = (size1 + size2) + 20; // Added 20px buffer
      return distance < minDistance;
    };

    const resolveCollision = (
      pos1: BubblePosition,
      pos2: BubblePosition,
      size1: number,
      size2: number
    ): [BubblePosition, BubblePosition] => {
      const dx = pos2.x - pos1.x;
      const dy = pos2.y - pos1.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const minDistance = (size1 + size2) + 20;

      if (distance < minDistance) {
        // Calculate collision normal
        const nx = dx / distance;
        const ny = dy / distance;

        // Calculate relative velocity
        const dvx = pos2.vx - pos1.vx;
        const dvy = pos2.vy - pos1.vy;

        // Calculate impulse
        const impulse = 2.0; // Increased bounce force
        const impactSpeed = dvx * nx + dvy * ny;

        // Calculate new velocities with elasticity
        const newVx1 = pos1.vx + (impulse * nx * impactSpeed);
        const newVy1 = pos1.vy + (impulse * ny * impactSpeed);
        const newVx2 = pos2.vx - (impulse * nx * impactSpeed);
        const newVy2 = pos2.vy - (impulse * ny * impactSpeed);

        // Separate the bubbles to prevent sticking
        const overlap = minDistance - distance;
        const separationX = (overlap * nx) / 2;
        const separationY = (overlap * ny) / 2;

        return [
          { 
            x: pos1.x - separationX,
            y: pos1.y - separationY,
            vx: newVx1,
            vy: newVy1
          },
          {
            x: pos2.x + separationX,
            y: pos2.y + separationY,
            vx: newVx2,
            vy: newVy2
          }
        ];
      }

      return [pos1, pos2];
    };

    const animate = () => {
      setPositions(prev => {
        const updated = { ...prev };
        const categories = Object.keys(updated);
        const maxCount = Math.max(...Object.values(txCategories).map(cat => cat.count));

        // First update positions
        categories.forEach(key => {
          const pos = updated[key];
          let newX = pos.x + pos.vx;
          let newY = pos.y + pos.vy;
          let newVx = pos.vx;
          let newVy = pos.vy;

          // Bounce off walls with more energy
          if (newX < 100 || newX > 800) {
            newVx = -pos.vx * 1.2; // Increased bounce force
            newX = newX < 100 ? 100 : 800;
          }
          if (newY < 100 || newY > 500) {
            newVy = -pos.vy * 1.2; // Increased bounce force
            newY = newY < 100 ? 100 : 500;
          }

          // Add more dynamic random movement
          newVx += (Math.random() - 0.5) * 0.1; // Increased random movement
          newVy += (Math.random() - 0.5) * 0.1;

          // Increased max speed
          const maxSpeed = 3;
          const speed = Math.sqrt(newVx * newVx + newVy * newVy);
          if (speed > maxSpeed) {
            newVx = (newVx / speed) * maxSpeed;
            newVy = (newVy / speed) * maxSpeed;
          }

          // Ensure minimum speed to keep things moving
          const minSpeed = 0.5;
          if (speed < minSpeed) {
            const angle = Math.random() * Math.PI * 2;
            newVx = Math.cos(angle) * minSpeed;
            newVy = Math.sin(angle) * minSpeed;
          }

          updated[key] = { x: newX, y: newY, vx: newVx, vy: newVy };
        });

        // Then check and resolve collisions
        for (let i = 0; i < categories.length; i++) {
          for (let j = i + 1; j < categories.length; j++) {
            const cat1 = categories[i];
            const cat2 = categories[j];
            const pos1 = updated[cat1];
            const pos2 = updated[cat2];
            const size1 = calculateSize(txCategories[cat1 as keyof Categories].count);
            const size2 = calculateSize(txCategories[cat2 as keyof Categories].count);

            if (checkCollision(pos1, size1, pos2, size2)) {
              const [newPos1, newPos2] = resolveCollision(pos1, pos2, size1, size2);
              updated[cat1] = newPos1;
              updated[cat2] = newPos2;
            }
          }
        }

        return updated;
      });
    };

    const animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [txCategories]);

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