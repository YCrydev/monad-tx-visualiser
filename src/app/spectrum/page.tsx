'use client';

import React, { useState } from 'react';
import TransactionSpectrum, { Transaction } from '../../components/TransactionSpectrum';

export default function SpectrumPage() {
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [animationSpeed, setAnimationSpeed] = useState(1);

  const handleTransactionClick = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
            Monad Transaction Spectrum
          </h1>
          <p className="text-gray-400 text-lg">
            Real-time visualization of Monad blockchain transactions flowing upward in vertical lanes
          </p>
        </div>

        {/* Controls */}
        <div className="mb-6 flex items-center gap-6">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-300">Animation Speed:</label>
            <input
              type="range"
              min="0.1"
              max="3"
              step="0.1"
              value={animationSpeed}
              onChange={(e) => setAnimationSpeed(parseFloat(e.target.value))}
              className="w-32"
            />
            <span className="text-xs text-gray-400">{animationSpeed}x</span>
          </div>
          
          <div className="text-sm text-gray-400">
            💡 Hover over blocks to see transaction details
          </div>
        </div>

        {/* Main Visualization */}
        <div className="flex gap-8">
          <div className="flex-1">
            <TransactionSpectrum
              width={800}
              height={600}
              animationSpeed={animationSpeed}
              onTransactionClick={handleTransactionClick}
              className="mx-auto"
            />
          </div>

          {/* Transaction Details Panel */}
          <div className="w-80">
            <div className="bg-gray-900 rounded-lg p-6 border border-gray-700">
              <h2 className="text-xl font-bold mb-4 text-blue-400">Transaction Details</h2>
              {selectedTransaction ? (
                <div className="space-y-3 font-mono text-sm">
                  <div>
                    <span className="text-gray-400">TX Hash:</span>
                    <div className="text-xs text-green-400 break-all">{selectedTransaction.hash}</div>
                  </div>
                  <div>
                    <span className="text-gray-400">Type:</span>
                    <div className="text-purple-400">{selectedTransaction.type}</div>
                  </div>
                  <div>
                    <span className="text-gray-400">From:</span>
                    <div className="text-xs text-blue-400 break-all">{selectedTransaction.from}</div>
                  </div>
                  <div>
                    <span className="text-gray-400">To:</span>
                    <div className="text-xs text-orange-400 break-all">{selectedTransaction.to}</div>
                  </div>
                  <div>
                    <span className="text-gray-400">Value:</span>
                    <div className="text-yellow-400">{parseInt(selectedTransaction.value || '0', 16) / 1e18} MON</div>
                  </div>
                  <div>
                    <span className="text-gray-400">Gas:</span>
                    <div className="text-red-400">{parseInt(selectedTransaction.gas || '0', 16).toLocaleString()}</div>
                  </div>
                  <div>
                    <span className="text-gray-400">Timestamp:</span>
                    <div className="text-gray-300">{new Date(selectedTransaction.timestamp).toLocaleString()}</div>
                  </div>
                  {selectedTransaction.isHighValue && (
                    <div className="bg-yellow-900/20 border border-yellow-600 rounded p-2">
                      <div className="text-yellow-400 font-bold">⚡ High Value Transaction</div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-gray-500 text-center py-8">
                  Click on a transaction block to view details
                </div>
              )}
            </div>


          </div>
        </div>

        {/* Description */}
        <div className="mt-8 bg-gray-900 rounded-lg p-6 border border-gray-700">
          <h2 className="text-xl font-bold mb-4 text-purple-400">How it Works</h2>
          <div className="grid md:grid-cols-2 gap-6 text-sm text-gray-300">
            <div>
              <h3 className="font-bold mb-2 text-blue-400">Visualization</h3>
              <ul className="space-y-1">
                <li>• Each vertical lane represents a transaction type</li>
                <li>• Thick blocks flow upward representing groups of transactions</li>
                <li>• Block height correlates to transaction count</li>
                <li>• White tick marks show individual transactions</li>
                <li>• High-value transactions pulse with glow effects</li>
              </ul>
            </div>
            <div>
              <h3 className="font-bold mb-2 text-green-400">Interaction</h3>
              <ul className="space-y-1">
                <li>• Hover over blocks to see detailed tooltips</li>
                <li>• Click blocks to view full transaction details</li>
                <li>• Adjust animation speed with the slider</li>
                <li>• Color legend shows transaction type mapping</li>
                <li>• Real-time statistics update continuously</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 