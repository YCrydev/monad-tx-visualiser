'use client';

import { useEffect, useState } from 'react';
import { fetchLatestBlock, categorizeTransactions } from '@/services/monadService';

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
    const scaleFactor = maxCount > 0 ? 300 / maxCount : 1; // Increased max expansion to 300px

    const expansionFactors = {
      right: txCategories.transfer.count * scaleFactor,
      bottom: txCategories.nft.count * scaleFactor,
      left: txCategories.bridge.count * scaleFactor,
      top: txCategories.swap.count * scaleFactor,
    };
    
    return Array.from({ length: levels }).map((_, i) => {
      interface Point {
        x: number;
        y: number;
      }
      
      const points: Point[] = [];
      const segments = 36; // More segments for smoother shape
      const baseRadius = 20 + (i * 30); // Reduced base radius for more contrast
      
      // Generate points with directional expansion
      for (let j = 0; j <= segments; j++) {
        const angle = (j * 2 * Math.PI) / segments - Math.PI/2; // Start from top
        
        // Calculate expansion based on angle
        let directionFactor = 1;
        // Right quadrant (Transfer)
        if (angle >= -Math.PI/4 && angle < Math.PI/4) {
          directionFactor = 1 + (expansionFactors.right / 200);
        }
        // Bottom quadrant (NFT)
        else if (angle >= Math.PI/4 && angle < 3*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.bottom / 200);
        }
        // Left quadrant (Bridge)
        else if (angle >= 3*Math.PI/4 || angle < -3*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.left / 200);
        }
        // Top quadrant (Swap)
        else if (angle >= -3*Math.PI/4 && angle < -Math.PI/4) {
          directionFactor = 1 + (expansionFactors.top / 200);
        }

        // Add organic movement with reduced noise
        const noise = Math.sin(angle * 4) * 3 + Math.cos(angle * 7) * 2;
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

  const contourPaths = generateContourPaths();
  const sampleTxs = getSampleTransactions();

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden">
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

        {/* Gradients */}
        <defs>
          <radialGradient id="center-gradient">
            <stop offset="0%" style={{ stopColor: '#836EF9', stopOpacity: 1 }} />
            <stop offset="100%" style={{ stopColor: '#200052', stopOpacity: 0.5 }} />
          </radialGradient>
        </defs>
      </svg>
    </main>
  );
} 