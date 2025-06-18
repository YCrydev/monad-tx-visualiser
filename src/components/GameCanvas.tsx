'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { getNextBlock, Block, Transaction, categorizeTransactions } from '../services/monadService';

// Game types
type Turret = {
  id: string;
  x: number;
  y: number;
  fireCooldown: number;
  range: number;
  damage: number;
  level: number;
};

type BlockEnemy = {
  id: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  speed: number;
  width: number;
  height: number;
  color: string;
  value: number;
  category: 'nft' | 'transfer' | 'swap' | 'stake' | 'others';
  transactions: Transaction[];
  blockNumber: string;
  pathProgress: number; // 0 to 1, represents progress along the entire path
  currentSegment: number; // Which path segment the enemy is currently on
};

type Projectile = {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  speed: number;
  damage: number;
  turretId: string;
};

type GameStats = {
  score: number;
  enemiesDefeated: number;
  blocksProcessed: number;
  totalTransactions: number;
};

// Game constants
const CANVAS_WIDTH = 1200;
const CANVAS_HEIGHT = 800;

// Define the path with 3 right turns and 1 left turn
const PATH_POINTS = [
  { x: 0, y: 400 },      // Start (left edge)
  { x: 200, y: 400 },    // Straight
  { x: 200, y: 150 },    // Right turn 1 (up)
  { x: 500, y: 150 },    // Straight
  { x: 500, y: 350 },    // Right turn 2 (down)
  { x: 700, y: 350 },    // Straight
  { x: 700, y: 200 },    // Right turn 3 (up)
  { x: 900, y: 200 },    // Straight
  { x: 900, y: 500 },    // Left turn (down)
  { x: 1200, y: 500 }    // End (right edge)
];

// Calculate path segments for enemy movement
const PATH_SEGMENTS = PATH_POINTS.slice(0, -1).map((point, i) => ({
  start: point,
  end: PATH_POINTS[i + 1],
  length: Math.sqrt(
    Math.pow(PATH_POINTS[i + 1].x - point.x, 2) + 
    Math.pow(PATH_POINTS[i + 1].y - point.y, 2)
  )
}));

const TOTAL_PATH_LENGTH = PATH_SEGMENTS.reduce((total, segment) => total + segment.length, 0);

// Strategic turret positions around the path
const TURRET_POSITIONS = [
  { x: 100, y: 300 },   // Near start
  { x: 300, y: 250 },   // After first turn
  { x: 400, y: 450 },   // Between turns
  { x: 600, y: 250 },   // Mid-path
  { x: 800, y: 350 },   // Near end turns
  { x: 1000, y: 300 },  // Before final stretch
  { x: 750, y: 500 },   // Bottom coverage
  { x: 150, y: 550 }    // Side coverage
];

// Category colors and properties
const CATEGORY_CONFIG = {
  nft: { color: '#FF6B6B', speed: 0.8, hp: 30 },
  transfer: { color: '#4ECDC4', speed: 1.2, hp: 20 },
  swap: { color: '#45B7D1', speed: 1.0, hp: 25 },
  stake: { color: '#96CEB4', speed: 0.6, hp: 40 },
  others: { color: '#FFEAA7', speed: 1.0, hp: 15 }
};

