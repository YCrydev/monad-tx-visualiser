'use client';

import { useEffect, useRef, useState } from 'react';
import * as PIXI from 'pixi.js';
import { getNextBlock, Block as BlockchainBlock, Transaction, categorizeTransactions } from '@/services/monadService';

interface TetrisBlock {
  x: number;
  y: number;
  color: number;
  hash?: string;
  confirmed: boolean;
  transaction?: Transaction;
}

interface Tetromino {
  shape: number[][];
  x: number;
  y: number;
  color: number;
  hash: string;
  locked: boolean;
  targetX?: number;
  targetRotation?: number;
  autoPlay?: boolean;
  transaction: Transaction;
  category: string;
  startTime?: number;
  startY?: number;
  targetY?: number;
}

interface BillMonadAnimation {
  active: boolean;
  x: number;
  y: number;
  startTime: number;
  duration: number;
  sprite?: PIXI.Sprite | PIXI.Graphics;
}

// Tetromino shapes (classic pieces)
const TETROMINO_SHAPES = {
  I: [[1, 1, 1, 1]], // Line
  O: [[1, 1], [1, 1]], // Square
  T: [[0, 1, 0], [1, 1, 1]], // T-piece
  S: [[0, 1, 1], [1, 1, 0]], // S-piece
  Z: [[1, 1, 0], [0, 1, 1]], // Z-piece
  J: [[1, 0, 0], [1, 1, 1]], // J-piece
  L: [[0, 0, 1], [1, 1, 1]], // L-piece
};

// Colors for different transaction types
const TRANSACTION_COLORS = {
  transfer: 0x836EF9, // Purple
  nft: 0x00FF88, // Green
  swap: 0xFF6B6B, // Red
  stake: 0x4ECDC4, // Teal
  others: 0xFFE66D, // Yellow (renamed from bridge)
};

const BOARD_WIDTH = 10;
const BOARD_HEIGHT = 20;
const BLOCK_SIZE = 25;

