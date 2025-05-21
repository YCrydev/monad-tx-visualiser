'use client';

import { useEffect, useState } from 'react';
import { fetchLatestBlock, categorizeTransactions, getNextBlock } from '@/services/monadService';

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

export default function CircleVisualization() {
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [] },
    transfer: { count: 0, transactions: [] },
    swap: { count: 0, transactions: [] },
    stake: { count: 0, transactions: [] },
    bridge: { count: 0, transactions: [] },
  });

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  useEffect(() => {
    let isSubscribed = true;

    const fetchData = async () => {
      try {
        const nextBlock = await getNextBlock();
        
        if (nextBlock && isSubscribed) {
          setLatestBlockHash(nextBlock.hash);
          const categories = categorizeTransactions(nextBlock.transactions);
          setTxCategories(categories);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    // Initial fetch
    fetchData();

    // Set up interval to check for new blocks every 50ms
    const interval = setInterval(fetchData, 50);

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, []); // Remove latestBlockHash dependency

  // Calculate the total number of transactions
  const totalTransactions = Object.values(txCategories).reduce(
    (sum, category) => sum + category.count,
    0
  );

  // Calculate circle sizes and positions
  const calculateCircleProperties = () => {
    const baseSize = 100; // Base circle size
    const maxSize = 400; // Maximum circle size
    const centerX = 450; // Center of the visualization
    const centerY = 300;
    const radius = 200; // Distance from center for category circles

    return Object.entries(txCategories).map(([category, data], index) => {
      const angle = (index * 2 * Math.PI) / 5; // Divide circle into 5 parts
      const size = Math.max(baseSize, Math.min(maxSize, baseSize + (data.count * 50)));
      
      return {
        category,
        size,
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
        count: data.count,
      };
    });
  };

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden">
      <h1 className="text-4xl font-bold mb-16 text-center text-white">
        Transaction Volume Visualization
      </h1>
      
      <div className="text-center text-white mb-8 font-mono">
        Latest Block: {latestBlockHash || 'Loading...'}
      </div>

      <svg width="900" height="600" className="mx-auto">
        {/* Center circle showing total transactions */}
        <circle
          cx="450"
          cy="300"
          r={Math.max(50, Math.min(150, 50 + totalTransactions * 2))}
          fill="#200052"
          stroke="#836EF9"
          strokeWidth="2"
          opacity="0.8"
        />
        <text
          x="450"
          y="300"
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#FFFFFF"
          fontSize="16"
        >
          Total: {totalTransactions}
        </text>

        {/* Category circles */}
        {calculateCircleProperties().map(({ category, size, x, y, count }) => (
          <g key={category}>
            <circle
              cx={x}
              cy={y}
              r={size / 2}
              fill="url(#circle-gradient)"
              stroke="#836EF9"
              strokeWidth="2"
              opacity="0.8"
              className="transition-all duration-500"
            />
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#FFFFFF"
              fontSize="14"
              className="font-mono"
            >
              {`${category}: ${count}`}
            </text>
          </g>
        ))}

        {/* Gradient definition */}
        <defs>
          <linearGradient id="circle-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#836EF9', stopOpacity: 0.8 }} />
            <stop offset="100%" style={{ stopColor: '#200052', stopOpacity: 0.9 }} />
          </linearGradient>
        </defs>
      </svg>
    </main>
  );
} 