// interface Transaction {
//   type: string;
//   chainId: string;
//   nonce: string;
//   gasPrice: string;
//   gas: string;
//   to: string;
//   value: string;
//   hash?: string;
//   from?: string;
//   // Add other fields as needed
// }

export interface Block {
  hash: string;
  number: string;
  transactions: any[];
  uncles: string[];
}

interface CategoryData {
  count: number;
  transactions: any[];
  averageValue: number;
}

interface Categories {
  nft: CategoryData;
  transfer: CategoryData;
  swap: CategoryData;
  stake: CategoryData;
  bridge: CategoryData;
}

export async function fetchLatestBlock(): Promise<Block> {
  try {
    const response = await fetch('https://eth.rpc.hypersync.xyz', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        id: 0,
        jsonrpc: '2.0',
        method: 'eth_getBlockByNumber',
        params: ['latest', true],
      }),
    });

    const data = await response.json();
    return data.result;
  } catch (error) {
    console.error('Error fetching block data:', error);
    throw error;
  }
}

// Helper function to convert hex to number safely
function hexToNumber(hex: string): number {
  try {
    return parseInt(hex, 16);
  } catch {
    return 0;
  }
}

// Helper function to format transaction details
function formatValue(value: string): string {
  const num = hexToNumber(value);
  return (num / 1e18).toFixed(4) + ' ETH';
}

// Helper function to calculate average value
function calculateAverageValue(transactions: any[]): number {
  if (transactions.length === 0) return 0;
  const total = transactions.reduce((sum, tx) => {
    const value = hexToNumber(tx.value);
    const maxFeePerGas = hexToNumber(tx.maxFeePerGas);
    const maxPriorityFeePerGas = hexToNumber(tx.maxPriorityFeePerGas);
    return sum + value + maxFeePerGas + maxPriorityFeePerGas;
  }, 0);
  return total / transactions.length / 1e18; // Convert to ETH
}

export function categorizeTransactions(transactions: any[]): Categories {
  const categories: Categories = {
    bridge: { count: 0, transactions: [], averageValue: 0 },
    nft: { count: 0, transactions: [], averageValue: 0 },
    swap: { count: 0, transactions: [], averageValue: 0 },
    stake: { count: 0, transactions: [], averageValue: 0 },
    transfer: { count: 0, transactions: [], averageValue: 0 },
  };

  transactions.forEach(tx => {
    const value = hexToNumber(tx.value);
    const gasLimit = hexToNumber(tx.gas);
    
    // Simple categorization based on transaction properties
    if (tx.to === '0x4267f317adee7c6478a5ee92985c2bd5d855e274') {
      categories.nft.count++;
      categories.nft.transactions.push(tx);
    } else if (value > 0) {
      categories.transfer.count++;
      categories.transfer.transactions.push(tx);
    } else if (gasLimit > 0x50000) {
      categories.swap.count++;
      categories.swap.transactions.push(tx);
    } else if (!tx.to) {
      categories.stake.count++;
      categories.stake.transactions.push(tx);
    } else {
      categories.bridge.count++;
      categories.bridge.transactions.push(tx);
    }
  });

  // Calculate average values for each category
  categories.nft.averageValue = calculateAverageValue(categories.nft.transactions);
  categories.transfer.averageValue = calculateAverageValue(categories.transfer.transactions);
  categories.swap.averageValue = calculateAverageValue(categories.swap.transactions);
  categories.stake.averageValue = calculateAverageValue(categories.stake.transactions);
  categories.bridge.averageValue = calculateAverageValue(categories.bridge.transactions);

  return categories;
} 