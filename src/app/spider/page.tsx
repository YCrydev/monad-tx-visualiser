'use client';

import { useEffect, useState } from 'react';
import { categorizeTransactions, getNextBlock } from '@/services/monadService';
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
}

interface Categories {
  nft: CategoryData;
  transfer: CategoryData;
  swap: CategoryData;
  stake: CategoryData;
  bridge: CategoryData;
}

export default function SpiderVisualization() {
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [] },
    transfer: { count: 0, transactions: [] },
    swap: { count: 0, transactions: [] },
    stake: { count: 0, transactions: [] },
    bridge: { count: 0, transactions: [] },
  });

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');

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

  const generateSpiderChart = () => {
    const centerX = 450;
    const centerY = 300;
    const maxRadius = 200;
    const categories = ['nft', 'transfer', 'swap', 'stake', 'bridge'];
    
    // Find the maximum count to normalize the values
    const maxCount = Math.max(...Object.values(txCategories).map(cat => cat.count));
    const scale = maxCount > 0 ? maxRadius / maxCount : maxRadius;

    // Calculate points for each category
    const points = categories.map((category, i) => {
      const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2; // Start from top (-90 degrees)
      const count = txCategories[category as keyof Categories].count;
      const radius = count * scale;
      return {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
        label: category,
        count,
        labelX: centerX + (maxRadius + 30) * Math.cos(angle),
        labelY: centerY + (maxRadius + 30) * Math.sin(angle),
      };
    });

    // Generate the shape path
    const shapePath = points
      .map((point, i) => `${i === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ') + ' Z';

    // Generate axis lines
    const axes = points.map(point => ({
      x1: centerX,
      y1: centerY,
      x2: centerX + maxRadius * Math.cos((points.indexOf(point) * 2 * Math.PI) / 5 - Math.PI / 2),
      y2: centerY + maxRadius * Math.sin((points.indexOf(point) * 2 * Math.PI) / 5 - Math.PI / 2),
    }));

    return { points, shapePath, axes };
  };

  const { points, shapePath, axes } = generateSpiderChart();

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden">
      <h1 className="text-4xl font-bold mb-16 text-center text-white">
        Transaction Spider Chart
      </h1>
      
      <div className="text-center text-white mb-8 font-mono">
        Latest Block: {latestBlockHash || 'Loading...'}
      </div>

      <svg width="900" height="600" className="mx-auto">
        {/* Background pentagon */}
        {[0, 1, 2, 3, 4].map((level) => {
          const radius = (level + 1) * 40;
          const pentagonPoints = [0, 1, 2, 3, 4]
            .map(i => {
              const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
              return `${450 + radius * Math.cos(angle)},${300 + radius * Math.sin(angle)}`;
            })
            .join(' ');
          
          return (
            <polygon
              key={level}
              points={pentagonPoints}
              fill="none"
              stroke="#836EF9"
              strokeWidth="1"
              opacity="0.2"
            />
          );
        })}

        {/* Axis lines */}
        {axes.map((axis, i) => (
          <line
            key={i}
            x1={axis.x1}
            y1={axis.y1}
            x2={axis.x2}
            y2={axis.y2}
            stroke="#836EF9"
            strokeWidth="1"
            opacity="0.3"
          />
        ))}

        {/* Data shape */}
        <path
          d={shapePath}
          fill="url(#spider-gradient)"
          stroke="#836EF9"
          strokeWidth="2"
          opacity="0.8"
          className="transition-all duration-500"
        />

        {/* Points and labels */}
        {points.map((point, i) => (
          <g key={i}>
            <circle
              cx={point.x}
              cy={point.y}
              r="4"
              fill="#FFFFFF"
              className="transition-all duration-500"
            />
            <text
              x={point.labelX}
              y={point.labelY}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="14"
              className="font-mono"
            >
              {`${point.label}: ${point.count}`}
            </text>
          </g>
        ))}

        {/* Gradient definition */}
        <defs>
          <linearGradient id="spider-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#836EF9', stopOpacity: 0.8 }} />
            <stop offset="100%" style={{ stopColor: '#200052', stopOpacity: 0.9 }} />
          </linearGradient>
        </defs>
      </svg>
    </main>
  );
} 