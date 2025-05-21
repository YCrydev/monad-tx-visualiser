'use client';

import { useEffect, useState } from 'react';
import { fetchLatestBlock, categorizeTransactions } from '@/services/monadService';

interface Transaction {
  hash?: string;
  from?: string;
  to: string;
  value: string;
  gas: string;
  x?: number;  // Added for positioning
  y?: number;  // Added for positioning
  category?: string;  // Added for categorization
}

interface CategoryData {
  count: number;
  transactions: Transaction[];
}

interface Categories {
  nft: CategoryData;
  transfer: CategoryData;
  swap: CategoryData;
  stake: CategoryData;
  bridge: CategoryData;
}

export default function ContourVisualization() {
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [] },
    transfer: { count: 0, transactions: [] },
    swap: { count: 0, transactions: [] },
    stake: { count: 0, transactions: [] },
    bridge: { count: 0, transactions: [] },
  });

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [blockNumber, setBlockNumber] = useState<string>('');
  const [totalTransactions, setTotalTransactions] = useState<number>(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const block = await fetchLatestBlock();
        if (block.hash !== latestBlockHash) {
          setLatestBlockHash(block.hash);
          setBlockNumber(block.number ? parseInt(block.number, 16).toString() : '');
          const categories = categorizeTransactions(block.transactions);
          setTxCategories(categories);
          // Calculate total transactions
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

  // Generate contour paths that expand based on transaction counts
  const generateContourPaths = () => {
    const centerX = 450;
    const centerY = 300;
    const levels = 4; // Number of contour levels
    
    // Calculate expansion factors based on transaction counts
    const maxCount = Math.max(...Object.values(txCategories).map(cat => cat.count));
    const scaleFactor = maxCount > 0 ? 200 / maxCount : 1; // Max expansion of 200px

    const expansionFactors = {
      right: txCategories.transfer.count * scaleFactor, // Transfer (right)
      bottom: txCategories.nft.count * scaleFactor,     // NFT (bottom)
      left: txCategories.bridge.count * scaleFactor,    // Other (left)
      top: txCategories.swap.count * scaleFactor,       // ??? (top)
    };
    
    return Array.from({ length: levels }).map((_, i) => {
      interface Point {
        x: number;
        y: number;
      }
      
      const points: Point[] = [];
      const segments = 36; // More segments for smoother shape
      const baseRadius = 30 + (i * 40); // Base radius for each level
      
      // Generate points with directional expansion
      for (let j = 0; j <= segments; j++) {
        const angle = (j * 2 * Math.PI) / segments;
        
        // Calculate expansion based on angle
        let directionFactor = 1;
        if (angle <= Math.PI/4 || angle > 7*Math.PI/4) {
          // Right quadrant (Transfer)
          directionFactor = 1 + (expansionFactors.right / 100);
        } else if (angle <= 3*Math.PI/4) {
          // Top quadrant (???)
          directionFactor = 1 + (expansionFactors.top / 100);
        } else if (angle <= 5*Math.PI/4) {
          // Left quadrant (Other)
          directionFactor = 1 + (expansionFactors.left / 100);
        } else if (angle <= 7*Math.PI/4) {
          // Bottom quadrant (NFT)
          directionFactor = 1 + (expansionFactors.bottom / 100);
        }

        // Add organic movement
        const noise = Math.sin(angle * 4) * 5 + Math.cos(angle * 7) * 3;
        const radius = (baseRadius + noise) * directionFactor;

        points.push({
          x: centerX + radius * Math.cos(angle),
          y: centerY + radius * Math.sin(angle),
        });
      }

      // Create SVG path with smooth curves
      const path = points.map((point, idx) => {
        if (idx === 0) return `M ${point.x} ${point.y}`;
        
        // Use quadratic curves for smoother shape
        const prevPoint = points[idx - 1];
        const cpX = (prevPoint.x + point.x) / 2;
        const cpY = (prevPoint.y + point.y) / 2;
        return `Q ${cpX} ${cpY} ${point.x} ${point.y}`;
      }).join(' ') + ' Z';

      return path;
    });
  };

  // Sample transaction hashes for display
  const getSampleTransactions = () => {
    const allTransactions = Object.values(txCategories)
      .flatMap(cat => cat.transactions)
      .filter(tx => tx.hash);
    
    return allTransactions.slice(0, 3).map(tx => ({
      hash: tx.hash?.slice(0, 6) || '',
      x: 450 + (Math.random() - 0.5) * 300,
      y: 300 + (Math.random() - 0.5) * 200,
    }));
  };

  // Position transactions in their respective quadrants
  const positionTransactions = () => {
    const positioned: Transaction[] = [];
    
    // Helper function to add random position within a quadrant
    const addPositionedTransactions = (
      transactions: Transaction[],
      quadrant: 'right' | 'bottom' | 'left' | 'top',
      category: string
    ) => {
      return transactions.map(tx => {
        let x = 450, y = 300; // Center point
        const radius = Math.random() * 150 + 50; // Random radius between 50 and 200
        const angleOffset = Math.random() * Math.PI/2; // Random angle within quadrant
        
        // Calculate base angle for each quadrant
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

    // Position transactions for each category
    positioned.push(
      ...addPositionedTransactions(txCategories.transfer.transactions, 'right', 'Transfer'),
      ...addPositionedTransactions(txCategories.nft.transactions, 'bottom', 'NFT'),
      ...addPositionedTransactions(txCategories.bridge.transactions, 'left', 'Other'),
      ...addPositionedTransactions(txCategories.swap.transactions, 'top', 'Swap')
    );

    return positioned;
  };

  const [hoveredTx, setHoveredTx] = useState<Transaction | null>(null);
  const positionedTransactions = positionTransactions();

  const contourPaths = generateContourPaths();
  const sampleTxs = getSampleTransactions();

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

  const percentages = calculatePercentages();

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden flex">
      {/* Progress Bars Section */}
      <div className="w-64 flex flex-col gap-6 mr-8 text-white">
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
        </div>

        {/* Total Transactions */}
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex justify-between">
            <span className="font-mono">Total</span>
            <span className="font-mono">{totalTransactions}</span>
          </div>
        </div>
      </div>

      {/* Main Visualization */}
      <div className="flex-1">
        <h1 className="text-4xl font-bold mb-16 text-center text-white">
          Transaction Contour Map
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

          {/* Sample Transaction Points */}
          {sampleTxs.map((tx, i) => (
            <g key={i}>
              <circle
                cx={tx.x}
                cy={tx.y}
                r="4"
                fill="#FFFFFF"
                className="transition-all duration-500"
              />
              <text
                x={tx.x + 10}
                y={tx.y}
                fill="#FFFFFF"
                fontSize="12"
                className="font-mono"
              >
                {tx.hash}
              </text>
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