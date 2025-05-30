import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

export default function Navbar() {
  const pathname = usePathname();

  const isActive = (path: string) => {
    return pathname === path ? 'text-purple-300 border-b-2 border-purple-300' : 'text-purple-400 hover:text-purple-300';
  };

  return (
    <nav className="fixed top-0 left-0 right-0 bg-black bg-opacity-90 p-4 z-50 border-b border-purple-900">
      <div className="flex justify-center space-x-6">
        <Link 
          href="/" 
          className={`font-mono transition-opacity duration-200 ${isActive('/')}`}
        >
          Main View
        </Link>
        <Link 
          href="/bubble" 
          className={`font-mono transition-opacity duration-200 ${isActive('/bubble')}`}
        >
          Bubble View
        </Link>
        <Link 
          href="/circle" 
          className={`font-mono transition-opacity duration-200 ${isActive('/circle')}`}
        >
          Circle View
        </Link>
        <Link 
          href="/monad" 
          className={`font-mono transition-opacity duration-200 ${isActive('/monad')}`}
        >
          Monad View
        </Link>
        <Link 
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
        </Link>
        
      </div>
    </nav>
  );
} 