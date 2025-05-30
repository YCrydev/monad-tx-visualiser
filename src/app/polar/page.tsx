'use client';

import { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  ArcElement, // Added for PolarArea
  TooltipItem,
} from 'chart.js';
import { PolarArea } from 'react-chartjs-2'; // Changed from Radar
import { fetchLatestBlock, categorizeTransactions, getNextBlock, Transaction } from '@/services/monadService';
import Navbar from '@/components/Navbar';

// Register ChartJS components
ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  ArcElement // Added for PolarArea
);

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
  bridge: CategoryData;
}

export default function PolarAreaView() { // Changed from RadarView
  const [txCategories, setTxCategories] = useState<Categories>({
    nft: { count: 0, transactions: [], averageValue: 0 },
    transfer: { count: 0, transactions: [], averageValue: 0 },
    swap: { count: 0, transactions: [], averageValue: 0 },
    stake: { count: 0, transactions: [], averageValue: 0 },
    bridge: { count: 0, transactions: [], averageValue: 0 },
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

          if (nextBlock.hash !== latestBlockHash || !latestBlockHash) {
            setTxCategories(newCategories);
            setLatestBlockHash(nextBlock.hash);
            setBlockNumber(newBlockNumber);
            setTotalTransactions(newTotal);
          }
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        try {
          const latestBlock = await fetchLatestBlock();
          if (latestBlock && isSubscribed) {
            const newCategories = categorizeTransactions(latestBlock.transactions);
            const newBlockNumber = latestBlock.number ? parseInt(latestBlock.number, 16).toString() : '';
            const newTotal = Object.values(newCategories).reduce(
              (sum, category) => sum + category.count,
              0
            );
            setTxCategories(newCategories);
            setLatestBlockHash(latestBlock.hash);
            setBlockNumber(newBlockNumber);
            setTotalTransactions(newTotal);
          }
        } catch (e) {
          console.error('Failed to fetch latest block:', e);
        }
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 50);

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [latestBlockHash]);

  // Calculate percentages for progress bars
  const calculatePercentages = () => {
    const total = Object.values(txCategories).reduce(
      (sum, category) => sum + category.count,
      0
    );
    
    return {
      transfer: (txCategories.transfer.count / total) * 100 || 0,
      nft: (txCategories.nft.count / total) * 100 || 0,
      other: (txCategories.bridge.count / total) * 100 || 0, // Assuming bridge is 'other'
      swap: (txCategories.swap.count / total) * 100 || 0
    };
  };

  const percentages = calculatePercentages();

  const chartData = {
    labels: ['Transfer', 'NFT', 'Swap', 'Other', 'Stake'],
    datasets: [
      {
        label: 'Transaction Count',
        data: [
          txCategories.transfer.count,
          txCategories.nft.count,
          txCategories.swap.count,
          txCategories.bridge.count, // 'Other' category corresponds to 'bridge'
          txCategories.stake.count,
        ],
        backgroundColor: [ // Array of colors for PolarArea
          'rgba(131, 110, 249, 0.5)',
          'rgba(249, 110, 131, 0.5)',
          'rgba(110, 249, 131, 0.5)',
          'rgba(249, 200, 110, 0.5)',
          'rgba(110, 131, 249, 0.5)',
        ],
        borderColor: [ // Array of border colors
          'rgba(131, 110, 249, 1)',
          'rgba(249, 110, 131, 1)',
          'rgba(110, 249, 131, 1)',
          'rgba(249, 200, 110, 1)',
          'rgba(110, 131, 249, 1)',
        ],
        borderWidth: 1,
      },
    ],
  };
  
  const allDataValues = chartData.datasets[0]?.data.filter(v => typeof v === 'number' && isFinite(v));
  let currentMaxData = 0;
  if (allDataValues.length > 0) {
    currentMaxData = Math.max(0, ...allDataValues);
  }
  const R_AXIS_MINIMUM = 0.05;
  const calculatedSuggestedMax = Math.max(R_AXIS_MINIMUM * 5, currentMaxData) * 1.2;


  const chartOptions = {
    scales: {
      r: {
        angleLines: {
          color: 'rgba(131, 110, 249, 0.2)',
        },
        grid: {
          color: 'rgba(131, 110, 249, 0.2)',
        },
        pointLabels: {
          color: '#FFFFFF',
          font: {
            family: 'monospace',
            size: 10,
          },
        },
        min: R_AXIS_MINIMUM, 
        ticks: {
          color: '#FFFFFF',
          backdropColor: 'transparent',
          suggestedMax: calculatedSuggestedMax,
        },
      },
    },
    plugins: {
      legend: {
        position: 'top' as const, // Standard legend position
        labels: {
          color: '#FFFFFF',
          font: {
            family: 'monospace',
          },
        },
      },
      tooltip: {
        callbacks: {
          label: function(context: TooltipItem<'polarArea'>) {
            let label = context.dataset.label || '';
            if (label) {
              label += ': ';
            }
            if (context.parsed.r !== null) {
              label += context.parsed.r;
            }
            return label;
          }
        }
      }
    },
    maintainAspectRatio: false,
    layout: {
      padding: {
        top: 10,
        bottom: 10,
        left: 10,
        right: 10,
      }
    }
  };

  return (
    <main className="min-h-screen p-12 bg-black text-white">
      <Navbar />
      
      <div className="mt-16 container mx-auto">
        <h1 className="text-4xl font-bold mb-8 text-center">
          Monad Transaction Polar Area View 
        </h1>
        
        <div className="text-center mb-8 space-y-2 font-mono">
          <div>Latest Block: {latestBlockHash || 'Loading...'}</div>
          <div className="text-purple-400">Block Number: {blockNumber || 'Loading...'}</div>
          <div className="text-purple-400">Total Transactions: {totalTransactions}</div>
        </div>

        <div className="flex gap-8">
          {/* Progress Bars Section */}
          <div className="w-64 flex flex-col gap-6">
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
              <div className="text-xs text-purple-400 mt-1 font-mono">
                Avg: {txCategories.transfer.averageValue.toFixed(4)} Monad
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
              <div className="text-xs text-purple-400 mt-1 font-mono">
                Avg: {txCategories.nft.averageValue.toFixed(4)} Monad
              </div>
            </div>

            {/* Other Progress Bar */}
            <div className="flex flex-col">
              <div className="flex justify-between mb-2">
                <span className="font-mono">Other</span>
                <span className="font-mono">{txCategories.bridge.count}</span>
              </div>
              <div className="h-4 bg-gray-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-[#836EF9] to-[#200052] transition-all duration-500"
                  style={{ width: `${percentages.other}%` }}
                />
              </div>
              <div className="text-xs text-purple-400 mt-1 font-mono">
                Avg: {txCategories.bridge.averageValue.toFixed(4)} Monad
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
              <div className="text-xs text-purple-400 mt-1 font-mono">
                Avg: {txCategories.swap.averageValue.toFixed(4)} Monad
              </div>
            </div>
            
            {/* Stake Progress Bar - Add if you want to visualize this category too */}
            {/* <div className="flex flex-col"> ... </div> */}


            {/* Total Transactions */}
            <div className="mt-4 pt-4 border-t border-gray-700">
              <div className="flex justify-between">
                <span className="font-mono">Total</span>
                <span className="font-mono">{totalTransactions}</span>
              </div>
              <div className="text-xs text-purple-400 mt-1 font-mono">
                Overall Avg: {(
                  (txCategories.transfer.averageValue * txCategories.transfer.count +
                   txCategories.nft.averageValue * txCategories.nft.count +
                   txCategories.bridge.averageValue * txCategories.bridge.count + // Assuming bridge is 'other'
                   txCategories.swap.averageValue * txCategories.swap.count +
                   txCategories.stake.averageValue * txCategories.stake.count 
                  ) / (totalTransactions || 1)
                ).toFixed(4)} Monad
              </div>
            </div>
          </div>

          {/* Polar Area Chart */}
          <div className="flex-1 bg-black bg-opacity-50 p-8 rounded-lg border border-purple-900">
            <div className="h-[600px]">
              <PolarArea data={chartData} options={chartOptions} />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
} 