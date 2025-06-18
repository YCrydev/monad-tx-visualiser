'use client';

import React, { useState, useEffect } from 'react';
import { getNextBlock, categorizeTransactions, Block, Transaction } from '../../services/monadService';

// Define types matching the existing pages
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
  others: CategoryData;
}

interface UITransaction extends Transaction {
  x?: number;
  y?: number;
  category?: string;
  functionName?: string;
}

export default function CombinedView() {
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [], averageValue: 0 },
    transfer: { count: 0, transactions: [], averageValue: 0 },
    swap: { count: 0, transactions: [], averageValue: 0 },
    stake: { count: 0, transactions: [], averageValue: 0 },
    others: { count: 0, transactions: [], averageValue: 0 },
  });

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [blockNumber, setBlockNumber] = useState<string>('');
  const [totalTransactions, setTotalTransactions] = useState<number>(0);

  useEffect(() => {
    let isSubscribed = true;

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
            setTxCategories(newCategories);
            setLatestBlockHash(nextBlock.hash);
            setBlockNumber(newBlockNumber);
            setTotalTransactions(newTotal);
          }
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 1000);

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [latestBlockHash]);

  // Calculate percentages
  const calculatePercentages = () => {
    const total = Object.values(txCategories).reduce(
      (sum, category) => sum + category.count,
      0
    );
    
    return {
      transfer: (txCategories.transfer.count / total) * 100 || 0,
      nft: (txCategories.nft.count / total) * 100 || 0,
      others: (txCategories.others.count / total) * 100 || 0,
      swap: (txCategories.swap.count / total) * 100 || 0
    };
  };

  const percentages = calculatePercentages();

  // Generate contour paths for main view
  const generateContourPaths = () => {
    const centerX = 450;
    const centerY = 300;
    const levels = 4;
    
    const maxCount = Math.max(...Object.values(txCategories).map(cat => cat.count));
    const scaleFactor = maxCount > 0 ? Math.min(150, 50 + (100 * Math.log10(maxCount))) / maxCount : 1;

    const expansionFactors = {
      right: txCategories.transfer.count * scaleFactor * (1 + Math.log10(txCategories.transfer.count + 1) * 0.2),
      bottom: txCategories.nft.count * scaleFactor * (1 + Math.log10(txCategories.nft.count + 1) * 0.2),
      left: txCategories.others.count * scaleFactor * (1 + Math.log10(txCategories.others.count + 1) * 0.2),
      top: txCategories.swap.count * scaleFactor * (1 + Math.log10(txCategories.swap.count + 1) * 0.2),
    };
    
    return Array.from({ length: levels }).map((_, i) => {
      const points: { x: number; y: number }[] = [];
      const segments = 48;
      const baseRadius = 22.5 + (i * 30);
      
      for (let j = 0; j <= segments; j++) {
        const angle = (j * 2 * Math.PI) / segments;
        
        let directionFactor = 1;
        if (angle >= -Math.PI/4 && angle < Math.PI/4) {
          directionFactor = 1 + (expansionFactors.right / 150) * (1 + Math.sin(angle * 2) * 0.2);
        } else if (angle >= Math.PI/4 && angle < 3*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.top / 150) * (1 + Math.sin(angle * 2) * 0.2);
        } else if (angle >= 3*Math.PI/4 || angle < -3*Math.PI/4) {
          directionFactor = 1 + (expansionFactors.left / 150) * (1 + Math.sin(angle * 2) * 0.2);
        } else if (angle >= -3*Math.PI/4 && angle < -Math.PI/4) {
          directionFactor = 1 + (expansionFactors.bottom / 150) * (1 + Math.sin(angle * 2) * 0.2);
        }

        const noise = 
          Math.sin(angle * 4) * 3.75 + 
          Math.cos(angle * 7) * 2.25 + 
          Math.sin(angle * 11) * 1.5;
        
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

  const contourPaths = generateContourPaths();

  return (
    <main className="min-h-screen p-4 bg-black text-white">
      <div className="fixed top-0 left-0 right-0 bg-black bg-opacity-90 p-4 z-50 border-b border-purple-900">
        <h1 className="text-2xl font-bold text-center text-white">Combined Monad Visualizations</h1>
      </div>

      <div className="mt-20 grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-[1600px] mx-auto">
        
        {/* Main View */}
        <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold mb-4 text-center">Main Contour View</h2>
          <div className="flex justify-center">
            <svg width="900" height="600" className="max-w-full h-auto">
              <defs>
                <radialGradient id="mainGradient" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#836EF9" stopOpacity="0.8" />
                  <stop offset="100%" stopColor="#200052" stopOpacity="0.2" />
                </radialGradient>
              </defs>
              
              {contourPaths.map((path, index) => (
                <path
                  key={index}
                  d={path}
                  fill="url(#mainGradient)"
                  stroke="#836EF9"
                  strokeWidth="1"
                  opacity={0.7 - index * 0.15}
                  className="transition-all duration-1000"
                />
              ))}
              
              <text x="650" y="300" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Transfer ({txCategories.transfer.count})</text>
              <text x="450" y="500" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">NFT ({txCategories.nft.count})</text>
              <text x="250" y="300" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Other ({txCategories.others.count})</text>
              <text x="450" y="100" fill="#FFFFFF" fontSize="16" className="font-mono" opacity="0.8">Swap({txCategories.swap.count})</text>
            </svg>
          </div>
        </div>

        {/* Circle View */}
        <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold mb-4 text-center">Circle View</h2>
          <div className="flex justify-center">
            <canvas
              width="400"
              height="400"
              className="border border-gray-600 rounded"
              ref={(canvas) => {
                if (canvas) {
                  const ctx = canvas.getContext('2d');
                  if (ctx) {
                    ctx.clearRect(0, 0, 400, 400);
                    
                    const centerX = 200;
                    const centerY = 200;
                    const radius = 150;
                    
                    const data = [
                      txCategories.transfer.count,
                      txCategories.nft.count,
                      txCategories.swap.count,
                      txCategories.others.count,
                    ];
                    
                    const colors = ['#28f1ff', '#f92962', '#db2bff', '#7e39d1'];
                    const total = data.reduce((sum, val) => sum + val, 0);
                    
                    let currentAngle = -Math.PI / 2;
                    
                    data.forEach((value, index) => {
                      if (value > 0) {
                        const sliceAngle = (value / total) * 2 * Math.PI;
                        
                        ctx.beginPath();
                        ctx.moveTo(centerX, centerY);
                        ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
                        ctx.closePath();
                        ctx.fillStyle = colors[index];
                        ctx.fill();
                        
                        currentAngle += sliceAngle;
                      }
                    });
                  }
                }
              }}
            />
          </div>
        </div>

        {/* Radar View */}
        <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold mb-4 text-center">Radar View</h2>
          <div className="flex justify-center">
            <canvas
              width="400"
              height="400"
              className="border border-gray-600 rounded"
              ref={(canvas) => {
                if (canvas) {
                  const ctx = canvas.getContext('2d');
                  if (ctx) {
                    ctx.clearRect(0, 0, 400, 400);
                    
                    const centerX = 200;
                    const centerY = 200;
                    const maxRadius = 150;
                    
                    // Draw radar grid
                    ctx.strokeStyle = '#444';
                    ctx.lineWidth = 1;
                    
                    // Draw concentric circles
                    for (let i = 1; i <= 5; i++) {
                      ctx.beginPath();
                      ctx.arc(centerX, centerY, (maxRadius / 5) * i, 0, Math.PI * 2);
                      ctx.stroke();
                    }
                    
                    // Draw radial lines
                    const angles = [0, Math.PI/4, Math.PI/2, 3*Math.PI/4, Math.PI, 5*Math.PI/4, 3*Math.PI/2, 7*Math.PI/4];
                    angles.forEach(angle => {
                      ctx.beginPath();
                      ctx.moveTo(centerX, centerY);
                      ctx.lineTo(
                        centerX + Math.cos(angle) * maxRadius,
                        centerY + Math.sin(angle) * maxRadius
                      );
                      ctx.stroke();
                    });
                    
                    // Plot data
                    const data = [
                      txCategories.transfer.count,
                      txCategories.nft.count,
                      txCategories.swap.count,
                      txCategories.others.count,
                    ];
                    
                    const maxValue = Math.max(...data, 1);
                    const dataAngles = [0, Math.PI/2, Math.PI, 3*Math.PI/2];
                    
                    ctx.strokeStyle = '#836EF9';
                    ctx.fillStyle = 'rgba(131, 110, 249, 0.3)';
                    ctx.lineWidth = 2;
                    
                    ctx.beginPath();
                    data.forEach((value, index) => {
                      const radius = (value / maxValue) * maxRadius;
                      const x = centerX + Math.cos(dataAngles[index]) * radius;
                      const y = centerY + Math.sin(dataAngles[index]) * radius;
                      
                      if (index === 0) {
                        ctx.moveTo(x, y);
                      } else {
                        ctx.lineTo(x, y);
                      }
                    });
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                  }
                }
              }}
            />
          </div>
        </div>

        {/* Polar View */}
        <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold mb-4 text-center">Polar Area View</h2>
          <div className="flex justify-center">
            <canvas
              width="400"
              height="400"
              className="border border-gray-600 rounded"
              ref={(canvas) => {
                if (canvas) {
                  const ctx = canvas.getContext('2d');
                  if (ctx) {
                    ctx.clearRect(0, 0, 400, 400);
                    
                    const centerX = 200;
                    const centerY = 200;
                    const maxRadius = 150;
                    
                    const data = [
                      txCategories.transfer.count,
                      txCategories.nft.count,
                      txCategories.swap.count,
                      txCategories.others.count,
                    ];
                    
                    const colors = ['#28f1ff', '#f92962', '#db2bff', '#7e39d1'];
                    const maxValue = Math.max(...data, 1);
                    
                    data.forEach((value, index) => {
                      const radius = (value / maxValue) * maxRadius;
                      const startAngle = (index * Math.PI) / 2 - Math.PI / 2;
                      const endAngle = ((index + 1) * Math.PI) / 2 - Math.PI / 2;
                      
                      if (value > 0) {
                        ctx.beginPath();
                        ctx.moveTo(centerX, centerY);
                        ctx.arc(centerX, centerY, radius, startAngle, endAngle);
                        ctx.closePath();
                        ctx.fillStyle = colors[index];
                        ctx.globalAlpha = 0.7;
                        ctx.fill();
                        ctx.globalAlpha = 1;
                        ctx.strokeStyle = colors[index];
                        ctx.stroke();
                      }
                    });
                  }
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* Shared Stats */}
      <div className="mt-8 max-w-[1600px] mx-auto">
        <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold mb-4 text-center">Live Statistics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-blue-400">{txCategories.transfer.count}</div>
              <div className="text-sm text-gray-400">Transfer</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-pink-400">{txCategories.nft.count}</div>
              <div className="text-sm text-gray-400">NFT</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-purple-400">{txCategories.swap.count}</div>
              <div className="text-sm text-gray-400">Swap</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-indigo-400">{txCategories.others.count}</div>
              <div className="text-sm text-gray-400">Others</div>
            </div>
          </div>
          <div className="mt-4 text-center">
            <div className="text-sm text-gray-400">Block: {blockNumber} | Hash: {latestBlockHash.slice(0, 10)}... | Total: {totalTransactions}</div>
          </div>
        </div>
      </div>
    </main>
  );
} 