// Helper functions for path movement
function getPositionFromPathProgress(progress: number): { x: number; y: number; segment: number } {
  if (progress <= 0) return { x: PATH_POINTS[0].x, y: PATH_POINTS[0].y, segment: 0 };
  if (progress >= 1) return { x: PATH_POINTS[PATH_POINTS.length - 1].x, y: PATH_POINTS[PATH_POINTS.length - 1].y, segment: PATH_SEGMENTS.length - 1 };
  
  const targetDistance = progress * TOTAL_PATH_LENGTH;
  let currentDistance = 0;
  
  for (let i = 0; i < PATH_SEGMENTS.length; i++) {
    const segment = PATH_SEGMENTS[i];
    if (currentDistance + segment.length >= targetDistance) {
      const segmentProgress = (targetDistance - currentDistance) / segment.length;
      const x = segment.start.x + (segment.end.x - segment.start.x) * segmentProgress;
      const y = segment.start.y + (segment.end.y - segment.start.y) * segmentProgress;
      return { x, y, segment: i };
    }
    currentDistance += segment.length;
  }
  
  return { x: PATH_POINTS[PATH_POINTS.length - 1].x, y: PATH_POINTS[PATH_POINTS.length - 1].y, segment: PATH_SEGMENTS.length - 1 };
}

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pepeImageRef = useRef<HTMLImageElement | null>(null);
  
  // Load pepe fish image
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      pepeImageRef.current = img;
    };
    img.src = '/pepe-fish.png';
  }, []);
  
  // Game state
  const [turrets, setTurrets] = useState<Turret[]>(() =>
    TURRET_POSITIONS.map((pos, i) => ({
      id: `turret-${i}`,
      x: pos.x,
      y: pos.y,
      fireCooldown: 0,
      range: 100, // Slightly reduced range for more strategic placement
      damage: 10,
      level: 1,
    }))
  );
  
  const [enemies, setEnemies] = useState<BlockEnemy[]>([]);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  const [gameStats, setGameStats] = useState<GameStats>({
    score: 0,
    enemiesDefeated: 0,
    blocksProcessed: 0,
    totalTransactions: 0
  });
  
  const [isGameRunning, setIsGameRunning] = useState(false);
  const [lastBlockNumber, setLastBlockNumber] = useState<string>('');

  // Convert block data to enemies
  const createEnemiesFromBlock = useCallback((block: Block) => {
    if (block.transactions.length === 0) return [];
    
    const categories = categorizeTransactions(block.transactions);
    const newEnemies: BlockEnemy[] = [];
    
    Object.entries(categories).forEach(([categoryName, categoryData], index) => {
      if (categoryData.count > 0) {
        const category = categoryName as keyof typeof CATEGORY_CONFIG;
        const config = CATEGORY_CONFIG[category];
        const spawnY = 100 + (index * 120);
        
        const startPosition = getPositionFromPathProgress(0);
        const enemy: BlockEnemy = {
          id: `${block.hash}-${category}`,
          hp: config.hp + categoryData.count * 2, // Scale HP with transaction count
          maxHp: config.hp + categoryData.count * 2,
          x: startPosition.x - 30, // Start slightly before the path
          y: startPosition.y - 20,
          speed: config.speed * 0.008, // Adjust speed for path progress (smaller increments for smooth movement)
          width: 40 + Math.min(categoryData.count * 2, 40), // Scale size with transactions
          height: 40 + Math.min(categoryData.count * 2, 40),
          color: config.color,
          value: categoryData.count * 10,
          category,
          transactions: categoryData.transactions,
          blockNumber: block.number,
          pathProgress: -index * 0.1, // Stagger enemies so they don't spawn on top of each other
          currentSegment: 0
        };
        
        newEnemies.push(enemy);
      }
    });
    
    return newEnemies;
  }, []);

  // Fetch blocks and spawn enemies
  useEffect(() => {
    if (!isGameRunning) return;
    
    const fetchBlocks = async () => {
      try {
        const block = await getNextBlock();
        if (block && block.number !== lastBlockNumber) {
          const newEnemies = createEnemiesFromBlock(block);
          
          if (newEnemies.length > 0) {
            setEnemies(prev => [...prev, ...newEnemies]);
            setGameStats(prev => ({
              ...prev,
              blocksProcessed: prev.blocksProcessed + 1,
              totalTransactions: prev.totalTransactions + block.transactions.length
            }));
            setLastBlockNumber(block.number);
          }
        }
      } catch (error) {
        console.error('Error fetching block:', error);
      }
    };

    const interval = setInterval(fetchBlocks, 5000); // Fetch every 5 seconds
    return () => clearInterval(interval);
  }, [isGameRunning, lastBlockNumber, createEnemiesFromBlock]);

  // Game loop
  useEffect(() => {
    if (!isGameRunning) return;
    
    const gameLoop = setInterval(() => {
      // Move enemies along the path
      setEnemies(prev => prev
        .map(enemy => {
          const newProgress = Math.min(1, enemy.pathProgress + enemy.speed);
          const newPosition = getPositionFromPathProgress(newProgress);
          return {
            ...enemy,
            x: newPosition.x - enemy.width / 2,
            y: newPosition.y - enemy.height / 2,
            pathProgress: newProgress,
            currentSegment: newPosition.segment
          };
        })
        .filter(enemy => {
          if (enemy.hp <= 0) {
            setGameStats(stats => ({
              ...stats,
              score: stats.score + enemy.value,
              enemiesDefeated: stats.enemiesDefeated + 1
            }));
            return false;
          }
          return enemy.pathProgress < 1; // Remove when they reach the end
        })
      );

      // Move projectiles
      setProjectiles(prev => prev
        .map(projectile => {
          const dx = projectile.targetX - projectile.x;
          const dy = projectile.targetY - projectile.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          
          if (distance < projectile.speed) {
            return { ...projectile, x: projectile.targetX, y: projectile.targetY };
          }
          
          const ratio = projectile.speed / distance;
          return {
            ...projectile,
            x: projectile.x + dx * ratio,
            y: projectile.y + dy * ratio
          };
        })
        .filter(projectile => {
          const dx = projectile.targetX - projectile.x;
          const dy = projectile.targetY - projectile.y;
          return Math.sqrt(dx * dx + dy * dy) > 5;
        })
      );

      // Handle projectile hits
      setProjectiles(prev => {
        const remaining: Projectile[] = [];
        
        prev.forEach(projectile => {
          let hit = false;
          
          setEnemies(enemies => enemies.map(enemy => {
            if (!hit && 
                projectile.x >= enemy.x && 
                projectile.x <= enemy.x + enemy.width &&
                projectile.y >= enemy.y && 
                projectile.y <= enemy.y + enemy.height) {
              hit = true;
              return { ...enemy, hp: Math.max(0, enemy.hp - projectile.damage) };
            }
            return enemy;
          }));
          
          if (!hit) {
            remaining.push(projectile);
          }
        });
        
        return remaining;
      });

      // Turret AI and firing - Fixed to use current enemies state
      setEnemies(currentEnemies => {
        setTurrets(prev => prev.map(turret => {
          if (turret.fireCooldown > 0) {
            return { ...turret, fireCooldown: turret.fireCooldown - 1 };
          }

          // Find closest enemy in range using current enemies
          const target = currentEnemies.find(enemy => {
            const dx = enemy.x + enemy.width/2 - turret.x;
            const dy = enemy.y + enemy.height/2 - turret.y;
            const distance = Math.sqrt(dx * dx + dy * dy);
            return distance <= turret.range && enemy.hp > 0;
          });

          if (target) {
            const projectile: Projectile = {
              id: `${turret.id}-${Date.now()}`,
              x: turret.x,
              y: turret.y,
              targetX: target.x + target.width/2,
              targetY: target.y + target.height/2,
              speed: 8,
              damage: turret.damage,
              turretId: turret.id
            };
            
            setProjectiles(prev => [...prev, projectile]);
            return { ...turret, fireCooldown: 8 }; // Fire every ~0.13 seconds (much faster!)
          }

          return turret;
        }));
        
        return currentEnemies; // Return enemies unchanged
      });
    }, 1000 / 60); // 60 FPS

    return () => clearInterval(gameLoop);
  }, [isGameRunning]);

  // Render game
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      // Clear canvas
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      // Draw grid background
      ctx.strokeStyle = '#16213e';
      ctx.lineWidth = 1;
      for (let x = 0; x < CANVAS_WIDTH; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
      }
      for (let y = 0; y < CANVAS_HEIGHT; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(CANVAS_WIDTH, y);
        ctx.stroke();
      }

      // Draw the path
      ctx.strokeStyle = '#4A5568';
      ctx.lineWidth = 30;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(PATH_POINTS[0].x, PATH_POINTS[0].y);
      for (let i = 1; i < PATH_POINTS.length; i++) {
        ctx.lineTo(PATH_POINTS[i].x, PATH_POINTS[i].y);
      }
      ctx.stroke();

      // Draw path border
      ctx.strokeStyle = '#2D3748';
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.moveTo(PATH_POINTS[0].x, PATH_POINTS[0].y);
      for (let i = 1; i < PATH_POINTS.length; i++) {
        ctx.lineTo(PATH_POINTS[i].x, PATH_POINTS[i].y);
      }
      ctx.stroke();

      // Draw path center line
      ctx.strokeStyle = '#4A5568';
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(PATH_POINTS[0].x, PATH_POINTS[0].y);
      for (let i = 1; i < PATH_POINTS.length; i++) {
        ctx.lineTo(PATH_POINTS[i].x, PATH_POINTS[i].y);
      }
      ctx.stroke();

      // Draw start and end markers
      ctx.fillStyle = '#48BB78';
      ctx.beginPath();
      ctx.arc(PATH_POINTS[0].x, PATH_POINTS[0].y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.font = '12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('START', PATH_POINTS[0].x, PATH_POINTS[0].y + 4);

      ctx.fillStyle = '#F56565';
      ctx.beginPath();
      ctx.arc(PATH_POINTS[PATH_POINTS.length - 1].x, PATH_POINTS[PATH_POINTS.length - 1].y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'white';
      ctx.fillText('END', PATH_POINTS[PATH_POINTS.length - 1].x, PATH_POINTS[PATH_POINTS.length - 1].y + 4);

      // Draw enemies
      enemies.forEach(enemy => {
        // Draw pepe fish image if loaded, otherwise fallback to colored rectangle
        if (pepeImageRef.current) {
          // Apply color tint to match category
          ctx.save();
          
          // Create a tinted version by drawing the image with globalCompositeOperation
          ctx.drawImage(pepeImageRef.current, enemy.x, enemy.y, enemy.width, enemy.height);
          
          // Apply color overlay
          ctx.globalCompositeOperation = 'multiply';
          ctx.fillStyle = enemy.color;
          ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
          
          // Reset composite operation and apply screen blend for brightness
          ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = enemy.color;
          ctx.globalAlpha = 0.3;
          ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
          
          ctx.restore();
        } else {
          // Fallback to colored rectangle if image not loaded
          ctx.fillStyle = enemy.color;
          ctx.fillRect(enemy.x, enemy.y, enemy.width, enemy.height);
        }
        
        // Health bar
        const healthBarWidth = enemy.width;
        const healthBarHeight = 6;
        const healthPercentage = enemy.hp / enemy.maxHp;
        
        ctx.fillStyle = '#333';
        ctx.fillRect(enemy.x, enemy.y - 12, healthBarWidth, healthBarHeight);
        
        ctx.fillStyle = healthPercentage > 0.5 ? '#4CAF50' : healthPercentage > 0.25 ? '#FFC107' : '#F44336';
        ctx.fillRect(enemy.x, enemy.y - 12, healthBarWidth * healthPercentage, healthBarHeight);
        
        // Category label
        ctx.fillStyle = 'white';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.category.toUpperCase(), enemy.x + enemy.width/2, enemy.y + enemy.height/2 + 4);
        
        // Transaction count
        ctx.font = '10px monospace';
        ctx.fillText(`${enemy.transactions.length} txs`, enemy.x + enemy.width/2, enemy.y + enemy.height + 16);
      });

      // Draw turrets
      turrets.forEach(turret => {
        // Turret base
        ctx.fillStyle = '#2196F3';
        ctx.beginPath();
        ctx.arc(turret.x, turret.y, 20, 0, Math.PI * 2);
        ctx.fill();
        
        // Turret cannon
        ctx.fillStyle = '#1976D2';
        ctx.fillRect(turret.x - 3, turret.y - 25, 6, 15);
        
        // Range indicator (when debugging)
        if (isGameRunning) {
          ctx.strokeStyle = 'rgba(33, 150, 243, 0.2)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(turret.x, turret.y, turret.range, 0, Math.PI * 2);
          ctx.stroke();
        }
        
        // Turret level
        ctx.fillStyle = 'white';
        ctx.font = '12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`L${turret.level}`, turret.x, turret.y + 5);
      });

      // Draw projectiles
      projectiles.forEach(projectile => {
        ctx.fillStyle = '#FFC107';
        ctx.beginPath();
        ctx.arc(projectile.x, projectile.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw UI
      ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
      ctx.fillRect(10, 10, 300, 120);
      
      ctx.fillStyle = 'white';
      ctx.font = '16px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`Score: ${gameStats.score}`, 20, 35);
      ctx.fillText(`Enemies Defeated: ${gameStats.enemiesDefeated}`, 20, 55);
      ctx.fillText(`Blocks Processed: ${gameStats.blocksProcessed}`, 20, 75);
      ctx.fillText(`Total Transactions: ${gameStats.totalTransactions}`, 20, 95);
      ctx.fillText(`Active Enemies: ${enemies.length}`, 20, 115);
    };

    const animationFrame = requestAnimationFrame(() => render());
    return () => cancelAnimationFrame(animationFrame);
  }, [enemies, turrets, projectiles, gameStats, isGameRunning]);

  return (
    <div className="flex flex-col items-center p-4 bg-gray-900 min-h-screen">
      <div className="mb-4">
        <h1 className="text-3xl font-bold text-white mb-4">Monad Tower Defense</h1>
        <div className="flex gap-4 mb-4">
          <button
            onClick={() => setIsGameRunning(!isGameRunning)}
            className={`px-6 py-2 rounded font-medium ${
              isGameRunning 
                ? 'bg-red-600 hover:bg-red-700 text-white' 
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
          >
            {isGameRunning ? 'Pause Game' : 'Start Game'}
          </button>
          <button
            onClick={() => {
              setEnemies([]);
              setProjectiles([]);
              setGameStats({ score: 0, enemiesDefeated: 0, blocksProcessed: 0, totalTransactions: 0 });
              setLastBlockNumber('');
            }}
            className="px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded font-medium"
          >
            Reset Game
          </button>
        </div>
        
        {/* Legend */}
        <div className="flex flex-wrap gap-4 mb-4 text-white text-sm">
          {Object.entries(CATEGORY_CONFIG).map(([category, config]) => (
            <div key={category} className="flex items-center gap-2">
              <div 
                className="w-4 h-4 rounded" 
                style={{ backgroundColor: config.color }}
              />
              <span className="capitalize">{category}</span>
            </div>
          ))}
        </div>
      </div>
      
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="border border-gray-700 rounded-lg bg-gray-800"
        style={{ maxWidth: '100%', height: 'auto' }}
      />
      
      <div className="mt-4 text-white text-sm max-w-4xl text-center">
        <p>🎯 Tower Defense powered by Monad blockchain! Enemies follow a winding path with 3 right turns and 1 left turn.</p>
        <p>🏗️ 8 strategically placed turrets defend against blockchain-based enemies spawned from real transaction data.</p>
        <p>💎 NFT (red), 💸 Transfer (teal), 🔄 Swap (blue), 🔒 Stake (green), ⚡ Others (yellow)</p>
      </div>
    </div>
  );
} 