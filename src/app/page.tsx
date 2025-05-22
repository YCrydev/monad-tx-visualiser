'use client';

import { useEffect, useState } from 'react';
import { fetchLatestBlock, categorizeTransactions, getNextBlock, Transaction } from '@/services/monadService';
import Navbar from '@/components/Navbar';

// Remove local Transaction interface and extend it for UI needs
interface UITransaction extends Transaction {
  x?: number;
  y?: number;
  category?: string;
  functionName?: string;
}

interface CategoryData {
  count: number;
  transactions: UITransaction[];
  averageValue: number;
}

interface Categories {
  nft: CategoryData;
  transfer: CategoryData;
  swap: CategoryData;
  stake: CategoryData;
  bridge: CategoryData;
}

export default function Home() {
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
  const [hoveredTx, setHoveredTx] = useState<UITransaction | null>(null);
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
      // Only update if we have actual data
      if (newHash && newBlockNumber) {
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
      }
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

          // Update if we have new data or no current data
          if (nextBlock.hash !== latestBlockHash || !latestBlockHash) {
            updateStateWithTransition(newCategories, nextBlock.hash, newBlockNumber, newTotal);
          }
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        // On error, try to fetch latest block directly
        try {
          const latestBlock = await fetchLatestBlock();
          if (latestBlock && isSubscribed) {
            const newCategories = categorizeTransactions(latestBlock.transactions);
            const newBlockNumber = latestBlock.number ? parseInt(latestBlock.number, 16).toString() : '';
            const newTotal = Object.values(newCategories).reduce(
              (sum, category) => sum + category.count,
              0
            );
            updateStateWithTransition(newCategories, latestBlock.hash, newBlockNumber, newTotal);
          }
        } catch (e) {
          console.error('Failed to fetch latest block:', e);
        }
      }
    };

    // Initial fetch
    fetchData();

    // Set up interval to check for new blocks every 50ms
    const interval = setInterval(fetchData, 50);

    return () => {
      isSubscribed = false;
      if (transitionTimeout) {
        clearTimeout(transitionTimeout);
      }
      clearInterval(interval);
    };
  }, [latestBlockHash]);

  // Calculate percentages for progress bars with transition support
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

  // Generate contour paths that expand based on transaction counts
  const generateContourPaths = () => {
    const centerX = 450;
    const centerY = 300;
    const levels = 4;
    
    const maxCount = Math.max(...Object.values(txCategories).map(cat => cat.count));
    // More dynamic scaling that responds better to small and large transaction counts
    const scaleFactor = maxCount > 0 ? Math.min(150, 50 + (100 * Math.log10(maxCount))) / maxCount : 1;

    // Enhanced expansion factors with logarithmic scaling for better responsiveness
    const expansionFactors = {
      right: txCategories.transfer.count * scaleFactor * (1 + Math.log10(txCategories.transfer.count + 1) * 0.2),
      bottom: txCategories.nft.count * scaleFactor * (1 + Math.log10(txCategories.nft.count + 1) * 0.2),
      left: txCategories.bridge.count * scaleFactor * (1 + Math.log10(txCategories.bridge.count + 1) * 0.2),
      top: txCategories.swap.count * scaleFactor * (1 + Math.log10(txCategories.swap.count + 1) * 0.2),
    };
    
    return Array.from({ length: levels }).map((_, i) => {
      const points: { x: number; y: number }[] = [];
      // Increased segments for smoother shape
      const segments = 48;
      const baseRadius = 22.5 + (i * 30);
      
      for (let j = 0; j <= segments; j++) {
        const angle = (j * 2 * Math.PI) / segments;
        
        // Dynamic direction factor that responds more smoothly to changes
        let directionFactor = 1;
        // Right quadrant (Transfer)
        if (angle >= -Math.PI/4 && angle < Math.PI/4) {
          directionFactor = 1 + (expansionFactors.right / 150) * (1 + Math.sin(angle * 2) * 0.2);
        } 
        // Top quadrant (Swap)
        else if (angle >= Math.PI/4 && angle < 3*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.top / 150) * (1 + Math.sin(angle * 2) * 0.2);
        }
        // Left quadrant (Bridge)
        else if (angle >= 3*Math.PI/4 || angle < -3*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.left / 150) * (1 + Math.sin(angle * 2) * 0.2);
        }
        // Bottom quadrant (NFT)
        else if (angle >= -3*Math.PI/4 && angle < -Math.PI/4) {
          directionFactor = 1 + (expansionFactors.bottom / 150) * (1 + Math.sin(angle * 2) * 0.2);
        }

        // More organic noise pattern with multiple frequencies
        const noise = 
          Math.sin(angle * 4) * 3.75 + 
          Math.cos(angle * 7) * 2.25 + 
          Math.sin(angle * 11) * 1.5;
        
        // Dynamic radius calculation with smooth transitions
        const radius = (baseRadius + noise) * directionFactor * (1 + Math.sin(Date.now() / 2000) * 0.05);

        points.push({
          x: centerX + radius * Math.cos(angle),
          y: centerY + radius * Math.sin(angle),
        });
      }

      const path = points.map((point, idx) => {
        if (idx === 0) return `M ${point.x} ${point.y}`;
        const prevPoint = points[idx - 1];
        const cpX = (prevPoint.x + point.x) / 2;
        const cpY = (prevPoint.y + point.y) / 2;
        return `Q ${cpX} ${cpY} ${point.x} ${point.y}`;
      }).join(' ') + ' Z';

      return path;
    });
  };

  const positionTransactions = () => {
    const positioned: UITransaction[] = [];
    
    const addPositionedTransactions = (
      transactions: UITransaction[],
      quadrant: 'right' | 'bottom' | 'left' | 'top',
      category: string
    ) => {
      return transactions.map(tx => {
        let x = 450, y = 300;
        const radius = Math.random() * 150 + 50;
        const angleOffset = Math.random() * Math.PI/2;
        
        const baseAngle = {
          right: 0,
          top: Math.PI * 1.5,
          left: Math.PI,
          bottom: Math.PI * 0.5
        }[quadrant];
        
        const angle = baseAngle + angleOffset;
        x += Math.cos(angle) * radius;
        y += Math.sin(angle) * radius;
        
        return { ...tx, x, y, category };
      });
    };

    positioned.push(
      ...addPositionedTransactions(txCategories.transfer.transactions, 'right', 'Transfer'),
      ...addPositionedTransactions(txCategories.nft.transactions, 'bottom', 'NFT'),
      ...addPositionedTransactions(txCategories.bridge.transactions, 'left', 'Other'),
      ...addPositionedTransactions(txCategories.swap.transactions, 'top', 'Swap')
    );

    return positioned;
  };

  const percentages = calculatePercentages();
  const contourPaths = generateContourPaths();
  const positionedTransactions = positionTransactions();

  // Update the JSX to use transition data when available
  const displayData = transitionData || {
    categories: txCategories,
    blockHash: latestBlockHash,
    blockNumber: blockNumber,
    total: totalTransactions
  };

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden flex">
      <Navbar />
      
      {/* Progress Bars Section */}
      <div className="w-64 flex flex-col gap-6 mr-8 text-white mt-16">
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
          <div className="text-xs text-purple-400 mt-1 font-mono transition-all duration-300">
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

        {/* Bridge Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">Others</span>
            <span className="font-mono">{displayData.categories.bridge.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
              style={{ width: `${percentages.bridge}%` }}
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
        <h1 className="text-4xl font-bold mb-16 text-center text-white mt-16">
          Monad Transaction Visualizer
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
          {/* Axes */}
          <line x1="450" y1="50" x2="450" y2="550" stroke="#836EF9" strokeWidth="1" opacity="0.5" />
          <line x1="50" y1="300" x2="850" y2="300" stroke="#836EF9" strokeWidth="1" opacity="0.5" />

          {/* Quadrant Labels */}
          <text x="650" y="300" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Transfer ({displayData.categories.transfer.count})</text>
          <text x="450" y="500" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">NFT ({displayData.categories.nft.count})</text>
          <text x="250" y="300" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Other ({displayData.categories.bridge.count})</text>
          <text x="450" y="100" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Swap({displayData.categories.swap.count})</text>

          {/* Contour Rings */}
          {contourPaths.map((path, i) => (
            <path
              key={i}
              d={path}
              fill="none"
              stroke="#836EF9"
              strokeWidth="1.5"
              opacity={0.3 + (i * 0.1)}
              className="transition-all duration-1000"
            />
          ))}

          {/* Transaction Dots */}
          {positionedTransactions.map((tx, i) => (
            <g key={i}>
              <circle
                cx={tx.x}
                cy={tx.y}
                r="3"
                fill="#836EF9"
                opacity="0.7"
                className="transition-all duration-300 hover:r-5 cursor-pointer"
                onMouseEnter={() => setHoveredTx(tx)}
                onMouseLeave={() => setHoveredTx(null)}
              />
              {hoveredTx === tx && (
                <g>
                  <rect
                    x={tx.x! + 10}
                    y={tx.y! - 60}
                    width="240"
                    height="80"
                    fill="rgba(0,0,0,0.8)"
                    rx="4"
                  />
                  <text
                    x={tx.x! + 20}
                    y={tx.y! - 40}
                    fill="#FFFFFF"
                    fontSize="12"
                    className="font-mono"
                  >
                    {tx.hash?.slice(0, 12)}...
                  </text>
                  <text
                    x={tx.x! + 20}
                    y={tx.y! - 25}
                    fill="#836EF9"
                    fontSize="12"
                    className="font-mono"
                  >
                    {tx.category}
                  </text>
                  <text
                    x={tx.x! + 20}
                    y={tx.y! - 10}
                    fill="#FFFFFF"
                    fontSize="12"
                    className="font-mono"
                  >
                    Function: {tx.functionName || 'Simple Transfer'}
                  </text>
                  <text
                    x={tx.x! + 20}
                    y={tx.y! + 5}
                    fill="#FFFFFF"
                    fontSize="12"
                    className="font-mono"
                  >
                    Value: {parseInt(tx.value || '0', 16)} Monad
                  </text>
                </g>
              )}
            </g>
          ))}

          {/* Center Point */}
          <circle
            cx="450"
            cy="300"
            r="8"
            fill="url(#center-gradient)"
            className="transition-all duration-500"
          />

          {/* Gradients */}
          <defs>
            <radialGradient id="center-gradient">
              <stop offset="0%" style={{ stopColor: '#836EF9', stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: '#200052', stopOpacity: 0.5 }} />
            </radialGradient>
          </defs>
        </svg>
      </div>
    </main>
  );
}
