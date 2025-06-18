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
  others: CategoryData;
}

export default function MonadVisualization() {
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
    <main className="min-h-screen p-4 md:p-12 bg-black overflow-hidden flex flex-col lg:flex-row">
      <Navbar />

      {/* Stats Section */}
      <div className="w-full lg:w-80 flex flex-col gap-4 md:gap-6 lg:mr-8 text-white mt-16 mb-8 lg:mb-0">
        <h3 className="text-lg md:text-xl font-bold mb-2 md:mb-4">Transaction Categories</h3>
        
        {/* Progress Bars */}
        <div className="space-y-4 md:space-y-6">
          {/* Transfer Progress Bar */}
          <div className="flex flex-col">
            <div className="flex justify-between mb-2">
              <span className="font-mono text-sm md:text-base" style={{color: '#28f1ff'}}>Transfer</span>
              <span className="font-mono text-sm md:text-base">{displayData.categories.transfer.count}</span>
            </div>
            <div className="h-3 md:h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full transition-all duration-500"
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
              <span className="font-mono text-sm md:text-base" style={{color: '#f92962'}}>NFT</span>
              <span className="font-mono text-sm md:text-base">{displayData.categories.nft.count}</span>
            </div>
            <div className="h-3 md:h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full transition-all duration-500"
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
              <span className="font-mono text-sm md:text-base" style={{color: '#db2bff'}}>Swap</span>
              <span className="font-mono text-sm md:text-base">{displayData.categories.swap.count}</span>
            </div>
            <div className="h-3 md:h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full transition-all duration-500"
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
              <span className="font-mono text-sm md:text-base" style={{color: '#7e39d1'}}>Others</span>
              <span className="font-mono text-sm md:text-base">{displayData.categories.others.count}</span>
            </div>
            <div className="h-3 md:h-4 bg-gray-800 rounded-full overflow-hidden">
              <div 
                className="h-full rounded-full transition-all duration-500"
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

        {/* Total */}
        <div className="mt-6 pt-4 border-t border-gray-700">
          <div className="flex flex-col sm:flex-row sm:justify-between">
            <span className="font-mono text-sm md:text-base">Total Transactions</span>
            <span className="font-mono text-sm md:text-base font-bold">{displayData.total}</span>
          </div>
          <div className="text-xs text-gray-400 mt-1 font-mono">
            Overall Avg: {(
              (displayData.categories.transfer.averageValue * displayData.categories.transfer.count +
               displayData.categories.nft.averageValue * displayData.categories.nft.count +
                                displayData.categories.others.averageValue * displayData.categories.others.count +
               displayData.categories.swap.averageValue * displayData.categories.swap.count) /
              (displayData.total || 1)
            ).toFixed(4)} MON
          </div>
        </div>
      </div>

      {/* Main MON Visualization */}
      <div className="flex-1 flex flex-col items-center">
        <h1 className="text-2xl md:text-4xl font-bold mb-8 md:mb-16 text-center text-white mt-8 md:mt-16">
          Monad Transaction Visualization
        </h1>
        
        <div className="text-center text-white mb-6 md:mb-8 space-y-2">
          <div className="font-mono text-xs md:text-base transition-all duration-300 break-all">
            Latest Block: {displayData.blockHash || 'Loading...'}
          </div>
          <div className="font-mono text-xs md:text-base text-purple-400 transition-all duration-300">
            Block Number: {displayData.blockNumber || 'Loading...'}
          </div>
        </div>

        {/* Monad Logo with Transaction Data Visualization */}
        <div className="relative">
          <svg 
            width="300" 
            height="300" 
            className="md:w-[450px] md:h-[450px] animate-rotate-slow"
            viewBox="-2 -2 36 36"
          >
            <defs>
              <defs>
                <mask id="monadMask">
                  <rect width="32" height="32" fill="black"/>
                  <path 
                    d="M15.9999 0C11.3795 0 0 11.3792 0 15.9999C0 20.6206 11.3795 32 15.9999 32C20.6203 32 32 20.6204 32 15.9999C32 11.3794 20.6205 0 15.9999 0ZM13.5066 25.1492C11.5582 24.6183 6.31981 15.455 6.85083 13.5066C7.38185 11.5581 16.545 6.31979 18.4933 6.8508C20.4418 7.38173 25.6802 16.5449 25.1492 18.4934C24.6182 20.4418 15.455 25.6802 13.5066 25.1492Z" 
                    fill="white"
                  />
                </mask>
              </defs>
              
              <filter id="glow">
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
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'transfer' ? 'animate-fade-in' : 'animate-pop-in'}`}
                opacity={0.9}
              />
            )}
            
            {/* NFT section */}
            {percentages.nft > 0 && (
              <path 
                d={createArcPath(16, 16, 16, angles.nft.start, angles.nft.end)}
                fill="#f92962"
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'nft' ? 'animate-fade-in' : 'animate-pop-in'}`}
                opacity={0.9}
              />
            )}
            
            {/* Swap section */}
            {percentages.swap > 0 && (
              <path 
                d={createArcPath(16, 16, 16, angles.swap.start, angles.swap.end)}
                fill="#db2bff"
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'swap' ? 'animate-fade-in' : 'animate-pop-in'}`}
                opacity={0.9}
              />
            )}
            
            {/* Bridge/Others section */}
                        {percentages.others > 0 && (
              <path
                d={createArcPath(16, 16, 16, angles.others.start, angles.others.end)}
                fill="#7e39d1"
                mask="url(#monadMask)"
                filter="url(#glow)"
                className={`drop-shadow-2xl ${largestSection === 'bridge' ? 'animate-fade-in' : 'animate-pop-in'}`}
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
              width="120" 
              height="120" 
              className="md:w-[180px] md:h-[180px] animate-rotate-counter-pulsate"
              viewBox="-1 -1 34 34"
            >
              <defs>
                <filter id="innerGlow">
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
                filter="url(#innerGlow)"
                className="drop-shadow-xl"
                opacity={0.9}
              />
            </svg>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-6 md:mt-8 flex flex-wrap gap-3 md:gap-6 text-white justify-center">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 md:w-4 md:h-4 rounded" style={{backgroundColor: '#28f1ff'}}></div>
            <span className="font-mono text-xs md:text-sm">Transfer ({percentages.transfer.toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 md:w-4 md:h-4 rounded" style={{backgroundColor: '#f92962'}}></div>
            <span className="font-mono text-xs md:text-sm">NFT ({percentages.nft.toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 md:w-4 md:h-4 rounded" style={{backgroundColor: '#db2bff'}}></div>
            <span className="font-mono text-xs md:text-sm">Swap ({percentages.swap.toFixed(1)}%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 md:w-4 md:h-4 rounded" style={{backgroundColor: '#7e39d1'}}></div>
                              <span className="font-mono text-xs md:text-sm">Others ({percentages.others.toFixed(1)}%)</span>
          </div>
        </div>
      </div>
    </main>
  );
} 