'use client';

import { useEffect, useRef } from 'react';
import Navbar from '@/components/Navbar';
import TxTetrisGame from '@/components/TxTetrisGame';

export default function TxTetrisPage() {
  return (
    <main className="min-h-screen bg-black text-white">
      <Navbar />
      
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text text-transparent">
            Tx Tetris
          </h1>
          <p className="text-lg text-gray-300 max-w-3xl mx-auto">
            Watch blockchain blocks fall as tetrominoes! They only lock in place when the confirmation line reaches them. 
            Faster chains clear lines sooner, making the game more dynamic.
          </p>
        </div>

        <div className="flex justify-center items-center">
          <TxTetrisGame />
        </div>

        <div className="mt-8 text-center">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            <div className="bg-gray-900 p-6 rounded-lg">
              <h3 className="text-lg font-bold mb-2 text-purple-400">How It Works</h3>
              <p className="text-sm text-gray-300">
                Each falling tetromino represents a blockchain block. Pieces only lock when the confirmation line reaches them.
              </p>
            </div>
            <div className="bg-gray-900 p-6 rounded-lg">
              <h3 className="text-lg font-bold mb-2 text-blue-400">Confirmation System</h3>
              <p className="text-sm text-gray-300">
                The rising confirmation line simulates network confirmations. Blocks need confirmations to be finalized.
              </p>
            </div>
            <div className="bg-gray-900 p-6 rounded-lg">
              <h3 className="text-lg font-bold mb-2 text-green-400">Dynamic Speed</h3>
              <p className="text-sm text-gray-300">
                Game speed adjusts based on blockchain activity. More transactions = faster confirmation line movement.
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
} 