'use client';

import { useEffect, useState } from 'react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { TooltipItem } from 'chart.js';
import { categorizeTransactions, getNextBlock, Transaction } from '@/services/monadService';
import Navbar from '@/components/Navbar';

ChartJS.register(ArcElement, Tooltip, Legend);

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

export default function CircleVisualization() {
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

  // Calculate percentages for progress bars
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

  const chartData = {
    labels: ['Transfer', 'NFT', 'Swap', 'Others'],
    datasets: [
      {
        data: [
          displayData.categories.transfer.count,
          displayData.categories.nft.count,
          displayData.categories.swap.count,
          displayData.categories.others.count,
        ],
        backgroundColor: [
          'rgba(147, 51, 234, 0.8)',  // Purple
          'rgba(59, 130, 246, 0.8)',  // Blue
          'rgba(236, 72, 153, 0.8)',  // Pink
          'rgba(16, 185, 129, 0.8)',  // Green
        ],
        borderColor: [
          'rgba(147, 51, 234, 1)',    // Purple
          'rgba(59, 130, 246, 1)',    // Blue
          'rgba(236, 72, 153, 1)',    // Pink
          'rgba(16, 185, 129, 1)',    // Green
        ],
        borderWidth: 1,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'right' as const,
        labels: {
          color: '#FFFFFF',
          font: {
            family: 'var(--font-geist-mono)',
          },
        },
      },
      tooltip: {
        callbacks: {
          label: function(tooltipItem: TooltipItem<'doughnut'>) {
            const label = tooltipItem.label || '';
            const value = tooltipItem.raw as number || 0;
            const total = tooltipItem.dataset.data.reduce((a: number, b: number) => a + b, 0);
            const percentage = ((value / total) * 100).toFixed(1);
            return `${label}: ${value} (${percentage}%)`;
          }
        }
      }
    },
  };

  return (
    <main className="min-h-screen p-12 bg-black overflow-hidden flex">
      <Navbar />

      {/* Progress Bars Section */}
      <div className="w-64 flex flex-col gap-6 mr-8 text-white mt-16">
        <h3 className="text-xl font-bold mb-4">Transaction Types</h3>
        
        {/* Transfer Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">Transfer</span>
            <span className="font-mono transition-all duration-300">{displayData.categories.transfer.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-purple-600 to-purple-900 transition-all duration-500"
              style={{ width: `${percentages.transfer}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono transition-all duration-300">
            Avg: {displayData.categories.transfer.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* NFT Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">NFT</span>
            <span className="font-mono">{displayData.categories.nft.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-blue-800 transition-all duration-500"
              style={{ width: `${percentages.nft}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Avg: {displayData.categories.nft.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* Others Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">Others</span>
            <span className="font-mono">{displayData.categories.others.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-green-500 to-green-800 transition-all duration-500"
                              style={{ width: `${percentages.others}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
                          Avg: {displayData.categories.others.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* Swap Progress Bar */}
        <div className="flex flex-col">
          <div className="flex justify-between mb-2">
            <span className="font-mono">Swap</span>
            <span className="font-mono">{displayData.categories.swap.count}</span>
          </div>
          <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-pink-500 to-pink-800 transition-all duration-500"
              style={{ width: `${percentages.swap}%` }}
            />
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Avg: {displayData.categories.swap.averageValue.toFixed(4)} Monad
          </div>
        </div>

        {/* Total Transactions */}
        <div className="mt-4 pt-4 border-t border-gray-700">
          <div className="flex justify-between">
            <span className="font-mono">Total</span>
            <span className="font-mono">{displayData.total}</span>
          </div>
          <div className="text-xs text-purple-400 mt-1 font-mono">
            Overall Avg: {(
              (displayData.categories.transfer.averageValue * displayData.categories.transfer.count +
               displayData.categories.nft.averageValue * displayData.categories.nft.count +
                                displayData.categories.others.averageValue * displayData.categories.others.count +
               displayData.categories.swap.averageValue * displayData.categories.swap.count) /
              (displayData.total || 1)
            ).toFixed(4)} Monad
          </div>
        </div>
      </div>

      {/* Main Visualization */}
      <div className="flex-1">
        <h1 className="text-4xl font-bold mb-16 text-center text-white mt-16">
          Transaction Distribution
        </h1>
        
        <div className="text-center text-white mb-8 space-y-2">
          <div className="font-mono transition-all duration-300">
            Latest Block: {displayData.blockHash || 'Loading...'}
          </div>
          <div className="font-mono text-purple-400 transition-all duration-300">
            Block Number: {displayData.blockNumber || 'Loading...'}
          </div>
          <div className="font-mono text-purple-400 transition-all duration-300">
            Total Transactions: {displayData.total}
          </div>
        </div>

        <div className="flex justify-center items-center">
          <div className="w-[600px] h-[600px]">
            <Doughnut data={chartData} options={chartOptions} />
          </div>
        </div>
      </div>
    </main>
  );
} 