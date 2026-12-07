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

export interface Transaction {
  hash?: string;
  from?: string;
  to?: string;
  value: string;
  gas: string;
  input: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
}

export interface Block {
  hash: string;
  number: string;
  transactions: Transaction[];
  uncles: string[];
}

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
  others: CategoryData; // renamed from bridge
}

let currentBlockNumber: number | null = null;
let isLatestBlock: boolean = false;

const MONAD_RPC_URL = 'https://monad-testnet.rpc.hypersync.xyz';

interface JsonRpcResponse<T> {
  jsonrpc: '2.0';
  id: number;
  result?: T | null;
  error?: { code: number; message: string };
}

// Single entry point for JSON-RPC calls so HTTP failures and RPC-level
// errors are reported as what they are instead of as missing data.
async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(MONAD_RPC_URL, {
    method: 'POST',
    headers: {
      'accept': 'application/json',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ id: 0, jsonrpc: '2.0', method, params }),
  });

  if (!response.ok) {
    throw new Error(`RPC ${method} failed with HTTP ${response.status}`);
  }

  const data: JsonRpcResponse<T> = await response.json();
  if (data.error) {
    throw new Error(`RPC ${method} error ${data.error.code}: ${data.error.message}`);
  }
  if (data.result === undefined || data.result === null) {
    throw new Error('No block data found');
  }
  return data.result;
}

export async function getBlockByNumber(blockNumber: number): Promise<Block> {
  try {
    const hexBlockNumber = '0x' + blockNumber.toString(16);
    return await rpcCall<Block>('eth_getBlockByNumber', [hexBlockNumber, true]);
  } catch (error) {
    console.error('Error fetching block data:', error);
    throw error;
  }
}

export async function fetchLatestBlock(): Promise<Block> {
  try {
    const block = await rpcCall<Block>('eth_getBlockByNumber', ['latest', true]);

    // Initialize currentBlockNumber if not set
    if (currentBlockNumber === null) {
      currentBlockNumber = parseInt(block.number, 16);
      isLatestBlock = true;
    }

    return block;
  } catch (error) {
    console.error('Error fetching block data:', error);
    throw error;
  }
}

export async function getNextBlock(): Promise<Block | null> {
  try {
    // First check if we're already at the latest block
    if (isLatestBlock) {
      const latestBlock = await fetchLatestBlock();
      const latestBlockNumber = parseInt(latestBlock.number, 16);
      
      if (currentBlockNumber && latestBlockNumber > currentBlockNumber) {
        isLatestBlock = false;
      } else {
        // Even if we're at the latest block, return it
        return latestBlock;
      }
    }

    // Get the next block
    if (currentBlockNumber !== null) {
      const nextBlockNumber = currentBlockNumber + 1;
      const nextBlock = await getBlockByNumber(nextBlockNumber);
      
      if (nextBlock) {
        currentBlockNumber = nextBlockNumber;
        return nextBlock;
      }
      
      // If we couldn't get the next block, we're at the latest
      isLatestBlock = true;
      // Return the latest block instead of null
      return await fetchLatestBlock();
    } else {
      // If currentBlockNumber is null, initialize with latest block
      const latestBlock = await fetchLatestBlock();
      currentBlockNumber = parseInt(latestBlock.number, 16);
      isLatestBlock = true;
      return latestBlock;
    }
  } catch (error) {
    console.error('Error getting next block:', error);
    // On error, try to get the latest block
    try {
      return await fetchLatestBlock();
    } catch (e) {
      console.error('Failed to get latest block after error:', e);
      return null;
    }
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

// Helper function to calculate average value
function calculateAverageValue(transactions: Transaction[]): number {
  if (transactions.length === 0) return 0;
  const total = transactions.reduce((sum, tx) => {
    const value = hexToNumber(tx.value);
    const maxFeePerGas = tx.maxFeePerGas ? hexToNumber(tx.maxFeePerGas) : 0;
    const maxPriorityFeePerGas = tx.maxPriorityFeePerGas ? hexToNumber(tx.maxPriorityFeePerGas) : 0;
    return sum + value + maxFeePerGas + maxPriorityFeePerGas;
  }, 0);
  return total / transactions.length / 1e18; // Convert to ETH
}

// Common function signatures in hex
const FUNCTION_SIGNATURES: { [key: string]: string } = {
  '0x38ed1739': 'swapExactTokensForTokens',
  '0x7ff36ab5': 'swapExactETHForTokens',
  '0x18cbafe5': 'swapExactTokensForETH',
  '0xfb3bdb41': 'swapETHForExactTokens',
  '0x8803dbee': 'swapTokensForExactTokens',
  '0xa9059cbb': 'transfer',
  '0x23b872dd': 'transferFrom',
  '0x095ea7b3': 'approve',
  '0x42842e0e': 'safeTransferFrom',
  '0xb88d4fde': 'safeTransferFrom',  // ERC721
  '0xf242432a': 'safeTransferFrom',  // ERC1155
  '0x2eb2c2d6': 'safeBatchTransferFrom',
  '0xa22cb465': 'setApprovalForAll',
  '0x45977d03': 'mint',
  '0x6a627842': 'mint',
  '0x40c10f19': 'mint',
  '0x4e6ec247': 'stake',
  '0xa694fc3a': 'stake',
  '0xadc9772e': 'stake',
  '0x00f714ce': 'bridge',
  '0x0619e422': 'bridge',
};

// Helper function to get function signature from input data
function getFunctionSignature(input: string): string | null {
  if (!input || input.length < 10) return null;
  return input.slice(0, 10).toLowerCase(); // First 4 bytes + '0x'
}

// Enhanced transaction categorization
export function categorizeTransactions(transactions: Transaction[]): Categories {
  const categories: Categories = {
    others: { count: 0, transactions: [], averageValue: 0 },
    nft: { count: 0, transactions: [], averageValue: 0 },
    swap: { count: 0, transactions: [], averageValue: 0 },
    stake: { count: 0, transactions: [], averageValue: 0 },
    transfer: { count: 0, transactions: [], averageValue: 0 },
  };

  transactions.forEach(tx => {
    const value = hexToNumber(tx.value);
    const signature = getFunctionSignature(tx.input);
    let category: keyof Categories = 'others'; // default category

    if (signature) {
      const functionName = FUNCTION_SIGNATURES[signature];
      
      if (functionName) {
        if (functionName.includes('swap')) {
          category = 'swap';
        } else if (functionName.includes('transfer') || functionName.includes('approve')) {
          category = 'transfer';
        } else if (functionName.includes('mint') || functionName.includes('safeTransfer')) {
          category = 'nft';
        } else if (functionName.includes('stake')) {
          category = 'stake';
        } else if (functionName.includes('bridge')) {
          category = 'others';
        }
      }
    } else {
      // Fallback categorization if no function signature is found
      if (value > 0) {
        category = 'transfer';
      } else if (!tx.to) {
        category = 'stake';
      }
    }

    // Add function signature to transaction for display
    const enhancedTx = {
      ...tx,
      functionName: signature ? FUNCTION_SIGNATURES[signature] || 'Unknown Function' : 'Simple Transfer'
    };

    categories[category].count++;
    categories[category].transactions.push(enhancedTx);
  });

  // Calculate average values
  Object.values(categories).forEach(category => {
    category.averageValue = calculateAverageValue(category.transactions);
  });

  return categories;
} 