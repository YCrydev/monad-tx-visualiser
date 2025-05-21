'use client';

import { useEffect, useState } from 'react';
import { fetchLatestBlock, categorizeTransactions } from '@/services/monadService';

interface Transaction {
  hash?: string;
  from?: string;
  to: string;
  value: string;
  gas: string;
  x?: number;
  y?: number;
  category?: string;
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
  const [hoveredTx, sMonadoveredTx] = useState<Transaction | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const block = await fetchLatestBlock();
        if (block.hash !== latestBlockHash) {
          setLatestBlockHash(block.hash);
          setBlockNumber(block.number ? parseInt(block.number, 16).toString() : '');
          const categories = categorizeTransactions(block.transactions);
          setTxCategories(categories);
          const total = Object.values(categories).reduce(
            (sum, category) => sum + category.count,
            0
          );
          setTotalTransactions(total);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, [latestBlockHash]);

  // Calculate percentages for progress bars
  const calculatePercentages = () => {
    const total = Object.values(txCategories).reduce(
      (sum, category) => sum + category.count,
      0
    );
    
    return {
      transfer: (txCategories.transfer.count / total) * 100 || 0,
      nft: (txCategories.nft.count / total) * 100 || 0,
      bridge: (txCategories.bridge.count / total) * 100 || 0,
      swap: (txCategories.swap.count / total) * 100 || 0
    };
  };

  // Generate contour paths that expand based on transaction counts
  const generateContourPaths = () => {
    const centerX = 450;
    const centerY = 300;
    const levels = 4;
    
    const maxCount = Math.max(...Object.values(txCategories).map(cat => cat.count));
    const scaleFactor = maxCount > 0 ? 200 / maxCount : 1;

    const expansionFactors = {
      right: txCategories.transfer.count * scaleFactor,
      bottom: txCategories.nft.count * scaleFactor,
      left: txCategories.bridge.count * scaleFactor,
      top: txCategories.swap.count * scaleFactor,
    };
    
    return Array.from({ length: levels }).map((_, i) => {
      const points: { x: number; y: number }[] = [];
      const segments = 36;
      const baseRadius = 30 + (i * 40);
      
      for (let j = 0; j <= segments; j++) {
        const angle = (j * 2 * Math.PI) / segments;
        
        let directionFactor = 1;
        if (angle <= Math.PI/4 || angle > 7*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.right / 100);
        } else if (angle <= 3*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.top / 100);
        } else if (angle <= 5*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.left / 100);
        } else if (angle <= 7*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.bottom / 100);
        }

        const noise = Math.sin(angle * 4) * 5 + Math.cos(angle * 7) * 3;
        const radius = (baseRadius + noise) * directionFactor;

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
    const positioned: Transaction[] = [];
    
    const addPositionedTransactions = (
      transactions: Transaction[],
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

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden flex">
      {/* Navigation */}
      {/* <div className="fixed top-0 left-0 right-0 bg-black bg-opacity-90 p-4 z-50">
        <div className="flex justify-center space-x-6">
          <a 
            href="/blob" 
            className="text-purple-400 hover:text-purple-300 underline font-mono"
          >
            Blob View
          </a>
          <a 
            href="/spider" 
            className="text-purple-400 hover:text-purple-300 underline font-mono"
          >
            Spider Chart
          </a>
          <a 
            href="/bubble" 
            className="text-purple-400 hover:text-purple-300 underline font-mono"
          >
            Bubble View
          </a>
          <a 
            href="/circle" 
            className="text-purple-400 hover:text-purple-300 underline font-mono"
          >
            Circle View
          </a>
        </div>
      </div> */}

      {/* Progress Bars Section */}
      <div className="w-64 flex flex-col gap-6 mr-8 text-white mt-16">
        <h3 className="text-xl font-bold mb-4">Transaction Types</h3>
        
        {/* Transfer Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">Transfer</span>
            <span className="font-mono">{txCategories.transfer.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
              style={{ width: `${percentages.transfer}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Avg: {txCategories.transfer.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* NFT Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">NFT</span>
            <span className="font-mono">{txCategories.nft.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
              style={{ width: `${percentages.nft}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Avg: {txCategories.nft.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* Bridge Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">Bridge</span>
            <span className="font-mono">{txCategories.bridge.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
              style={{ width: `${percentages.bridge}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Avg: {txCategories.bridge.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* Swap Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">Swap</span>
            <span className="font-mono">{txCategories.swap.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
              style={{ width: `${percentages.swap}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Avg: {txCategories.swap.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* Total Transactions */}
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex justify-between">
            <span className="font-mono">Total</span>
            <span className="font-mono">{totalTransactions}</span>
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Overall Avg: {(
              (txCategories.transfer.averageValue * txCategories.transfer.count +
               txCategories.nft.averageValue * txCategories.nft.count +
               txCategories.bridge.averageValue * txCategories.bridge.count +
               txCategories.swap.averageValue * txCategories.swap.count) /
              (totalTransactions || 1)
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
          <div className="font-mono">
            Latest Block: {latestBlockHash || 'Loading...'}
          </div>
          <div className="font-mono text-purple-400">
            Block Number: {blockNumber || 'Loading...'}
          </div>
          <div className="font-mono text-purple-400">
            Total Transactions: {totalTransactions}
          </div>
        </div>

        <svg width="900" height="600" className="mx-auto">
          {/* Axes */}
          <line x1="450" y1="50" x2="450" y2="550" stroke="#836EF9" strokeWidth="1" opacity="0.5" />
          <line x1="50" y1="300" x2="850" y2="300" stroke="#836EF9" strokeWidth="1" opacity="0.5" />

          {/* Quadrant Labels */}
          <text x="650" y="300" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Transfer ({txCategories.transfer.count})</text>
          <text x="450" y="500" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">NFT ({txCategories.nft.count})</text>
          <text x="250" y="300" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Other ({txCategories.bridge.count})</text>
          <text x="450" y="100" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">??? ({txCategories.swap.count})</text>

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
                onMouseEnter={() => sMonadoveredTx(tx)}
                onMouseLeave={() => sMonadoveredTx(null)}
              />
              {hoveredTx === tx && (
                <g>
                  <rect
                    x={tx.x! + 10}
                    y={tx.y! - 40}
                    width="200"
                    height="60"
                    fill="rgba(0,0,0,0.8)"
                    rx="4"
                  />
                  <text
                    x={tx.x! + 20}
                    y={tx.y! - 20}
                    fill="#FFFFFF"
                    fontSize="12"
                    className="font-mono"
                  >
                    {tx.hash?.slice(0, 12)}...
                  </text>
                  <text
                    x={tx.x! + 20}
                    y={tx.y! - 5}
                    fill="#836EF9"
                    fontSize="12"
                    className="font-mono"
                  >
                    {tx.category}
                  </text>
                  <text
                    x={tx.x! + 20}
                    y={tx.y! + 10}
                    fill="#FFFFFF"
                    fontSize="12"
                    className="font-mono"
                  >
                    Value: {parseInt(tx.value || '0', 16)} wei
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
