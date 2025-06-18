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
  isHighlighted?: boolean;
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
  size: 0.3, // Consistent size for all validators
  isHighlighted: false
}));

interface Globe3DProps {
  height?: number;
  width?: number;
}

export default function Globe3D({ height = 600, width = 600 }: Globe3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const globeRef = useRef<any>(null);
  const [highlightedValidator, setHighlightedValidator] = useState<string | null>(null);

  useEffect(() => {
    if (!mountRef.current || typeof window === 'undefined') return;

    // Initialize globe.gl
    const globe = new Globe(mountRef.current)
      .globeImageUrl('//unpkg.com/three-globe/example/img/earth-blue-marble.jpg')
      .bumpImageUrl('//unpkg.com/three-globe/example/img/earth-topology.png')
      .width(width)
      .height(height);

    // Apply grayscale filter to the earth
    globe.scene().children.forEach((child: any) => {
      if (child.material && child.material.map) {
        // Apply grayscale filter using CSS-like filter
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (ctx && child.material.map.image) {
          canvas.width = child.material.map.image.width;
          canvas.height = child.material.map.image.height;
          ctx.filter = 'grayscale(100%)';
          ctx.drawImage(child.material.map.image, 0, 0);
          child.material.map.image = canvas;
          child.material.map.needsUpdate = true;
        }
      }
    });

    globeRef.current = globe;

    // Add validator points with dynamic highlighting
    globe
      .pointsData(monadValidators)
      .pointLat('lat')
      .pointLng('lng')
      .pointColor((d: any) => {
        const validator = d as Validator;
        return highlightedValidator === validator.id ? '#00FFFF' : '#00ff88';
      })
      .pointAltitude((d: any) => {
        const validator = d as Validator;
        return highlightedValidator === validator.id ? 0.5 : 0.02;
      })
      .pointRadius((d: any) => {
        const validator = d as Validator;
        return highlightedValidator === validator.id ? 1.5 : 0.3;
      })
      .pointLabel((d: any) => {
        const validator = d as Validator;
        return `
          <div style="background: rgba(0,0,0,0.8); color: white; padding: 12px; border-radius: 8px; font-family: monospace; font-size: 12px; max-width: 250px;">
            <div style="color: ${highlightedValidator === validator.id ? '#00FFFF' : '#00ff88'}; font-weight: bold; margin-bottom: 8px;">${validator.name}</div>
            <div style="margin-bottom: 4px;"><strong>Status:</strong> <span style="color: #00ff88;">Active</span></div>
            <div style="margin-bottom: 4px;"><strong>Stake:</strong> ${validator.stake} MONAD</div>
            <div style="margin-bottom: 4px;"><strong>ISP:</strong> ${validator.isp || 'N/A'}</div>
            <div style="margin-bottom: 4px;"><strong>Organization:</strong> ${validator.org || 'N/A'}</div>
            <div style="font-size: 10px; color: #888; word-break: break-all;"><strong>Address:</strong> ${validator.address}</div>
            ${highlightedValidator === validator.id ? '<div style="color: #00FFFF; font-weight: bold; margin-top: 8px;">🔥 HIGHLIGHTED</div>' : ''}
          </div>
        `;
      })
      .onPointClick((point: any) => {
        console.log('Validator clicked:', point);
      });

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

  // Update points when highlighted validator changes (without reloading globe)
  useEffect(() => {
    if (globeRef.current && highlightedValidator) {
      // Update the points data to trigger re-render of points only
      globeRef.current.pointsData([...monadValidators]);
      
      // Find the highlighted validator
      const highlightedValidatorData = monadValidators.find(v => v.id === highlightedValidator);
      if (highlightedValidatorData) {
        // Navigate to the highlighted validator with smooth animation
        globeRef.current.pointOfView({
          lat: highlightedValidatorData.lat,
          lng: highlightedValidatorData.lng,
          altitude: 2.5 // Zoom level - lower is closer
        }, 1000); // Animation duration in ms
      }
    }
  }, [highlightedValidator]);

  // Random point highlighting every second
  useEffect(() => {
    const interval = setInterval(() => {
      const randomIndex = Math.floor(Math.random() * monadValidators.length);
      const randomValidator = monadValidators[randomIndex];
      setHighlightedValidator(randomValidator.id);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const totalValidators = monadValidators.length;
  const activeValidators = monadValidators.filter(v => v.status === 'active').length;
  const totalStake = monadValidators.reduce((sum, v) => sum + v.stake, 0);

  return (
    <div className="relative">
      <div ref={mountRef} />
    </div>
  );
} 