export default function TxTetrisGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const appRef = useRef<PIXI.Application | null>(null);
  const gameRef = useRef({
    board: Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(null)),
    currentPiece: null as Tetromino | null,
    confirmationLine: 0,
    score: 0,
    level: 1,
    linesCleared: 0,
    gameSpeed: 1000,
    confirmationSpeed: 100,
    lastDrop: 0,
    lastConfirmation: 0,
    gameStarted: false,
    gamePaused: false,
    gameOver: false,
    currentBlock: null as BlockchainBlock | null,
    transactionQueue: [] as { transaction: Transaction; category: string }[],
    nextBlockTimeout: null as NodeJS.Timeout | null,
    lastBlockFetch: 0,
    billMonadAnimation: {
      active: false,
      x: 0,
      y: 0,
      startTime: 0,
      duration: 3000,
      sprite: null,
    } as BillMonadAnimation,
  });

  const [gameState, setGameState] = useState({
    score: 0,
    level: 1,
    linesCleared: 0,
    confirmationDepth: 0,
    currentBlock: null as BlockchainBlock | null,
    blockTransactions: [] as Transaction[],
  });

  const generateRandomHash = () => {
    return '0x' + Math.random().toString(16).substr(2, 8);
  };

  // Check if game over (blocks reached the top)
  const checkGameOver = (): boolean => {
    // Check if any blocks exist in the top rows (more sensitive detection)
    for (let y = 0; y < 4; y++) { // Check top 4 rows instead of 3
      for (let x = 0; x < BOARD_WIDTH; x++) {
        if (gameRef.current.board[y][x] !== null) {
          console.log(`🚨 Game Over detected! Block found at position (${x}, ${y})`);
          return true;
        }
      }
    }
    return false;
  };

  // Initialize Bill Monad animation
  const startBillMonadAnimation = async () => {
    if (!appRef.current) return;

    console.log('🎉 GAME OVER! Starting Bill Monad animation...');
    
    const game = gameRef.current;
    game.gameOver = true;
    // Don't pause the game - just stop normal gameplay while animation runs

    // Create Bill Monad sprite
    try {
      console.log('Loading Bill Monad GIF from /bill-monad.gif...');
      
            // Try different loading methods with better debugging
      let texture;
      const imagePaths = ['/bill-monad.gif', './bill-monad.gif', 'bill-monad.gif'];
      console.log('🔍 Attempting to load Bill Monad GIF from these paths:', imagePaths);
      
      try {
        // Method 1: Direct PIXI.Assets.load (correct path for Next.js public folder)
        console.log('🔄 Trying PIXI.Assets.load with /bill-monad.gif...');
        texture = await PIXI.Assets.load('/bill-monad.gif');
        
        if (texture && texture.source) {
          console.log('✅ Bill Monad texture loaded successfully with Assets.load!', {
            width: texture.width,
            height: texture.height,
            valid: texture.valid,
            source: texture.source
          });
        } else {
          throw new Error('Texture loaded but appears invalid');
        }
      } catch (assetsError) {
        console.log('❌ Assets.load failed:', assetsError);
        
        // Method 2: Try PIXI.Texture.from with different paths
        for (const path of imagePaths) {
          try {
            console.log(`🔄 Trying PIXI.Texture.from with ${path}...`);
            texture = PIXI.Texture.from(path);
            
            if (texture && texture.source) {
              console.log(`✅ Bill Monad texture loaded with Texture.from(${path})!`, {
                width: texture.width,
                height: texture.height,
                valid: texture.valid
              });
              break;
            }
          } catch (textureError) {
            console.log(`❌ Texture.from(${path}) failed:`, textureError);
          }
        }
      }
      
      if (!texture) {
        throw new Error('Failed to load texture with both methods');
      }
      
      const sprite = new PIXI.Sprite(texture);
      
      // Make the sprite larger and more visible
      const spriteSize = Math.min(BOARD_WIDTH * BLOCK_SIZE * 0.6, 150); // Bigger size
      sprite.width = spriteSize;
      sprite.height = spriteSize;
      
      // Position at the top center, but make sure it's visible
      sprite.x = (BOARD_WIDTH * BLOCK_SIZE - sprite.width) / 2;
      sprite.y = -spriteSize * 0.5; // Start partially visible
      
      // Make sure sprite is visible and on top
      sprite.zIndex = 1000;
      sprite.alpha = 1.0;
      
      console.log('📍 Bill Monad positioned at:', { x: sprite.x, y: sprite.y, width: sprite.width, height: sprite.height });
      
              // Store sprite reference
        game.billMonadAnimation = {
          active: true,
          x: sprite.x,
          y: sprite.y,
          startTime: Date.now(),
          duration: 2000, // Shorter animation - 2 seconds
          sprite: sprite,
        };

      // Add to stage with high z-index
      appRef.current.stage.addChild(sprite);
      appRef.current.stage.sortChildren();
      
      console.log('🎭 Bill Monad sprite added to stage!');
      
    } catch (error) {
      console.error('❌ Failed to load Bill Monad GIF:', error);
      console.log('🎨 Creating fallback animation with colorful graphics...');
      
      // Create a more vibrant fallback animation
      const fallbackSprite = new PIXI.Graphics();
      
      // Create a more eye-catching design
      fallbackSprite.beginFill(0xFF6B6B, 1); // Red background
      fallbackSprite.drawRoundedRect(0, 0, 120, 120, 15);
      fallbackSprite.endFill();
      
      // Add border
      fallbackSprite.lineStyle(4, 0xFFFFFF, 1);
      fallbackSprite.drawRoundedRect(2, 2, 116, 116, 15);
      
      // Add colorful inner circle
      fallbackSprite.beginFill(0x00FF88, 1); // Green circle
      fallbackSprite.drawCircle(60, 60, 25);
      fallbackSprite.endFill();
      
      // Add text with better positioning
      const text = new PIXI.Text('BILL\nMONAD\nDANCE!', {
        fontFamily: 'Arial',
        fontSize: 14,
        fontWeight: 'bold',
        fill: 0xFFFFFF,
        align: 'center',
        stroke: { color: 0x000000, width: 2 },
      });
      text.anchor.set(0.5);
      text.x = 60;
      text.y = 60;
      fallbackSprite.addChild(text);
      
      // Position the fallback sprite
      fallbackSprite.x = (BOARD_WIDTH * BLOCK_SIZE - 120) / 2;
      fallbackSprite.y = -60; // Start partially visible
      fallbackSprite.zIndex = 1000;
      fallbackSprite.alpha = 1.0;
      fallbackSprite.visible = true;
      
      console.log('📍 Fallback sprite positioned at:', { x: fallbackSprite.x, y: fallbackSprite.y });
      
              game.billMonadAnimation = {
          active: true,
          x: fallbackSprite.x,
          y: fallbackSprite.y,
          startTime: Date.now(),
          duration: 2000, // Shorter fallback animation too
          sprite: fallbackSprite,
        };
      
      // Make sure to add it to the stage
      if (!appRef.current.stage.children.includes(fallbackSprite)) {
        appRef.current.stage.addChild(fallbackSprite);
        appRef.current.stage.sortChildren();
        console.log('✅ Fallback sprite added to stage successfully!');
      }
    }
  };

  // Update Bill Monad animation
  const updateBillMonadAnimation = () => {
    const animation = gameRef.current.billMonadAnimation;
    if (!animation.active || !animation.sprite) return;

    const now = Date.now();
    const elapsed = now - animation.startTime;
    const progress = Math.min(elapsed / animation.duration, 1);

    // Log animation progress every 500ms for debugging
    if (elapsed % 500 < 16) { // Roughly every 500ms (accounting for frame rate)
      console.log(`🎭 Animation progress: ${(progress * 100).toFixed(1)}%`, {
        elapsed,
        spritePosition: { x: animation.sprite.x, y: animation.sprite.y },
        spriteVisible: animation.sprite.visible,
        spriteAlpha: animation.sprite.alpha
      });
    }

    // Dancing motion: move down with a bouncing/dancing effect
    const targetY = BOARD_HEIGHT * BLOCK_SIZE * 0.5; // Stop about halfway down the board
    const baseY = animation.y + (targetY - animation.y) * progress;
    
    // Add dancing effect with sine wave
    const danceAmplitude = 30; // Bigger dance movements
    const danceFrequency = 6;
    const danceOffset = Math.sin(elapsed * danceFrequency * Math.PI / 1000) * danceAmplitude;
    
    animation.sprite.y = baseY + danceOffset;
    
    // Add slight horizontal swaying
    const swayAmplitude = 15; // Bigger sway
    const swayFrequency = 4;
    const swayOffset = Math.sin(elapsed * swayFrequency * Math.PI / 1000) * swayAmplitude;
    animation.sprite.x = animation.x + swayOffset;

    // Add scaling effect for extra dance
    const scaleVariation = 0.2; // More pronounced scaling
    const scaleOffset = Math.sin(elapsed * 8 * Math.PI / 1000) * scaleVariation;
    animation.sprite.scale.set(1 + scaleOffset);

    // Ensure sprite stays visible
    animation.sprite.visible = true;
    animation.sprite.alpha = 1.0;

    // Animation complete
    if (progress >= 1) {
      console.log('🎭 Bill Monad animation complete! Resetting game...');
      setTimeout(() => {
        resetGameAfterAnimation();
      }, 500); // Shorter wait before resetting
    }
  };

  // Reset game after Bill Monad animation
  const resetGameAfterAnimation = () => {
    const animation = gameRef.current.billMonadAnimation;
    
    // Remove sprite from stage
    if (animation.sprite && appRef.current) {
      appRef.current.stage.removeChild(animation.sprite);
      animation.sprite.destroy();
    }

    // Reset animation state
    gameRef.current.billMonadAnimation = {
      active: false,
      x: 0,
      y: 0,
      startTime: 0,
      duration: 3000,
      sprite: null,
    };

    // Reset the game
    resetGame();
    
    // Auto-start the game again
    setTimeout(() => {
      startGame();
    }, 500);
  };

  // Function to fetch new blockchain block and queue transactions
  const fetchNewBlock = async () => {
    try {
      const block = await getNextBlock();
      if (block && block.transactions && block.transactions.length > 0) {
        gameRef.current.currentBlock = block;
        
        // Categorize transactions
        const categories = categorizeTransactions(block.transactions);
        
        // Create transaction queue with categories
        const newQueue: { transaction: Transaction; category: string }[] = [];
        
        Object.entries(categories).forEach(([categoryName, categoryData]) => {
          categoryData.transactions.forEach(tx => {
            newQueue.push({ transaction: tx, category: categoryName });
          });
        });
        
        // Shuffle the queue for more interesting gameplay
        for (let i = newQueue.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [newQueue[i], newQueue[j]] = [newQueue[j], newQueue[i]];
        }
        
        gameRef.current.transactionQueue = newQueue;
        
        // Update state for sidebar
        setGameState(prev => ({
          ...prev,
          currentBlock: block,
          blockTransactions: block.transactions,
        }));
        
        console.log(`Loaded block ${parseInt(block.number, 16)} with ${block.transactions.length} transactions`);
      }
    } catch (error) {
      console.error('Failed to fetch blockchain block:', error);
    }
  };

  // Get next transaction from queue
  const getNextTransaction = (): { transaction: Transaction; category: string } | null => {
    const queue = gameRef.current.transactionQueue;
    if (queue.length === 0) {
      // Queue is empty, fetch new block
      const now = Date.now();
      if (now - gameRef.current.lastBlockFetch > 5000) { // Fetch new block every 5 seconds
        gameRef.current.lastBlockFetch = now;
        fetchNewBlock();
      }
      
      // Return a default transaction if no real ones available
      return {
        transaction: {
          hash: generateRandomHash(),
          value: '0x' + Math.floor(Math.random() * 1000000).toString(16),
          gas: '0x5208',
          input: '0x',
          from: '0x' + Math.random().toString(16).substr(2, 40),
          to: '0x' + Math.random().toString(16).substr(2, 40),
        },
        category: Object.keys(TRANSACTION_COLORS)[Math.floor(Math.random() * Object.keys(TRANSACTION_COLORS).length)]
      };
    }
    
    return queue.shift() || null;
  };

  // Pierre Dellacherie's Algorithm - proven to clear 660,000 lines
  const dellacherieEvaluation = (board: (TetrisBlock | null)[][], piece: Tetromino, x: number, rotation: number): number => {
    const tempPiece = { ...piece, x, shape: getAllRotations(piece)[rotation] };
    const newBoard = simulatePlacement(tempPiece, x, rotation);
    
    if (!newBoard) return -999999;

    // 1. Landing height (height at which the piece is placed)
    let landingHeight = 0;
    for (let y = 0; y < tempPiece.shape.length; y++) {
      for (let x = 0; x < tempPiece.shape[y].length; x++) {
        if (tempPiece.shape[y][x]) {
          landingHeight = Math.max(landingHeight, BOARD_HEIGHT - (tempPiece.y + y));
        }
      }
    }

    // 2. Eroded cells (cleared lines * number of piece cells in those lines)
    const originalBoard = gameRef.current.board;
    const linesCleared = countLinesCleared(originalBoard, newBoard);
    let erodedCells = 0;
    if (linesCleared > 0) {
      // Count piece cells that would be eroded
      for (let y = 0; y < tempPiece.shape.length; y++) {
        for (let x = 0; x < tempPiece.shape[y].length; x++) {
          if (tempPiece.shape[y][x]) {
            const boardY = tempPiece.y + y;
            // Check if this row would be cleared
            if (boardY >= 0 && originalBoard[boardY].every(cell => cell !== null || (tempPiece.x + x >= 0 && tempPiece.x + x < BOARD_WIDTH && x < tempPiece.shape[y].length && tempPiece.shape[y][x]))) {
              erodedCells++;
            }
          }
        }
      }
      erodedCells *= linesCleared;
    }

    // 3. Row transitions (empty to filled transitions)
    let rowTransitions = 0;
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      let lastFilled = true; // Start edge is considered filled
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const filled = newBoard[y][x] !== null;
        if (filled !== lastFilled) {
          rowTransitions++;
        }
        lastFilled = filled;
      }
      // End edge is considered filled
      if (!lastFilled) {
        rowTransitions++;
      }
    }

    // 4. Column transitions (empty to filled transitions)
    let columnTransitions = 0;
    for (let x = 0; x < BOARD_WIDTH; x++) {
      let lastFilled = true; // Start edge is considered filled
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        const filled = newBoard[y][x] !== null;
        if (filled !== lastFilled) {
          columnTransitions++;
        }
        lastFilled = filled;
      }
      // End edge is considered filled
      if (!lastFilled) {
        columnTransitions++;
      }
    }

    // 5. Number of holes
    let holes = 0;
    for (let x = 0; x < BOARD_WIDTH; x++) {
      let foundBlock = false;
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        if (newBoard[y][x] !== null) {
          foundBlock = true;
        } else if (foundBlock) {
          holes++;
        }
      }
    }

    // 6. Cumulative wells (wells are empty columns with filled sides)
    let cumulativeWells = 0;
    for (let x = 0; x < BOARD_WIDTH; x++) {
      let wellDepth = 0;
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        if (newBoard[y][x] === null) {
          const leftWall = x === 0 || newBoard[y][x - 1] !== null;
          const rightWall = x === BOARD_WIDTH - 1 || newBoard[y][x + 1] !== null;
          
          if (leftWall && rightWall) {
            wellDepth++;
            cumulativeWells += wellDepth;
          } else {
            wellDepth = 0;
          }
        } else {
          wellDepth = 0;
        }
      }
    }

    // Pierre Dellacherie's exact weights:
    // -4 * holes - cumulative wells - row transitions - column transitions - landing height + eroded cells
    const score = (
      -4 * holes 
      - cumulativeWells
      - rowTransitions
      - columnTransitions
      - landingHeight
      + erodedCells
    );

    return score;
  };

  const findBestPlacement = (piece: Tetromino): { x: number; rotation: number } => {
    let bestScore = -999999;
    let bestX = Math.floor(BOARD_WIDTH / 2);
    let bestRotation = 0;

    const rotations = getAllRotations(piece);

    // Try all rotations
    for (let rotation = 0; rotation < rotations.length; rotation++) {
      const rotatedShape = rotations[rotation];
      const tempPiece = { ...piece, shape: rotatedShape };

      // Try all horizontal positions
      for (let x = 0; x <= BOARD_WIDTH - rotatedShape[0].length; x++) {
        // Find landing position
        let landingY = 0;
        for (let y = 0; y <= BOARD_HEIGHT; y++) {
          tempPiece.y = y;
          tempPiece.x = x;
          if (!isValidPosition(tempPiece)) {
            landingY = y - 1;
            break;
          }
        }

        if (landingY >= 0) {
          tempPiece.y = landingY;
          const score = dellacherieEvaluation(gameRef.current.board, tempPiece, x, rotation);
          
          if (score > bestScore) {
            bestScore = score;
            bestX = x;
            bestRotation = rotation;
          }
        }
      }
    }

    return { x: bestX, rotation: bestRotation };
  };

  const createNewPiece = (): Tetromino => {
    const shapes = Object.values(TETROMINO_SHAPES);
    const shape = shapes[Math.floor(Math.random() * shapes.length)];
    
    // Get next transaction from queue
    const txData = getNextTransaction();
    if (!txData) {
      throw new Error('No transaction data available');
    }
    
    const { transaction, category } = txData;
    const color = TRANSACTION_COLORS[category as keyof typeof TRANSACTION_COLORS] || TRANSACTION_COLORS.transfer;
    
    const piece: Tetromino = {
      shape,
      x: Math.floor(BOARD_WIDTH / 2) - Math.floor(shape[0].length / 2),
      y: 0,
      color,
      hash: transaction.hash || generateRandomHash(),
      locked: false,
      autoPlay: true,
      transaction,
      category,
    };

    // Use Dellacherie algorithm to find best placement
    try {
      const bestPlacement = findBestPlacement(piece);
      
      // Apply rotation immediately if needed
      if (bestPlacement.rotation > 0) {
        const rotations = getAllRotations(piece);
        if (bestPlacement.rotation < rotations.length) {
          piece.shape = rotations[bestPlacement.rotation];
        }
      }
      
      // Apply position immediately
      piece.x = bestPlacement.x;
      
    } catch (error) {
      console.warn('Dellacherie algorithm failed, using center position');
      // Just use center position as fallback
      piece.x = Math.floor(BOARD_WIDTH / 2) - Math.floor(piece.shape[0].length / 2);
    }
    
    return piece;
  };

  const drawBlock = (graphics: PIXI.Graphics, x: number, y: number, color: number, confirmed: boolean = false) => {
    graphics.beginFill(color);
    graphics.lineStyle(1, 0xFFFFFF, 0.5);
    graphics.drawRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
    graphics.endFill();

    // Add confirmation indicator
    if (confirmed) {
      graphics.beginFill(0x00FF00, 0.3);
      graphics.drawRect(x * BLOCK_SIZE + 2, y * BLOCK_SIZE + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);
      graphics.endFill();
    }
  };

  const drawConfirmationLine = (graphics: PIXI.Graphics, depth: number) => {
    const y = BOARD_HEIGHT - depth;
    graphics.lineStyle(2, 0x00FF88, 0.8);
    graphics.moveTo(0, y * BLOCK_SIZE);
    graphics.lineTo(BOARD_WIDTH * BLOCK_SIZE, y * BLOCK_SIZE);
    
    // Add animated glow effect
    graphics.lineStyle(4, 0x00FF88, 0.3);
    graphics.moveTo(0, y * BLOCK_SIZE);
    graphics.lineTo(BOARD_WIDTH * BLOCK_SIZE, y * BLOCK_SIZE);
  };

  const isValidPosition = (piece: Tetromino, offsetX = 0, offsetY = 0): boolean => {
    const newX = piece.x + offsetX;
    const newY = piece.y + offsetY;

    for (let y = 0; y < piece.shape.length; y++) {
      for (let x = 0; x < piece.shape[y].length; x++) {
        if (piece.shape[y][x]) {
          const boardX = newX + x;
          const boardY = newY + y;

          if (boardX < 0 || boardX >= BOARD_WIDTH || boardY >= BOARD_HEIGHT) {
            return false;
          }

          if (boardY >= 0 && gameRef.current.board[boardY][boardX]) {
            return false;
          }
        }
      }
    }
    return true;
  };

  const lockPiece = (piece: Tetromino) => {
    for (let y = 0; y < piece.shape.length; y++) {
      for (let x = 0; x < piece.shape[y].length; x++) {
        if (piece.shape[y][x]) {
          const boardX = piece.x + x;
          const boardY = piece.y + y;
          
          if (boardY >= 0) {
            gameRef.current.board[boardY][boardX] = {
              x: boardX,
              y: boardY,
              color: piece.color,
              hash: piece.hash,
              confirmed: false,
              transaction: piece.transaction,
            };
          }
        }
      }
    }

    // Check for game over after locking piece
    if (checkGameOver() && !gameRef.current.billMonadAnimation.active) {
      console.log('🎮 Triggering Bill Monad animation due to game over!');
      startBillMonadAnimation();
    }
  };

  const clearLines = (): number => {
    let linesCleared = 0;

    for (let y = BOARD_HEIGHT - 1; y >= 0; y--) {
      const isLineFull = gameRef.current.board[y].every(cell => cell !== null);

      if (isLineFull) {
        gameRef.current.board.splice(y, 1);
        gameRef.current.board.unshift(Array(BOARD_WIDTH).fill(null));
        linesCleared++;
        y++; // Check the same line again as everything shifted down
      }
    }

    if (linesCleared > 0) {
      gameRef.current.linesCleared += linesCleared;
      gameRef.current.score += linesCleared * 100 * gameRef.current.level;
      gameRef.current.level = Math.floor(gameRef.current.linesCleared / 10) + 1;
      gameRef.current.gameSpeed = Math.max(50, 1000 - (gameRef.current.level * 30));
    }

    return linesCleared;
  };

  const rotatePiece = (piece: Tetromino): number[][] => {
    const rotated = piece.shape[0].map((_, i) =>
      piece.shape.map(row => row[i]).reverse()
    );
    return rotated;
  };

  // AI Logic for finding best placement
  const getAllRotations = (piece: Tetromino): number[][][] => {
    const rotations = [piece.shape];
    let currentShape = piece.shape;
    
    for (let i = 0; i < 3; i++) {
      currentShape = currentShape[0].map((_, j) =>
        currentShape.map(row => row[j]).reverse()
      );
      rotations.push(JSON.parse(JSON.stringify(currentShape)));
    }
    return rotations;
  };

  const calculateHeight = (board: (TetrisBlock | null)[][]): number => {
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      if (board[y].some(cell => cell !== null)) {
        return BOARD_HEIGHT - y;
      }
    }
    return 0;
  };

  const countHoles = (board: (TetrisBlock | null)[][]): number => {
    let holes = 0;
    for (let x = 0; x < BOARD_WIDTH; x++) {
      let blockFound = false;
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        if (board[y][x] !== null) {
          blockFound = true;
        } else if (blockFound) {
          holes++;
        }
      }
    }
    return holes;
  };

  const getCompleteLines = (board: (TetrisBlock | null)[][]): number => {
    let lines = 0;
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      if (board[y].every(cell => cell !== null)) {
        lines++;
      }
    }
    return lines;
  };

  const getBumpiness = (board: (TetrisBlock | null)[][]): number => {
    const heights: number[] = [];
    for (let x = 0; x < BOARD_WIDTH; x++) {
      let height = 0;
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        if (board[y][x] !== null) {
          height = BOARD_HEIGHT - y;
          break;
        }
      }
      heights.push(height);
    }
    
    let bumpiness = 0;
    for (let i = 0; i < heights.length - 1; i++) {
      bumpiness += Math.abs(heights[i] - heights[i + 1]);
    }
    return bumpiness;
  };

  const getColumnHeights = (board: (TetrisBlock | null)[][]): number[] => {
    const heights: number[] = [];
    for (let x = 0; x < BOARD_WIDTH; x++) {
      let height = 0;
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        if (board[y][x] !== null) {
          height = BOARD_HEIGHT - y;
          break;
        }
      }
      heights.push(height);
    }
    return heights;
  };

  const getAlmostCompleteLines = (board: (TetrisBlock | null)[][]): number => {
    let almostComplete = 0;
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      const emptyCount = board[y].filter(cell => cell === null).length;
      if (emptyCount === 1) almostComplete += 10; // Almost complete lines are very valuable
      if (emptyCount === 2) almostComplete += 5;
      if (emptyCount === 3) almostComplete += 2;
    }
    return almostComplete;
  };

  const getDeepHoles = (board: (TetrisBlock | null)[][]): number => {
    let deepHoles = 0;
    for (let x = 0; x < BOARD_WIDTH; x++) {
      let hasBlock = false;
      for (let y = 0; y < BOARD_HEIGHT; y++) {
        if (board[y][x] !== null) {
          hasBlock = true;
        } else if (hasBlock) {
          // This is a hole under a block
          let depth = 0;
          for (let dy = y; dy < BOARD_HEIGHT && board[dy][x] === null; dy++) {
            depth++;
          }
          deepHoles += depth * depth; // Exponential penalty for deeper holes
        }
      }
    }
    return deepHoles;
  };

  const getFillableGaps = (board: (TetrisBlock | null)[][]): number => {
    let fillable = 0;
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      const emptyPositions = [];
      for (let x = 0; x < BOARD_WIDTH; x++) {
        if (board[y][x] === null) {
          emptyPositions.push(x);
        }
      }
      
      // Bonus for patterns that can be easily filled
      if (emptyPositions.length === 1) {
        fillable += 20; // Single gap is easy to fill
      } else if (emptyPositions.length === 2 && Math.abs(emptyPositions[0] - emptyPositions[1]) === 1) {
        fillable += 10; // Adjacent gaps
      }
    }
    return fillable;
  };

  const getMaxHeight = (board: (TetrisBlock | null)[][]): number => {
    return Math.max(...getColumnHeights(board));
  };

  const evaluateBoard = (board: (TetrisBlock | null)[][]): number => {
    const height = calculateHeight(board);
    const holes = countHoles(board);
    const lines = getCompleteLines(board);
    const bumpiness = getBumpiness(board);
    const maxHeight = getMaxHeight(board);
    const almostComplete = getAlmostCompleteLines(board);
    const deepHoles = getDeepHoles(board);
    const fillableGaps = getFillableGaps(board);
    const heights = getColumnHeights(board);
    
    // Penalize having very tall columns exponentially
    const heightPenalty = heights.reduce((sum, h) => sum + (h * h * h), 0);
    
    // Bonus for keeping the board low
    const lowBoardBonus = (BOARD_HEIGHT - maxHeight) * 5;
    
    // Check for dangerous patterns
    const topRowFilled = board[0].filter(cell => cell !== null).length;
    const gameOverRisk = topRowFilled > 7 ? -1000 : 0;
    
    // Perfect scoring weights for optimal play
    let score = 0;
    score += lines * 2000;           // MASSIVE bonus for clearing lines
    score += almostComplete * 100;   // Large bonus for almost complete lines
    score += fillableGaps * 20;      // Bonus for fillable patterns
    score += lowBoardBonus;          // Bonus for keeping board low
    score -= holes * 500;            // MASSIVE penalty for holes
    score -= deepHoles * 100;        // Extra penalty for deep holes
    score -= heightPenalty * 5;      // High penalty for tall stacks
    score -= bumpiness * 50;         // Penalty for uneven surface
    score -= maxHeight * 100;        // Very high penalty for max height
    score += gameOverRisk;           // Avoid game over situations
    
    // Special bonus for creating Tetris opportunities (4+ lines ready)
    if (almostComplete >= 40) { // 4 lines with 1 gap each
      score += 500;
    }
    
    return score;
  };

  const simulatePlacement = (piece: Tetromino, x: number, rotation: number): (TetrisBlock | null)[][] | null => {
    const testBoard = gameRef.current.board.map(row => [...row]);
    const testPiece = {
      ...piece,
      shape: getAllRotations(piece)[rotation],
      x: x,
      y: 0
    };

    // Drop piece to bottom
    while (isValidPositionOnBoard(testPiece, testBoard, 0, 1)) {
      testPiece.y++;
    }

    // Check if final position is valid
    if (!isValidPositionOnBoard(testPiece, testBoard)) {
      return null;
    }

    // Place piece on test board
    for (let py = 0; py < testPiece.shape.length; py++) {
      for (let px = 0; px < testPiece.shape[py].length; px++) {
        if (testPiece.shape[py][px]) {
          const boardX = testPiece.x + px;
          const boardY = testPiece.y + py;
          if (boardY >= 0) {
            testBoard[boardY][boardX] = {
              x: boardX,
              y: boardY,
              color: piece.color,
              hash: piece.hash,
              confirmed: true,
              transaction: piece.transaction,
            };
          }
        }
      }
    }

    // Simulate line clearing
    for (let y = BOARD_HEIGHT - 1; y >= 0; y--) {
      const isLineFull = testBoard[y].every(cell => cell !== null);
      if (isLineFull) {
        testBoard.splice(y, 1);
        testBoard.unshift(Array(BOARD_WIDTH).fill(null));
        y++; // Check the same line again as everything shifted down
      }
    }

    return testBoard;
  };

  const isValidPositionOnBoard = (piece: Tetromino, board: (TetrisBlock | null)[][], offsetX = 0, offsetY = 0): boolean => {
    const newX = piece.x + offsetX;
    const newY = piece.y + offsetY;

    for (let y = 0; y < piece.shape.length; y++) {
      for (let x = 0; x < piece.shape[y].length; x++) {
        if (piece.shape[y][x]) {
          const boardX = newX + x;
          const boardY = newY + y;

          if (boardX < 0 || boardX >= BOARD_WIDTH || boardY >= BOARD_HEIGHT) {
            return false;
          }

          if (boardY >= 0 && board[boardY][boardX]) {
            return false;
          }
        }
      }
    }
    return true;
  };

  const countLinesCleared = (originalBoard: (TetrisBlock | null)[][], newBoard: (TetrisBlock | null)[][]): number => {
    const originalLines = originalBoard.filter(row => row.every(cell => cell !== null)).length;
    const newLines = newBoard.filter(row => row.every(cell => cell !== null)).length;
    
    // Count how many full lines existed before vs after
    let originalHeight = 0;
    let newHeight = 0;
    
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      if (originalBoard[y].some(cell => cell !== null)) {
        originalHeight = BOARD_HEIGHT - y;
        break;
      }
    }
    
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      if (newBoard[y].some(cell => cell !== null)) {
        newHeight = BOARD_HEIGHT - y;
        break;
      }
    }
    
    // Estimate lines cleared based on height difference and piece placement
    const heightDifference = originalHeight - newHeight;
    return Math.max(0, heightDifference);
  };

  const handleKeyPress = (event: KeyboardEvent) => {
    if (!gameRef.current.gameStarted || gameRef.current.gamePaused || !gameRef.current.currentPiece) {
      return;
    }

    const piece = gameRef.current.currentPiece;

    switch (event.key) {
      case 'ArrowLeft':
        if (isValidPosition(piece, -1, 0)) {
          piece.x--;
        }
        break;
      case 'ArrowRight':
        if (isValidPosition(piece, 1, 0)) {
          piece.x++;
        }
        break;
      case 'ArrowDown':
        if (isValidPosition(piece, 0, 1)) {
          piece.y++;
        }
        break;
      case 'ArrowUp':
        const rotatedShape = rotatePiece(piece);
        const originalShape = piece.shape;
        piece.shape = rotatedShape;
        if (!isValidPosition(piece)) {
          piece.shape = originalShape;
        }
        break;
      case ' ':
        while (isValidPosition(piece, 0, 1)) {
          piece.y++;
        }
        break;
    }
  };

  const gameLoop = () => {
    const now = Date.now();
    const game = gameRef.current;

    // Handle Bill Monad animation if active (runs even when game is paused)
    if (game.billMonadAnimation.active) {
      updateBillMonadAnimation();
      return; // Skip normal game logic during animation
    }

    // Normal game pause/start checks
    if (!game.gameStarted || game.gamePaused) return;

    // Skip normal game logic if game over
    if (game.gameOver) return;

    // Move confirmation line up
    if (now - game.lastConfirmation > game.confirmationSpeed) {
      game.confirmationLine = Math.min(BOARD_HEIGHT, game.confirmationLine + 0.1);
      game.lastConfirmation = now;
    }

    // Handle current piece movement to target position within 500ms
    if (game.currentPiece) {
      const piece = game.currentPiece;
      const totalTime = 500; // 500ms to reach target position
      
      if (!piece.startTime) {
        piece.startTime = now;
        piece.startY = piece.y;
        
        // Calculate target Y position (where piece would land)
        let targetY = piece.y;
        const testPiece = { ...piece };
        while (isValidPosition(testPiece, 0, 1)) {
          testPiece.y++;
          targetY++;
        }
        piece.targetY = targetY;
      }
      
      const elapsed = now - piece.startTime;
      const progress = Math.min(elapsed / totalTime, 1); // 0 to 1 over 500ms
      
      if (progress < 1) {
        // Smoothly interpolate position
        const targetY = piece.targetY || piece.startY;
        piece.y = Math.floor(piece.startY + (targetY - piece.startY) * progress);
      } else {
        // Animation complete - lock piece and create new one
        piece.y = piece.targetY || piece.y;
        lockPiece(piece);
        const linesCleared = clearLines();
        
        // Update score
        game.score += linesCleared * 100;
        game.linesCleared += linesCleared;
        
        // Increment block number for each dropped piece
        if (game.currentBlock) {
          const currentNum = parseInt(game.currentBlock.number, 16);
          game.currentBlock.number = '0x' + (currentNum + 1).toString(16);
          game.currentBlock.hash = '0x' + Math.random().toString(16).substr(2, 64);
        }
        
        // Create next piece
        try {
          game.currentPiece = createNewPiece();
        } catch (error) {
          // Create a default piece to continue playing
          game.currentPiece = {
            shape: [[1, 1], [1, 1]], // O piece
            x: 4,
            y: 0,
            color: Math.random() > 0.5 ? 0xFF0000 : 0x00FF00, // Random bright color
            hash: generateRandomHash(),
            locked: false,
            transaction: {
              hash: generateRandomHash(),
              value: '0x1000',
              gas: '0x5208',
              input: '0x',
            },
            category: 'transfer'
          };
        }
        
        // Update UI state with new block info
        setGameState(prev => ({
          ...prev,
          currentBlock: game.currentBlock,
          blockTransactions: game.transactionQueue.map(q => q.transaction),
        }));
      }
    } else {
      // No current piece, create one
      try {
        game.currentPiece = createNewPiece();
      } catch (error) {
        // Create a default piece
        game.currentPiece = {
          shape: [[1, 1], [1, 1]], // O piece
          x: 4,
          y: 0,
          color: 0xFF0000, // Bright red
          hash: generateRandomHash(),
          locked: false,
          transaction: {
            hash: generateRandomHash(),
            value: '0x1000',
            gas: '0x5208',
            input: '0x',
          },
          category: 'transfer'
        };
      }
    }

    // Update game state for UI
    setGameState(prev => ({
      ...prev,
      score: game.score,
      level: Math.floor(game.linesCleared / 10) + 1,
      linesCleared: game.linesCleared,
      confirmationDepth: Math.floor(game.confirmationLine),
    }));
  };

  const render = () => {
    if (!appRef.current) return;

    const graphics = new PIXI.Graphics();
    graphics.clear();

    // Draw board background with a visible color
    graphics.beginFill(0x222222, 1);
    graphics.drawRect(0, 0, BOARD_WIDTH * BLOCK_SIZE, BOARD_HEIGHT * BLOCK_SIZE);
    graphics.endFill();

    // Draw board grid
    graphics.lineStyle(1, 0x444444, 0.8);
    for (let x = 0; x <= BOARD_WIDTH; x++) {
      graphics.moveTo(x * BLOCK_SIZE, 0);
      graphics.lineTo(x * BLOCK_SIZE, BOARD_HEIGHT * BLOCK_SIZE);
    }
    for (let y = 0; y <= BOARD_HEIGHT; y++) {
      graphics.moveTo(0, y * BLOCK_SIZE);
      graphics.lineTo(BOARD_WIDTH * BLOCK_SIZE, y * BLOCK_SIZE);
    }

    // Draw confirmation line
    const confirmY = BOARD_HEIGHT - gameRef.current.confirmationLine;
    if (confirmY >= 0 && confirmY <= BOARD_HEIGHT) {
      graphics.lineStyle(3, 0x00FF88, 1);
      graphics.moveTo(0, confirmY * BLOCK_SIZE);
      graphics.lineTo(BOARD_WIDTH * BLOCK_SIZE, confirmY * BLOCK_SIZE);
    }

    // Draw locked blocks
    for (let y = 0; y < BOARD_HEIGHT; y++) {
      for (let x = 0; x < BOARD_WIDTH; x++) {
        const block = gameRef.current.board[y][x];
        if (block) {
          // Main block
          graphics.beginFill(block.color, 1);
          graphics.lineStyle(1, 0xFFFFFF, 0.8);
          graphics.drawRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
          graphics.endFill();

          // Confirmation indicator
          if (block.confirmed) {
            graphics.beginFill(0x00FF00, 0.3);
            graphics.drawRect(x * BLOCK_SIZE + 2, y * BLOCK_SIZE + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);
            graphics.endFill();
          }
        }
      }
    }

    // Draw current piece with bright colors
    if (gameRef.current.currentPiece) {
      const piece = gameRef.current.currentPiece;
      
      for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
          if (piece.shape[y][x]) {
            const drawX = piece.x + x;
            const drawY = piece.y + y;
            
            // Draw if within bounds
            if (drawX >= 0 && drawX < BOARD_WIDTH && drawY >= 0 && drawY < BOARD_HEIGHT) {
              // Main block with bright color
              graphics.beginFill(piece.color, 1);
              graphics.lineStyle(2, 0xFFFFFF, 1);
              graphics.drawRect(drawX * BLOCK_SIZE, drawY * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
              graphics.endFill();
              
              // Add glow effect
              graphics.beginFill(piece.color, 0.5);
              graphics.drawRect(drawX * BLOCK_SIZE + 1, drawY * BLOCK_SIZE + 1, BLOCK_SIZE - 2, BLOCK_SIZE - 2);
              graphics.endFill();
            }
          }
        }
      }
    }

    // Clear previous graphics and add new ones
    appRef.current.stage.removeChildren();
    appRef.current.stage.addChild(graphics);

    // Re-add Bill Monad sprite if animation is active (keep it on top)
    if (gameRef.current.billMonadAnimation.active && gameRef.current.billMonadAnimation.sprite) {
      appRef.current.stage.addChild(gameRef.current.billMonadAnimation.sprite);
    }
  };

  const startGame = () => {
    resetGame();
    gameRef.current.gameStarted = true;
    gameRef.current.confirmationLine = 1;
    gameRef.current.gameSpeed = 120;
    
    // Initialize with a starting block
    gameRef.current.currentBlock = {
      hash: '0x' + Math.random().toString(16).substr(2, 64),
      number: '0x1000', // Start from block 4096
      transactions: [],
      uncles: []
    };
    
    // Add some test blocks to the board bottom for visibility test
    for (let x = 0; x < 5; x++) {
      gameRef.current.board[BOARD_HEIGHT - 1][x] = {
        x: x,
        y: BOARD_HEIGHT - 1,
        color: TRANSACTION_COLORS.transfer,
        hash: generateRandomHash(),
        confirmed: true,
        transaction: {
          hash: generateRandomHash(),
          value: '0x1000',
          gas: '0x5208',
          input: '0x',
        }
      };
    }
    
    // Create a test piece immediately to ensure visibility
    gameRef.current.currentPiece = {
      shape: [[1, 1], [1, 1]], // O piece - simple square
      x: 4,
      y: 0,
      color: 0xFF0000, // Bright red for visibility
      hash: generateRandomHash(),
      locked: false,
      transaction: {
        hash: generateRandomHash(),
        value: '0x1000',
        gas: '0x5208',
        input: '0x',
        from: '0x' + Math.random().toString(16).substr(2, 40),
        to: '0x' + Math.random().toString(16).substr(2, 40),
      },
      category: 'transfer'
    };
    
    // Update UI state immediately
    setGameState(prev => ({
      ...prev,
      currentBlock: gameRef.current.currentBlock,
      blockTransactions: [],
    }));
    
    // Fetch blockchain data in background
    fetchNewBlock();
  };

  const pauseGame = () => {
    gameRef.current.gamePaused = !gameRef.current.gamePaused;
  };

  const resetGame = () => {
    gameRef.current.board = Array(BOARD_HEIGHT).fill(null).map(() => Array(BOARD_WIDTH).fill(null));
    gameRef.current.currentPiece = null;
    gameRef.current.confirmationLine = 0;
    gameRef.current.score = 0;
    gameRef.current.level = 1;
    gameRef.current.linesCleared = 0;
    gameRef.current.lastDrop = 0;
    gameRef.current.lastConfirmation = 0;
    gameRef.current.gameStarted = false;
    gameRef.current.gamePaused = false;
    gameRef.current.gameOver = false;
    gameRef.current.currentBlock = null;
    gameRef.current.transactionQueue = [];
    gameRef.current.nextBlockTimeout = null;
    gameRef.current.lastBlockFetch = 0;
    
    // Reset animation state (but don't destroy sprite here as it might be handled elsewhere)
    if (!gameRef.current.billMonadAnimation.active) {
      gameRef.current.billMonadAnimation = {
        active: false,
        x: 0,
        y: 0,
        startTime: 0,
        duration: 3000,
        sprite: null,
      };
    }
    
    setGameState({
      score: 0,
      level: 1,
      linesCleared: 0,
      confirmationDepth: 0,
      currentBlock: null,
      blockTransactions: [],
    });
  };

  useEffect(() => {
    const initApp = async () => {
      if (!canvasRef.current) return;

      const app = new PIXI.Application();
      
      await app.init({
        canvas: canvasRef.current,
        width: BOARD_WIDTH * BLOCK_SIZE,
        height: BOARD_HEIGHT * BLOCK_SIZE,
        backgroundColor: 0x000000,
      });

      appRef.current = app;

      const renderLoop = () => {
        gameLoop();
        render();
        requestAnimationFrame(renderLoop);
      };

      renderLoop();
    };

    initApp();

    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.key === ' ') {
        if (!gameRef.current.gameStarted) {
          startGame();
        } else {
          pauseGame();
        }
      }
    };

    window.addEventListener('keydown', handleKeyPress);

    return () => {
      window.removeEventListener('keydown', handleKeyPress);
      if (appRef.current) {
        appRef.current.destroy();
      }
    };
  }, []);

  return (
    <div className="flex h-screen bg-black text-white">
      {/* Sidebar for block transactions */}
      <div className="w-80 bg-gray-900 p-4 overflow-y-auto border-r border-gray-700">
        <h2 className="text-xl font-bold mb-4 text-purple-400">Current Block</h2>
        
        {gameState.currentBlock ? (
          <div className="space-y-4">
            <div className="bg-gray-800 p-3 rounded">
              <div className="text-sm text-gray-400">Block Number</div>
              <div className="font-mono text-green-400">
                {gameState.currentBlock ? parseInt(gameState.currentBlock.number, 16) : 'Loading...'}
              </div>
            </div>
            
            <div className="bg-gray-800 p-3 rounded">
              <div className="text-sm text-gray-400">Block Hash</div>
              <div className="font-mono text-xs text-blue-400 break-all">
                {gameState.currentBlock.hash}
              </div>
            </div>
            
            <div className="bg-gray-800 p-3 rounded">
              <div className="text-sm text-gray-400">Total Transactions</div>
              <div className="text-2xl font-bold text-white">
                {gameState.blockTransactions.length}
              </div>
            </div>
            
            <div>
              <h3 className="text-lg font-semibold mb-2 text-purple-300">Transactions</h3>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {gameState.blockTransactions.map((tx, index) => {
                  const categories = categorizeTransactions([tx]);
                  const category = Object.keys(categories).find(cat => categories[cat as keyof typeof categories].count > 0) || 'transfer';
                  const color = TRANSACTION_COLORS[category as keyof typeof TRANSACTION_COLORS];
                  
                  return (
                    <div 
                      key={tx.hash || index} 
                      className="bg-gray-800 p-2 rounded text-xs border-l-4"
                      style={{ borderLeftColor: `#${color.toString(16).padStart(6, '0')}` }}
                    >
                      <div className="font-mono text-blue-300 truncate">
                        {tx.hash || 'No hash'}
                      </div>
                      <div className="flex justify-between mt-1">
                        <span className="text-gray-400 capitalize">{category}</span>
                        <span className="text-green-400">
                          {(parseInt(tx.value || '0', 16) / 1e18).toFixed(4)} MON
                        </span>
                      </div>
                      {tx.from && (
                        <div className="text-gray-500 text-xs truncate mt-1">
                          From: {tx.from}
                        </div>
                      )}
                      {tx.to && (
                        <div className="text-gray-500 text-xs truncate">
                          To: {tx.to}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="text-gray-500 text-center">
            <div className="mb-4">No block loaded</div>
            <div className="text-sm">Start the game to fetch blockchain data</div>
          </div>
        )}
      </div>

      {/* Main game area */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        <h1 className="text-4xl font-bold mb-8 text-center text-white">
          Tx Tetris - Blockchain Edition
        </h1>
        
        <div className="text-center text-white mb-4 space-y-2">
          <div className="font-mono">Score: {gameState.score}</div>
          <div className="font-mono">Level: {gameState.level}</div>
          <div className="font-mono">Lines: {gameState.linesCleared}</div>
          <div className="font-mono">Queue: {gameRef.current.transactionQueue.length} transactions</div>
        </div>

        <div className="relative">
          <canvas 
            ref={canvasRef} 
            width={BOARD_WIDTH * BLOCK_SIZE} 
            height={BOARD_HEIGHT * BLOCK_SIZE}
            className="border-2 border-purple-500 bg-gray-900"
            style={{
              width: `${BOARD_WIDTH * BLOCK_SIZE}px`,
              height: `${BOARD_HEIGHT * BLOCK_SIZE}px`,
            }}
          />
        </div>

        <div className="mt-4 text-center">
          {!gameRef.current.gameStarted ? (
            <button 
              onClick={startGame}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-700 rounded-lg font-semibold"
            >
              Start Game
            </button>
          ) : (
            <button 
              onClick={pauseGame}
              className="px-6 py-3 bg-yellow-600 hover:bg-yellow-700 rounded-lg font-semibold"
            >
              {gameRef.current.gamePaused ? 'Resume' : 'Pause'}
            </button>
          )}
          
          <button 
            onClick={resetGame}
            className="ml-4 px-6 py-3 bg-red-600 hover:bg-red-700 rounded-lg font-semibold"
          >
            Reset
          </button>
        </div>

        {/* Legend for transaction types */}
        <div className="mt-6 flex flex-wrap gap-4 justify-center">
          {Object.entries(TRANSACTION_COLORS).map(([type, color]) => (
            <div key={type} className="flex items-center gap-2">
              <div 
                className="w-4 h-4 rounded"
                style={{ backgroundColor: `#${color.toString(16).padStart(6, '0')}` }}
              />
              <span className="text-sm capitalize">{type}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}