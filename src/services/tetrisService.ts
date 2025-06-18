import { fetchLatestBlock } from './monadService';

interface TetrisBlockchainData {
  blockNumber: string;
  transactionCount: number;
  confirmationSpeed: number;
  gameSpeed: number;
  networkActivity: 'low' | 'medium' | 'high';
}

export const getTetrisGameSettings = async (): Promise<TetrisBlockchainData> => {
  try {
    const latestBlock = await fetchLatestBlock();
    const transactionCount = latestBlock?.transactions?.length || 0;
    
    // Calculate network activity based on transaction count
    let networkActivity: 'low' | 'medium' | 'high' = 'low';
    let confirmationSpeed = 1000; // Default confirmation line speed (ms)
    let gameSpeed = 1000; // Default piece drop speed (ms)
    
    if (transactionCount > 50) {
      networkActivity = 'high';
      confirmationSpeed = 300; // Faster confirmation line
      gameSpeed = 400; // Faster piece drops
    } else if (transactionCount > 20) {
      networkActivity = 'medium';
      confirmationSpeed = 600;
      gameSpeed = 700;
    }
    
    return {
      blockNumber: latestBlock?.number ? parseInt(latestBlock.number, 16).toString() : '0',
      transactionCount,
      confirmationSpeed,
      gameSpeed,
      networkActivity,
    };
  } catch (error) {
    console.error('Error fetching blockchain data for tetris:', error);
    return {
      blockNumber: '0',
      transactionCount: 0,
      confirmationSpeed: 1000,
      gameSpeed: 1000,
      networkActivity: 'low',
    };
  }
};

export const generateBlockHash = (blockNumber?: string): string => {
  // Generate a pseudo-hash based on block number or random
  const base = blockNumber || Math.floor(Math.random() * 1000000).toString();
  return '0x' + [...base].map(char => 
    Math.random().toString(16).substr(2, 1)
  ).join('').padEnd(8, '0').slice(0, 8);
};

export const calculateDifficulty = (transactionCount: number): number => {
  // Simulate network difficulty based on transaction volume
  return Math.max(1, Math.floor(transactionCount / 10));
};

export const getConfirmationRequirement = (difficulty: number): number => {
  // Number of confirmations needed (affects how high the confirmation line needs to reach)
  return Math.min(10, Math.max(3, difficulty));
}; 