'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { getNextBlock, categorizeTransactions } from '@/services/monadService';

// Transaction types and their colors - mapped to monad service categories
export const TRANSACTION_TYPES = {
  transfer: '#28f1ff',    // Cyan - matches monad page
  nft: '#f92962',         // Pink - matches monad page  
  swap: '#db2bff',        // Purple - matches monad page
  others: '#7e39d1',      // Purple - matches monad page
} as const;

export type TransactionType = keyof typeof TRANSACTION_TYPES;

export interface Transaction {
  hash?: string;
  from?: string;
  to?: string;
  value: string;
  gas: string;
  input: string;
  type: TransactionType;
  timestamp: number;
  isHighValue?: boolean;
}

interface Block {
  id: string;
  transactions: Transaction[];
  timestamp: number;
  yPosition: number;
  type: TransactionType;
  isHighValue: boolean;
}

interface TransactionSpectrumProps {
  width?: number;
  height?: number;
  className?: string;
  animationSpeed?: number;
  showTooltips?: boolean;
  onTransactionClick?: (transaction: Transaction) => void;
}

const TransactionSpectrum: React.FC<TransactionSpectrumProps> = ({
  width = 800,
  height = 1200,
  className = '',
  animationSpeed = 1,
  showTooltips = true,
  onTransactionClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | undefined>(undefined);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [hoveredBlock, setHoveredBlock] = useState<Block | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  
  // Lane configuration - make columns closer together
  const numLanes = Object.keys(TRANSACTION_TYPES).length;
  const laneWidth = Math.min(120, width / numLanes); // Max 120px per lane, closer columns
  const totalLaneWidth = laneWidth * numLanes;
  const leftPadding = (width - totalLaneWidth) / 2; // Center the lanes
  const lanes = Object.keys(TRANSACTION_TYPES) as TransactionType[];

  // Convert monad service transaction to our format
  const convertTransaction = useCallback((tx: any, type: TransactionType): Transaction => {
    const value = parseInt(tx.value || '0', 16);
    const isHighValue = value > 1000000000000000000; // > 1 MON
    
    return {
      hash: tx.hash,
      from: tx.from,
      to: tx.to,
      value: tx.value || '0',
      gas: tx.gas || '0',
      input: tx.input || '0x',
      type,
      timestamp: Date.now(),
      isHighValue,
    };
  }, []);

  // Generate a block from categorized data
  const generateBlockFromCategories = useCallback((categories: any, blockHash: string): Block[] => {
    const blocks: Block[] = [];
    
    Object.entries(categories).forEach(([categoryName, categoryData]: [string, any]) => {
      if (categoryData.count > 0) {
        const transactions = categoryData.transactions.slice(0, 10).map((tx: any) => 
          convertTransaction(tx, categoryName as TransactionType)
        );
        
        if (transactions.length > 0) {
          blocks.push({
            id: `${blockHash}_${categoryName}`,
            transactions,
            timestamp: Date.now(),
            yPosition: height + Math.random() * 50, // Start from bottom of screen
            type: categoryName as TransactionType,
            isHighValue: transactions.some(tx => tx.isHighValue),
          });
        }
      }
    });
    
    return blocks;
  }, [height, convertTransaction]);

    // Separate data fetching from animation
  const [latestBlockHash, setLatestBlockHash] = useState<string>('');
  
  // Data fetching effect (separate from animation)
  useEffect(() => {
    let isSubscribed = true;

    const fetchData = async () => {
      try {
        const nextBlock = await getNextBlock();
        
        if (nextBlock && isSubscribed && nextBlock.hash !== latestBlockHash) {
          const categories = categorizeTransactions(nextBlock.transactions);
          const newBlocks = generateBlockFromCategories(categories, nextBlock.hash);
          
          // Add new blocks to existing blocks
          setBlocks(prev => [...prev, ...newBlocks]);
          setLatestBlockHash(nextBlock.hash);
        }
      } catch (error: unknown) {
        console.error('Error fetching block data:', error);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 2000); // Fetch every 2 seconds (less frequent)

    return () => {
      isSubscribed = false;
      clearInterval(interval);
    };
  }, [latestBlockHash, generateBlockFromCategories]);

  // Animation loop (separate from data fetching)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = width;
    canvas.height = height;

    const drawFrame = () => {
      // Clear canvas (no background)
      ctx.clearRect(0, 0, width, height);



      // Draw blocks
      blocks.forEach((block) => {
        const laneIndex = lanes.indexOf(block.type);
        const x = leftPadding + laneIndex * laneWidth;
        const baseBlockHeight = Math.max(60, block.transactions.length * 12); // Base height
        
        // Calculate number of lines based on transaction count - more lines for visual density
        const txCount = block.transactions.length;
        let numLines = 1;
        let lineWidths = [24]; // Default single line width (wider)
        let lineHeights = [baseBlockHeight]; // Default single line height
        
        if (txCount > 20) {
          numLines = 5; // More lines for high activity
          lineWidths = [20, 16, 12, 10, 8]; // Multiple lines with varying widths
          lineHeights = [baseBlockHeight, baseBlockHeight * 0.8, baseBlockHeight * 0.6, baseBlockHeight * 0.4, baseBlockHeight * 0.3];
        } else if (txCount > 15) {
          numLines = 4;
          lineWidths = [18, 14, 12, 8]; // Four lines for better visual
          lineHeights = [baseBlockHeight, baseBlockHeight * 0.75, baseBlockHeight * 0.5, baseBlockHeight * 0.35];
        } else if (txCount > 8) {
          numLines = 3;
          lineWidths = [20, 16, 12]; // Three lines of different sizes
          lineHeights = [baseBlockHeight, baseBlockHeight * 0.7, baseBlockHeight * 0.4];
        } else if (txCount > 3) {
          numLines = 2;
          lineWidths = [22, 18]; // Two lines for medium activity
          lineHeights = [baseBlockHeight, baseBlockHeight * 0.65];
        }
        
        // Block color
        let color = TRANSACTION_TYPES[block.type];
        
        // Add shine effect to all blocks
        const shineIntensity = Math.sin(Date.now() * 0.005 + block.yPosition * 0.01) * 0.3 + 0.7;
        ctx.shadowColor = color;
        ctx.shadowBlur = 15 * shineIntensity;
        
        // Extra glow for high value blocks
        if (block.isHighValue) {
          const pulseIntensity = Math.sin(Date.now() * 0.01) * 0.5 + 1;
          ctx.shadowBlur = 25 * pulseIntensity;
        }

        // Draw multiple lines with gaps - enhanced spacing for more lines
        const gapSize = numLines > 3 ? 3 : 2; // Larger gaps for more lines
        const totalGaps = (numLines - 1) * gapSize;
        const totalLineWidth = lineWidths.reduce((sum, width) => sum + width, 0);
        const totalWidth = totalLineWidth + totalGaps;
        const startX = x + (laneWidth - totalWidth) / 2; // Center all lines
        
        let currentX = startX;
        lineWidths.forEach((lineWidth, lineIndex) => {
          const lineHeight = lineHeights[lineIndex];
          
          // Draw the main block as a flat line with enhanced glow - made more transparent
          ctx.globalAlpha = 0.4; // Increased transparency (was default 1.0)
          ctx.fillStyle = color;
          ctx.fillRect(currentX, block.yPosition, lineWidth, lineHeight);

          // Draw transaction tick marks (smaller and more subtle) - enhanced for more lines
          ctx.globalAlpha = 0.2; // More transparent for tick marks
          ctx.fillStyle = '#FFFFFF'; // Remove alpha from color since we're using globalAlpha
          const ticksPerLine = Math.ceil(block.transactions.length / numLines);
          const startTick = lineIndex * ticksPerLine;
          const endTick = Math.min(startTick + ticksPerLine, block.transactions.length);
          
          for (let i = startTick; i < endTick; i++) {
            const tickY = block.yPosition + (i * 2) + 2;
            ctx.fillRect(currentX + 1, tickY, lineWidth - 2, 1);
          }
          
          currentX += lineWidth + gapSize; // Move to next line position with dynamic gap
        });

        // Reset alpha and shadow
        ctx.globalAlpha = 1.0;
        ctx.shadowBlur = 0;
      });

      // No lane labels
    };

    const animate = () => {
      // Update block positions and filter out off-screen blocks
      setBlocks(prev => prev
        .map(block => ({
          ...block,
          yPosition: block.yPosition - (3.5 * animationSpeed), // Increased speed from 1.2 to 3.5 for much faster movement
        }))
        .filter(block => block.yPosition > -200) // Remove off-screen blocks at top
      );

      // Draw the frame
      drawFrame();

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [width, height, animationSpeed, lanes, laneWidth, blocks]);

  // Handle mouse events for tooltips
  const handleMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!showTooltips) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    setMousePosition({ x: event.clientX, y: event.clientY });

    // Find hovered block
    const hoveredBlock = blocks.find(block => {
      const laneIndex = lanes.indexOf(block.type);
      const blockX = leftPadding + laneIndex * laneWidth;
      const baseBlockHeight = Math.max(60, block.transactions.length * 12);
      
      return x >= blockX + 10 && 
             x <= blockX + laneWidth - 10 && 
             y >= block.yPosition && 
             y <= block.yPosition + baseBlockHeight;
    });

    setHoveredBlock(hoveredBlock || null);
  };

  const handleMouseLeave = () => {
    setHoveredBlock(null);
  };

  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onTransactionClick || !hoveredBlock) return;
    
    // Click on the first transaction in the hovered block
    onTransactionClick(hoveredBlock.transactions[0]);
  };

  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        className="cursor-pointer"
      />
      
      {/* Tooltip */}
      {showTooltips && hoveredBlock && (
        <div
          className="absolute z-10 bg-gray-900 text-white p-3 rounded-lg shadow-lg pointer-events-none"
          style={{
            left: mousePosition.x + 10,
            top: mousePosition.y - 10,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="text-sm font-mono">
            <div className="font-bold text-blue-400">Block #{hoveredBlock.id.slice(-8)}</div>
            <div>Type: <span style={{ color: TRANSACTION_TYPES[hoveredBlock.type] }}>{hoveredBlock.type}</span></div>
            <div>Transactions: {hoveredBlock.transactions.length}</div>
            <div>Timestamp: {new Date(hoveredBlock.timestamp).toLocaleTimeString()}</div>
            {hoveredBlock.isHighValue && (
              <div className="text-yellow-400 font-bold">⚡ High Value</div>
            )}
            {hoveredBlock.transactions[0] && (
              <div className="mt-2 pt-2 border-t border-gray-600">
                <div className="text-xs text-gray-300">Sample TX:</div>
                <div className="text-xs text-green-400">{hoveredBlock.transactions[0].hash?.slice(0, 10)}...</div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};

export default TransactionSpectrum; 