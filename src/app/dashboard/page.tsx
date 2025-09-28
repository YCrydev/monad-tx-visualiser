'use client';

import React, { useEffect, useState } from 'react';
import { categorizeTransactions, getNextBlock, Transaction } from '@/services/monadService';
import TransactionSpectrum from '../../components/TransactionSpectrum';
import Navbar from '../../components/Navbar';

// Transaction details flow component
const TransactionDetailsFlow: React.FC = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [processedBlocks, setProcessedBlocks] = useState<Set<string>>(new Set());

  useEffect(() => {
    let isSubscribed = true;

    const fetchTransactions = async () => {
      try {
        const nextBlock = await getNextBlock();
        
        if (nextBlock && isSubscribed && nextBlock.hash !== latestBlockHash && !processedBlocks.has(nextBlock.hash)) {
          const allTransactions = nextBlock.transactions.slice(0, 20); // Get first 20 transactions
          
          // Add timestamps and positions for animation - ultra fast flow from bottom with random spacing
          const baseTimestamp = Date.now();
          const windowHeight = window.innerHeight;
          const newTransactions = allTransactions.map((tx: any, index: number) => {
            const randomOffset = Math.random() * 200; // Random offset between 0-200px
            const baseSpacing = index * 60; // Base spacing between transactions
            const horizontalOffset = Math.random() * 80 - 40; // Random horizontal offset between -40px to +40px
            return {
              ...tx,
              id: `${nextBlock.hash}_${index}_${baseTimestamp}`, // Add timestamp to ensure uniqueness
              yPosition: windowHeight + baseSpacing + randomOffset, // Start from bottom with random offset
              xOffset: horizontalOffset, // Store horizontal offset for staggered appearance
              timestamp: baseTimestamp + (index * 30), // Ultra fast stagger
              type: Math.random() > 0.5 ? 'transfer' : Math.random() > 0.3 ? 'swap' : 'nft'
            };
          });
          
          setTransactions(prev => [...prev, ...newTransactions]);
          setLatestBlockHash(nextBlock.hash);
          setProcessedBlocks(prev => new Set([...prev, nextBlock.hash]));
        }
      } catch (error: unknown) {
        console.error('Error fetching transaction details:', error);
      }
    };

    fetchTransactions();
    const interval = setInterval(fetchTransactions, 800); // Fetch every 0.8 seconds for ultra fast flow

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [latestBlockHash, processedBlocks]);

  // Animation loop - maximum speed to prevent clogging
  useEffect(() => {
    const animate = () => {
      setTransactions(prev => prev
        .map(tx => ({
          ...tx,
          yPosition: tx.yPosition - 10, // Move upward ultra fast
        }))
        .filter(tx => tx.yPosition > -250) // Remove off-screen transactions
      );
    };

    const animationInterval = setInterval(animate, 6); // ~160fps for ultra smooth fast movement

    return () => clearInterval(animationInterval);
  }, []);

  // Clean up old processed blocks periodically to prevent memory issues
  useEffect(() => {
    const cleanup = setInterval(() => {
      setProcessedBlocks(new Set()); // Clear processed blocks every 30 seconds
    }, 30000);

    return () => clearInterval(cleanup);
  }, []);

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'transfer': return '#28f1ff';
      case 'nft': return '#f92962';
      case 'swap': return '#db2bff';
      default: return '#7e39d1';
    }
  };

  return (
    <div className="relative w-full h-full">
      {transactions.map((tx) => (
        <div
          key={tx.id}
          className="absolute px-2"
          style={{
            top: `${tx.yPosition + (tx.yJitter || 0)}px`,
            left: `${tx.xOffset || 0}px`,
            width: 'calc(100% - 20px)',
            opacity: tx.yPosition < 0 ? 0 : 1,
          }}
        >
          <div 
            className="rounded-lg p-2 mb-2 border-l-4"
            style={{ borderLeftColor: getTypeColor(tx.type) }}
          >
            <div className="text-xs font-mono">
              <div className="flex justify-between items-center mb-1">
                <span 
                  className="font-bold text-xs uppercase"
                  style={{ color: getTypeColor(tx.type) }}
                >
                  {tx.type}
                </span>
                <span className="text-gray-400 text-[10px]">
                  {new Date(tx.timestamp).toLocaleTimeString().slice(-8, -3)}
                </span>
              </div>
              <div className="text-green-400 text-[10px] mb-1">
                {tx.hash?.slice(0, 12)}...
              </div>
              <div className="text-gray-300 text-[10px]">
                <div>From: {tx.from?.slice(0, 8)}...</div>
                <div>To: {tx.to?.slice(0, 8)}...</div>
              </div>
              <div className="text-yellow-400 text-[10px] mt-1">
                {(parseInt(tx.value || '0', 16) / 1e18).toFixed(4)} MON
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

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

export default function DashboardPage() {
  const [windowHeight, setWindowHeight] = useState(800);
  const [showBillMonad, setShowBillMonad] = useState(true);
  const [billPosition, setBillPosition] = useState({ x: 100, y: 100 });
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [], averageValue: 0 },
    transfer: { count: 0, transactions: [], averageValue: 0 },
    swap: { count: 0, transactions: [], averageValue: 0 },
    stake: { count: 0, transactions: [], averageValue: 0 },
    others: { count: 0, transactions: [], averageValue: 0 },
  });

  // Handle window resize to make spectrum full height
  useEffect(() => {
    const updateHeight = () => {
      setWindowHeight(window.innerHeight);
    };
    
    updateHeight();
    window.addEventListener('resize', updateHeight);
    
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  // Bill Monad bouncing animation
  useEffect(() => {
    if (!showBillMonad) return;

    let animationId: number;
    let directionX = 2;
    let directionY = 1.5;

    const animateBill = () => {
      setBillPosition(prev => {
        let newX = prev.x + directionX;
        let newY = prev.y + directionY;

        // Bounce off walls
        if (newX <= 0 || newX >= window.innerWidth - 150) {
          directionX = -directionX;
          newX = prev.x + directionX;
        }
        if (newY <= 80 || newY >= window.innerHeight - 150) {
          directionY = -directionY;
          newY = prev.y + directionY;
        }

        return { x: newX, y: newY };
      });

      animationId = requestAnimationFrame(animateBill);
    };

    animationId = requestAnimationFrame(animateBill);

    return () => {
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    };
  }, [showBillMonad]);

  // Background audio effect
  useEffect(() => {
    const audio = new Audio('/ambient-soundscapes-007-space-atmosphere-304974.mp3');
    audio.loop = true;
    audio.volume = 0.3; // Set to 30% volume for ambient background
    
    // Auto-play with user interaction fallback
    const playAudio = () => {
      audio.play().catch(error => {
        console.log('Audio autoplay prevented:', error);
        // Add click listener to start audio on first user interaction
        const startAudio = () => {
          audio.play();
          document.removeEventListener('click', startAudio);
        };
        document.addEventListener('click', startAudio);
      });
    };

    playAudio();

    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }, []);

  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  const [blockNumber, setBlockNumber] = useState<string>('');
  const [totalTransactions, setTotalTransactions] = useState<number>(0);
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
      } catch (error: unknown) {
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

  const displayData = transitionData || {
    categories: txCategories,
    blockHash: latestBlockHash,
    blockNumber: blockNumber,
    total: totalTransactions
  };

  // Calculate percentages for the visualization
  const calculatePercentages = () => {
    const data = transitionData?.categories || txCategories;
    const total = Object.values(data).reduce(
      (sum, category) => sum + category.count,
      0
    );
    
    return {
      transfer: (data.transfer.count / total) * 100 || 0,
      nft: (data.nft.count / total) * 100 || 0,
      others: (data.others.count / total) * 100 || 0,
      swap: (data.swap.count / total) * 100 || 0
    };
  };

  const percentages = calculatePercentages();

  // Helper function to create SVG arc path based on start angle and sweep angle
  const createArcPath = (centerX: number, centerY: number, radius: number, startAngle: number, endAngle: number) => {
    const startAngleRad = (startAngle * Math.PI) / 180;
    const endAngleRad = (endAngle * Math.PI) / 180;
    
    const x1 = centerX + radius * Math.cos(startAngleRad);
    const y1 = centerY + radius * Math.sin(startAngleRad);
    const x2 = centerX + radius * Math.cos(endAngleRad);
    const y2 = centerY + radius * Math.sin(endAngleRad);
    
    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
    
    return `M ${centerX} ${centerY} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
  };

  // Calculate angles for each section based on percentages
  const calculateAngles = () => {
    const currentAngle = -90; // Start from top (-90 degrees)
    
    const transferAngle = (percentages.transfer / 100) * 360;
    const nftAngle = (percentages.nft / 100) * 360;
    const swapAngle = (percentages.swap / 100) * 360;
    const othersAngle = (percentages.others / 100) * 360;
    
    return {
      transfer: { start: currentAngle, end: currentAngle + transferAngle },
      nft: { start: currentAngle + transferAngle, end: currentAngle + transferAngle + nftAngle },
      swap: { start: currentAngle + transferAngle + nftAngle, end: currentAngle + transferAngle + nftAngle + swapAngle },
      others: { start: currentAngle + transferAngle + nftAngle + swapAngle, end: currentAngle + transferAngle + nftAngle + swapAngle + othersAngle }
    };
  };

  const angles = calculateAngles();

  // Find the largest section to avoid flashing
  const getLargestSection = () => {
    const sections = [
      { name: 'transfer', percentage: percentages.transfer },
      { name: 'nft', percentage: percentages.nft },
      { name: 'swap', percentage: percentages.swap },
      { name: 'others', percentage: percentages.others }
    ];
    return sections.reduce((max, section) => 
      section.percentage > max.percentage ? section : max
    ).name;
  };

  const largestSection = getLargestSection();

  return (
    <>
      <Navbar />
      
      {/* Bill Monad Dancing Gif */}
      {showBillMonad && (
        <div
          className="fixed z-50 cursor-pointer transition-transform hover:scale-110"
          style={{
            left: `${billPosition.x}px`,
            top: `${billPosition.y}px`,
          }}
          onClick={() => setShowBillMonad(false)}
        >
          <div className="relative">
            <img
              src="/bill-monad.gif"
              alt="Dancing Bill Monad"
              className="w-32 h-32 object-contain drop-shadow-2xl"
            />
            <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2">
              <div className="bg-purple-600 text-white px-3 py-1 rounded-full text-sm font-bold animate-bounce shadow-lg">
                Click Me!
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="min-h-screen text-white p-6 pt-20" style={{
        background: 'linear-gradient(180deg, #000000 0%, #090f1d 100%)'
      }}>
        {/* Animated Fog Background Effect */}
        <div className="fixed inset-0 pointer-events-none z-0">
          {/* Multiple fog layers for depth */}
          <div 
            className="absolute inset-0 opacity-30"
            style={{
              background: `
                radial-gradient(circle at 20% 80%, rgba(120, 119, 198, 0.3) 0%, transparent 50%),
                radial-gradient(circle at 80% 20%, rgba(255, 255, 255, 0.15) 0%, transparent 50%),
                radial-gradient(circle at 40% 40%, rgba(120, 119, 198, 0.2) 0%, transparent 50%)
              `,
              animation: 'fogFloat1 20s ease-in-out infinite alternate'
            }}
          />
          <div 
            className="absolute inset-0 opacity-20"
            style={{
              background: `
                radial-gradient(circle at 60% 30%, rgba(255, 255, 255, 0.1) 0%, transparent 60%),
                radial-gradient(circle at 30% 70%, rgba(120, 119, 198, 0.25) 0%, transparent 40%),
                radial-gradient(circle at 70% 60%, rgba(255, 255, 255, 0.08) 0%, transparent 50%)
              `,
              animation: 'fogFloat2 25s ease-in-out infinite alternate-reverse'
            }}
          />
          <div 
            className="absolute inset-0 opacity-15"
            style={{
              background: `
                radial-gradient(circle at 50% 50%, rgba(120, 119, 198, 0.2) 0%, transparent 70%),
                radial-gradient(circle at 90% 10%, rgba(255, 255, 255, 0.12) 0%, transparent 45%)
              `,
              animation: 'fogFloat3 30s ease-in-out infinite alternate'
            }}
          />
        </div>

        <div className="max-w-[1500px] mx-auto relative z-10">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Monad Network Dashboard</h1>
          <p className="text-gray-400">Real-time blockchain monitoring and analytics</p>
        </div>

        {/* Main Layout with Monad Categories on Left */}
        <div className="flex gap-6 h-full min-h-[calc(100vh-200px)]">
          {/* Left Side - Monad Transaction Categories */}
          <div className="w-80 flex-shrink-0 flex flex-col gap-4 text-white">
            <h3 className="text-xl font-bold mb-4">Transaction Categories</h3>
            
            {/* Spinning Monad Visualization - Smaller Version */}
            <div className="flex justify-center mb-6">
              <div className="relative">
                <svg 
                  width="180" 
                  height="180" 
                  className="animate-rotate-slow"
                  viewBox="-2 -2 36 36"
                >
                  <defs>
                    <mask id="monadMaskDashboard">
                      <rect width="32" height="32" fill="black"/>
                      <path 
                        d="M15.9999 0C11.3795 0 0 11.3792 0 15.9999C0 20.6206 11.3795 32 15.9999 32C20.6203 32 32 20.6204 32 15.9999C32 11.3794 20.6205 0 15.9999 0ZM13.5066 25.1492C11.5582 24.6183 6.31981 15.455 6.85083 13.5066C7.38185 11.5581 16.545 6.31979 18.4933 6.8508C20.4418 7.38173 25.6802 16.5449 25.1492 18.4934C24.6182 20.4418 15.455 25.6802 13.5066 25.1492Z" 
                        fill="white"
                      />
                    </mask>
                    
                    <filter id="glowDashboard">
                      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                      <feMerge> 
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>
                  
                  {/* Proportional sections based on transaction percentages */}
                  {/* Transfer section */}
                  {percentages.transfer > 0 && (
                    <path 
                      d={createArcPath(16, 16, 16, angles.transfer.start, angles.transfer.end)}
                      fill="#28f1ff"
                      mask="url(#monadMaskDashboard)"
                      filter="url(#glowDashboard)"
                      className={`drop-shadow-2xl ${largestSection === 'transfer' ? 'animate-fade-in' : 'animate-pop-in'}`}
                      opacity={0.9}
                    />
                  )}
                  
                  {/* NFT section */}
                  {percentages.nft > 0 && (
                    <path 
                      d={createArcPath(16, 16, 16, angles.nft.start, angles.nft.end)}
                      fill="#f92962"
                      mask="url(#monadMaskDashboard)"
                      filter="url(#glowDashboard)"
                      className={`drop-shadow-2xl ${largestSection === 'nft' ? 'animate-fade-in' : 'animate-pop-in'}`}
                      opacity={0.9}
                    />
                  )}
                  
                  {/* Swap section */}
                  {percentages.swap > 0 && (
                    <path 
                      d={createArcPath(16, 16, 16, angles.swap.start, angles.swap.end)}
                      fill="#db2bff"
                      mask="url(#monadMaskDashboard)"
                      filter="url(#glowDashboard)"
                      className={`drop-shadow-2xl ${largestSection === 'swap' ? 'animate-fade-in' : 'animate-pop-in'}`}
                      opacity={0.9}
                    />
                  )}
                  
                  {/* Others section */}
                  {percentages.others > 0 && (
                    <path
                      d={createArcPath(16, 16, 16, angles.others.start, angles.others.end)}
                      fill="#7e39d1"
                      mask="url(#monadMaskDashboard)"
                      filter="url(#glowDashboard)"
                      className={`drop-shadow-2xl ${largestSection === 'others' ? 'animate-fade-in' : 'animate-pop-in'}`}
                      opacity={0.9}
                    />
                  )}
                  
                  {/* Monad logo outline */}
                  <path 
                    d="M15.9999 0C11.3795 0 0 11.3792 0 15.9999C0 20.6206 11.3795 32 15.9999 32C20.6203 32 32 20.6204 32 15.9999C32 11.3794 20.6205 0 15.9999 0ZM13.5066 25.1492C11.5582 24.6183 6.31981 15.455 6.85083 13.5066C7.38185 11.5581 16.545 6.31979 18.4933 6.8508C20.4418 7.38173 25.6802 16.5449 25.1492 18.4934C24.6182 20.4418 15.455 25.6802 13.5066 25.1492Z" 
                    fill="none"
                    stroke="white"
                    strokeWidth="0.6"
                    className="drop-shadow-lg"
                  />
                </svg>

                {/* Inner white Monad logo rotating in opposite direction */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg 
                    width="70" 
                    height="70" 
                    className="animate-rotate-counter-pulsate"
                    viewBox="-1 -1 34 34"
                  >
                    <defs>
                      <filter id="innerGlowDashboard">
                        <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
                        <feMerge> 
                          <feMergeNode in="coloredBlur"/>
                          <feMergeNode in="SourceGraphic"/>
                        </feMerge>
                      </filter>
                    </defs>
                    
                    <path 
                      d="M15.9999 0C11.3795 0 0 11.3792 0 15.9999C0 20.6206 11.3795 32 15.9999 32C20.6203 32 32 20.6204 32 15.9999C32 11.3794 20.6205 0 15.9999 0ZM13.5066 25.1492C11.5582 24.6183 6.31981 15.455 6.85083 13.5066C7.38185 11.5581 16.545 6.31979 18.4933 6.8508C20.4418 7.38173 25.6802 16.5449 25.1492 18.4934C24.6182 20.4418 15.455 25.6802 13.5066 25.1492Z" 
                      fill="white"
                      filter="url(#innerGlowDashboard)"
                      className="drop-shadow-xl"
                      opacity={0.9}
                    />
                  </svg>
                </div>
              </div>
            </div>
            
            {/* Block Information */}
            <div className="mb-6 p-4 bg-gray-800/50 rounded-lg border border-gray-700">
              <h4 className="text-lg font-bold mb-4 text-purple-300">Current Block</h4>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Block Number:</span>
                  <span className="font-mono text-green-400 text-lg">#{blockNumber || 'Loading...'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Total Transactions:</span>
                  <span className="font-mono text-cyan-400">{totalTransactions}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Block Hash:</span>
                  <span className="font-mono text-yellow-400 text-xs">
                    {latestBlockHash ? `${latestBlockHash.slice(0, 8)}...${latestBlockHash.slice(-6)}` : 'Loading...'}
                  </span>
                </div>
              </div>
            </div>

            {/* Network Statistics */}
            <div className="mb-6 p-4 bg-gray-800/50 rounded-lg border border-gray-700">
              <h4 className="text-lg font-bold mb-4 text-purple-300">Network Stats</h4>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Network:</span>
                  <span className="font-mono text-purple-400">Monad Testnet</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Status:</span>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                    <span className="font-mono text-green-400">Live</span>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-400">Update Rate:</span>
                  <span className="font-mono text-cyan-400">~2 sec</span>
                </div>
              </div>
            </div>

            {/* Progress Bars */}
            <div className="space-y-6">
              {/* Transfer Progress Bar */}
              <div className="flex flex-col">
                <div className="flex justify-between mb-2">
                  <span className="font-mono text-base" style={{color: '#28f1ff'}}>Transfer</span>
                  <span className="font-mono text-base">{displayData.categories.transfer.count}</span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-200"
                    style={{ 
                      width: `${percentages.transfer}%`,
                      backgroundColor: '#28f1ff'
                    }}
                  />
                </div>
                <div className="flex justify-between mt-1">
                  <div className="text-xs font-mono" style={{color: '#28f1ff'}}>
                    Avg: {displayData.categories.transfer.averageValue.toFixed(4)} MON
                  </div>
                  <div className="text-xs font-mono" style={{color: '#28f1ff'}}>
                    {percentages.transfer.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* NFT Progress Bar */}
              <div className="flex flex-col">
                <div className="flex justify-between mb-2">
                  <span className="font-mono text-base" style={{color: '#f92962'}}>NFT</span>
                  <span className="font-mono text-base">{displayData.categories.nft.count}</span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-200"
                    style={{ 
                      width: `${percentages.nft}%`,
                      backgroundColor: '#f92962'
                    }}
                  />
                </div>
                <div className="flex justify-between mt-1">
                  <div className="text-xs font-mono" style={{color: '#f92962'}}>
                    Avg: {displayData.categories.nft.averageValue.toFixed(4)} MON
                  </div>
                  <div className="text-xs font-mono" style={{color: '#f92962'}}>
                    {percentages.nft.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Swap Progress Bar */}
              <div className="flex flex-col">
                <div className="flex justify-between mb-2">
                  <span className="font-mono text-base" style={{color: '#db2bff'}}>Swap</span>
                  <span className="font-mono text-base">{displayData.categories.swap.count}</span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-200"
                    style={{ 
                      width: `${percentages.swap}%`,
                      backgroundColor: '#db2bff'
                    }}
                  />
                </div>
                <div className="flex justify-between mt-1">
                  <div className="text-xs font-mono" style={{color: '#db2bff'}}>
                    Avg: {displayData.categories.swap.averageValue.toFixed(4)} MON
                  </div>
                  <div className="text-xs font-mono" style={{color: '#db2bff'}}>
                    {percentages.swap.toFixed(1)}%
                  </div>
                </div>
              </div>

              {/* Others Progress Bar */}
              <div className="flex flex-col">
                <div className="flex justify-between mb-2">
                  <span className="font-mono text-base" style={{color: '#7e39d1'}}>Others</span>
                  <span className="font-mono text-base">{displayData.categories.others.count}</span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-200"
                    style={{ 
                      width: `${percentages.others}%`,
                      backgroundColor: '#7e39d1'
                    }}
                  />
                </div>
                <div className="flex justify-between mt-1">
                  <div className="text-xs font-mono" style={{color: '#7e39d1'}}>
                    Avg: {displayData.categories.others.averageValue.toFixed(4)} MON
                  </div>
                  <div className="text-xs font-mono" style={{color: '#7e39d1'}}>
                    {percentages.others.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>


          </div>

          {/* Center - Transaction Spectrum */}
          <div className="flex-1 min-w-0">
        {/* Transaction Spectrum - Main Feature */}
        <div className="w-full">
          <div className="flex justify-between items-center mb-6">
            <div className="text-sm text-gray-400">
              Real-time visualization • Updates every 0.5 seconds
            </div>
          </div>
          
          <div className="w-full h-full">
            <TransactionSpectrum
              width={900}
              height={windowHeight - 140}
              animationSpeed={1.2}
              showTooltips={true}
              className="w-full h-full"
            />
          </div>
        </div>
          </div>

          {/* Right Side - Live Transaction Details */}
          <div className="w-80 flex-shrink-0">
            <div className="h-full">
              <h3 className="text-xl font-bold mb-4 text-green-400">Live Transactions</h3>
              <div className="relative h-full overflow-hidden">
                <TransactionDetailsFlow />
              </div>
            </div>
          </div>
        </div>
        </div>

      </div>
    </>
  );
} 