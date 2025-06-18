'use client';

import React, { useEffect, useState } from 'react';
import { categorizeTransactions, getNextBlock, Transaction } from '@/services/monadService';
import TransactionSpectrum from '../../components/TransactionSpectrum';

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
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Monad Network Dashboard</h1>
          <p className="text-gray-400">Real-time blockchain monitoring and analytics</p>
        </div>

        {/* Main Layout with Monad Categories on Left */}
        <div className="flex gap-8">
          {/* Left Side - Monad Transaction Categories */}
          <div className="w-80 flex flex-col gap-4 text-white">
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
                  <span className="font-mono text-base" style={{color: '#f92962'}}>NFT</span>
                  <span className="font-mono text-base">{displayData.categories.nft.count}</span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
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
                  <span className="font-mono text-base" style={{color: '#db2bff'}}>Swap</span>
                  <span className="font-mono text-base">{displayData.categories.swap.count}</span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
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
                  <span className="font-mono text-base" style={{color: '#7e39d1'}}>Others</span>
                  <span className="font-mono text-base">{displayData.categories.others.count}</span>
                </div>
                <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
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


          </div>

          {/* Right Side - Existing Dashboard Content */}
          <div className="flex-1">

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          {/* Network Stats */}
          <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
            <h3 className="text-lg font-bold mb-4 text-blue-400">Network Stats</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">Block Height:</span>
                <span className="text-white font-mono">2,341,567</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">TPS:</span>
                <span className="text-green-400 font-mono">847</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Active Validators:</span>
                <span className="text-white font-mono">1,247</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Network Load:</span>
                <span className="text-yellow-400 font-mono">73%</span>
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
            <h3 className="text-lg font-bold mb-4 text-green-400">Recent Activity</h3>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-blue-400 rounded-full"></div>
                <span className="text-gray-300">Token Transfer (0x7a4f...)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-purple-400 rounded-full"></div>
                <span className="text-gray-300">Swap on MonadDEX</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-orange-400 rounded-full"></div>
                <span className="text-gray-300">Contract Deploy</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                <span className="text-gray-300">Contract Call</span>
              </div>
            </div>
          </div>

          {/* Gas Tracker */}
          <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
            <h3 className="text-lg font-bold mb-4 text-purple-400">Gas Tracker</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-gray-400">Base Fee:</span>
                <span className="text-white font-mono">12 gwei</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Priority Fee:</span>
                <span className="text-yellow-400 font-mono">2 gwei</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Average Gas:</span>
                <span className="text-white font-mono">21,000</span>
              </div>
            </div>
          </div>
        </div>

        {/* Transaction Spectrum - Main Feature */}
        <div>
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold text-blue-400">Live Transaction Flow</h2>
            <div className="text-sm text-gray-400">
              Real-time visualization • Updates every 2 seconds
            </div>
          </div>
          
          <div className="flex justify-center">
            <TransactionSpectrum
              width={1000}
              height={400}
              animationSpeed={1.2}
              showTooltips={true}
              className=""
            />
          </div>
        </div>


          </div>
        </div>
      </div>
    </div>
  );
} 