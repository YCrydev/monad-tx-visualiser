'use client';

import { useRef, useEffect, useState } from 'react';
import Globe from 'globe.gl';
import { realValidatorData } from '../data/validatorData';

// Real Monad validator data
interface Validator {
  id: string;
  lat: number;
  lng: number;
  name: string;
  status: 'active' | 'inactive';
  stake: number;
  color?: string;
  size?: number;
  address?: string;
  country?: string;
  countryCode?: string;
  isp?: string;
  org?: string;
  node_id?: string;
}

// Transform real data to our Validator interface
const monadValidators: Validator[] = realValidatorData.data.map((validator, index) => ({
  id: validator.node_id || validator.val_index.toString(),
  lat: validator.lat,
  lng: validator.lon,
  name: `${validator.city}, ${validator.country}`,
  status: 'active' as const, // All validators in the data appear to be active
  stake: validator.stake,
  address: validator.address,
  country: validator.country,
  countryCode: validator.countryCode,
  isp: validator.isp,
  org: validator.org,
  node_id: validator.node_id,
  color: '#00ff88', // Active green color
  size: 0.3 // Consistent size for all validators
}));

// Connection arcs between validators
const getValidatorConnections = (validators: Validator[]): any[] => {
  const activeValidators = validators.filter(v => v.status === 'active');
  const connections: any[] = [];
  
  // Create connections between geographically close validators
  for (let i = 0; i < activeValidators.length; i++) {
    for (let j = i + 1; j < activeValidators.length; j++) {
      const v1 = activeValidators[i];
      const v2 = activeValidators[j];
      
      // Calculate distance between validators
      const distance = Math.sqrt(
        Math.pow(v1.lat - v2.lat, 2) + Math.pow(v1.lng - v2.lng, 2)
      );
      
      // Create connection if validators are within reasonable distance
      if (distance < 30) { // Adjust threshold as needed
        connections.push({
          startLat: v1.lat,
          startLng: v1.lng,
          endLat: v2.lat,
          endLng: v2.lng,
          color: '#00ff88aa',
          stroke: 2
        });
      }
    }
  }
  
  return connections.slice(0, 50); // Limit connections to avoid clutter
};

interface Globe3DProps {
  height?: number;
  width?: number;
}

export default function Globe3D({ height = 600, width = 600 }: Globe3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<any>(null);

  useEffect(() => {
    if (!mountRef.current || typeof window === 'undefined') return;

    // Initialize globe.gl
    const globe = new Globe(mountRef.current)
      .globeImageUrl('//unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
      .bumpImageUrl('//unpkg.com/three-globe/example/img/earth-topology.png')
      .backgroundImageUrl('//unpkg.com/three-globe/example/img/night-sky.png')
      .width(width)
      .height(height);

    globeRef.current = globe;

    // Add validator points
    globe
      .pointsData(monadValidators)
      .pointLat('lat')
      .pointLng('lng')
      .pointColor((d: any) => d.color)
      .pointAltitude(0.02)
      .pointRadius((d: any) => d.size)
      .pointLabel((d: any) => {
        const validator = d as Validator;
        return `
          <div style="background: rgba(0,0,0,0.8); color: white; padding: 12px; border-radius: 8px; font-family: monospace; font-size: 12px; max-width: 250px;">
            <div style="color: #00ff88; font-weight: bold; margin-bottom: 8px;">${validator.name}</div>
            <div style="margin-bottom: 4px;"><strong>Status:</strong> <span style="color: #00ff88;">Active</span></div>
            <div style="margin-bottom: 4px;"><strong>Stake:</strong> ${validator.stake} MONAD</div>
            <div style="margin-bottom: 4px;"><strong>ISP:</strong> ${validator.isp || 'N/A'}</div>
            <div style="margin-bottom: 4px;"><strong>Organization:</strong> ${validator.org || 'N/A'}</div>
            <div style="font-size: 10px; color: #888; word-break: break-all;"><strong>Address:</strong> ${validator.address}</div>
          </div>
        `;
      })
      .onPointClick((point: any) => {
        console.log('Validator clicked:', point);
      });

    // Add connection arcs
    const connections = getValidatorConnections(monadValidators);
    globe
      .arcsData(connections)
      .arcStartLat('startLat')
      .arcStartLng('startLng')
      .arcEndLat('endLat')
      .arcEndLng('endLng')
      .arcColor((d: any) => d.color)
      .arcStroke((d: any) => d.stroke)
      .arcDashLength(0.4)
      .arcDashGap(0.2)
      .arcDashAnimateTime(2000);

    // Auto-rotate
    globe.controls().autoRotate = true;
    globe.controls().autoRotateSpeed = 0.5;

    // Clean up
    return () => {
      if (globeRef.current) {
        globeRef.current._destructor?.();
      }
    };
  }, [width, height]);

  const totalValidators = monadValidators.length;
  const activeValidators = monadValidators.filter(v => v.status === 'active').length;
  const totalStake = monadValidators.reduce((sum, v) => sum + v.stake, 0);

  return (
    <div className="relative">
      <div ref={mountRef} />
      
      {/* Stats overlay */}
      <div className="absolute top-4 left-4 bg-black/80 text-white p-4 rounded-lg font-mono text-sm">
        <div className="space-y-2">
          <div className="text-green-400 font-bold">Monad Network</div>
          <div>Total Validators: <span className="text-blue-400">{totalValidators}</span></div>
          <div>Active: <span className="text-green-400">{activeValidators}</span></div>
          <div>Total Stake: <span className="text-yellow-400">{totalStake} MONAD</span></div>
        </div>
      </div>

      {/* Controls */}
      <div className="absolute top-4 right-4 bg-black/80 text-white p-4 rounded-lg">
        <div className="text-xs space-y-1">
          <div>🖱️ Click & drag to rotate</div>
          <div>🔍 Scroll to zoom</div>
          <div>📍 Hover pins for details</div>
        </div>
      </div>
    </div>
  );
} 