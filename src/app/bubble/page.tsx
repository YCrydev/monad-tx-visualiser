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

interface BubblePosition {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export default function BubbleVisualization() {
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [] },
    transfer: { count: 0, transactions: [] },
    swap: { count: 0, transactions: [] },
    stake: { count: 0, transactions: [] },
    bridge: { count: 0, transactions: [] },
  });

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [positions, setPositions] = useState<Record<string, BubblePosition>>({
    nft: { x: 450, y: 200, vx: 0.2, vy: 0.1 },
    transfer: { x: 250, y: 300, vx: -0.15, vy: 0.2 },
    swap: { x: 650, y: 300, vx: 0.1, vy: -0.15 },
    stake: { x: 350, y: 400, vx: -0.1, vy: -0.2 },
    bridge: { x: 550, y: 400, vx: 0.15, vy: 0.1 },
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const block = await fetchLatestBlock();
        if (block.hash !== latestBlockHash) {
          setLatestBlockHash(block.hash);
          const categories = categorizeTransactions(block.transactions);
          setTxCategories(categories);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, [latestBlockHash]);

  // Animate bubbles
  useEffect(() => {
    const animate = () => {
      setPositions(prev => {
        const updated = { ...prev };
        Object.entries(updated).forEach(([key, pos]) => {
          // Update position
          let newX = pos.x + pos.vx;
          let newY = pos.y + pos.vy;
          let newVx = pos.vx;
          let newVy = pos.vy;

          // Bounce off walls
          if (newX < 100 || newX > 800) {
            newVx = -pos.vx;
            newX = newX < 100 ? 100 : 800;
          }
          if (newY < 100 || newY > 500) {
            newVy = -pos.vy;
            newY = newY < 100 ? 100 : 500;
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
    const minSize = 60;
    const maxSize = 150;
    const scale = maxCount > 0 ? (maxSize - minSize) / maxCount : 0;
    return minSize + (count * scale);
  };

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden">
      <h1 className="text-4xl font-bold mb-16 text-center text-white">
        Transaction Bubble Visualization
      </h1>
      
      <div className="text-center text-white mb-8 font-mono">
        Latest Block: {latestBlockHash || 'Loading...'}
      </div>

      <svg width="900" height="600" className="mx-auto">
        <defs>
          <radialGradient id="bubble-gradient" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
            <stop offset="0%" style={{ stopColor: '#836EF9', stopOpacity: 0.9 }} />
            <stop offset="100%" style={{ stopColor: '#200052', stopOpacity: 0.7 }} />
          </radialGradient>
        </defs>

        {Object.entries(txCategories).map(([category, data]) => {
          const position = positions[category];
          const size = calculateSize(data.count);
          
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
              {/* Label */}
              <text
                x={position.x}
                y={position.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#FFFFFF"
                fontSize="14"
                className="font-mono"
              >
                {`${category}\n${data.count}`}
              </text>
              <text
                x={position.x}
                y={position.y + 20}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#FFFFFF"
                fontSize="14"
                className="font-mono"
              >
                {data.count}
              </text>
            </g>
          );
        })}
      </svg>
    </main>
  );
} 