'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function Navbar() {
  const pathname = usePathname();

  const isActive = (path: string) => {
    return pathname === path ? 'text-purple-300 border-b-2 border-purple-300' : 'text-purple-400 hover:text-purple-300';
  };

  return (
    <nav className="fixed top-0 left-0 right-0 bg-black bg-opacity-90 p-4 z-50 border-b border-purple-900">
      <div className="flex justify-center space-x-6">
        <Link 
          href="/dashboard" 
          className={`font-mono transition-opacity duration-200 ${isActive('/dashboard')}`}
        >
          Dashboard
        </Link>
        <Link 
          href="/monad" 
          className={`font-mono transition-opacity duration-200 ${isActive('/monad')}`}
        >
          Monad View
        </Link>
        {/* <Link 
          href="/radar" 
          className={`font-mono transition-opacity duration-200 ${isActive('/radar')}`}
        >
          Radar View
        </Link>
        <Link 
          href="/polar" 
          className={`font-mono transition-opacity duration-200 ${isActive('/polar')}`}
        >
          Polar View
        </Link> */}
        <Link 
          href="/tetris" 
          className={`font-mono transition-opacity duration-200 ${isActive('/tetris')}`}
        >
          Tx Tetris
        </Link>
        {/* <Link 
          href="/tower-defense" 
          className={`font-mono transition-opacity duration-200 ${isActive('/tower-defense')}`}
        >
          Tower Defense
        </Link> */}
        <Link 
          href="/combined" 
          className={`font-mono transition-opacity duration-200 ${isActive('/combined')}`}
        >
          Combined View
        </Link>
        <Link 
          href="/globe" 
          className={`font-mono transition-opacity duration-200 ${isActive('/globe')}`}
        >
          Globe View
        </Link>
        
      </div>
    </nav>
  );
} 