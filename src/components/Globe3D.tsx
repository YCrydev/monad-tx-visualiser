'use client';

import { useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sphere, Html } from '@react-three/drei';
import * as THREE from 'three';

// Mock validator data - replace with real data from your API
interface Validator {
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  status: 'active' | 'inactive';
  stake: number;
}

const mockValidators: Validator[] = [
  { id: '1', latitude: 40.7128, longitude: -74.0060, name: 'New York', status: 'active', stake: 1000 },
  { id: '2', latitude: 51.5074, longitude: -0.1278, name: 'London', status: 'active', stake: 800 },
  { id: '3', latitude: 35.6762, longitude: 139.6503, name: 'Tokyo', status: 'active', stake: 1200 },
  { id: '4', latitude: -33.8688, longitude: 151.2093, name: 'Sydney', status: 'inactive', stake: 600 },
  { id: '5', latitude: 37.7749, longitude: -122.4194, name: 'San Francisco', status: 'active', stake: 1500 },
  { id: '6', latitude: 55.7558, longitude: 37.6176, name: 'Moscow', status: 'active', stake: 900 },
  { id: '7', latitude: -23.5505, longitude: -46.6333, name: 'São Paulo', status: 'active', stake: 700 },
  { id: '8', latitude: 1.3521, longitude: 103.8198, name: 'Singapore', status: 'active', stake: 1100 },
  { id: '9', latitude: 52.5200, longitude: 13.4050, name: 'Berlin', status: 'active', stake: 850 },
  { id: '10', latitude: 19.4326, longitude: -99.1332, name: 'Mexico City', status: 'active', stake: 650 },
];

// Convert lat/lng to 3D coordinates on sphere
function latLngToVector3(lat: number, lng: number, radius: number = 2): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  
  return new THREE.Vector3(x, y, z);
}

// Individual validator pin component
function ValidatorPin({ validator }: { validator: Validator }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [clicked, setClicked] = useState(false);
  
  const position = latLngToVector3(validator.latitude, validator.longitude);
  
  useFrame((state) => {
    if (meshRef.current) {
      // Gentle pulsing animation
      const scale = hovered ? 1.2 + Math.sin(state.clock.elapsedTime * 3) * 0.1 : 1;
      meshRef.current.scale.setScalar(scale);
    }
  });
  
  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
        onClick={() => setClicked(!clicked)}
      >
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshStandardMaterial 
          color={validator.status === 'active' ? '#00ff88' : '#ff4444'}
          emissive={validator.status === 'active' ? '#00ff88' : '#ff4444'}
          emissiveIntensity={hovered ? 0.5 : 0.2}
        />
      </mesh>
      
      {/* Validator info on hover */}
      {hovered && (
        <Html center>
          <div className="bg-black/80 text-white p-2 rounded text-xs whitespace-nowrap pointer-events-none">
            <div className="font-bold">{validator.name}</div>
            <div>Status: {validator.status}</div>
            <div>Stake: {validator.stake} MON</div>
          </div>
        </Html>
      )}
      
      {/* Pulsing ring for active validators */}
      {validator.status === 'active' && (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.08, 0.12, 16]} />
          <meshBasicMaterial 
            color="#00ff88" 
            transparent 
            opacity={0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

// Earth globe component
function EarthGlobe() {
  const meshRef = useRef<THREE.Mesh>(null);
  const [earthTexture, setEarthTexture] = useState<THREE.Texture | null>(null);
  
  useEffect(() => {
    // Create a simple earth-like texture
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    if (ctx) {
      // Create a gradient for the earth
      const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      gradient.addColorStop(0, '#1a4f7a');
      gradient.addColorStop(0.5, '#2d5a87');
      gradient.addColorStop(1, '#1a4f7a');
      
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Add some continent-like shapes
      ctx.fillStyle = '#2d5a2d';
      ctx.fillRect(100, 100, 200, 150);
      ctx.fillRect(400, 200, 300, 100);
      ctx.fillRect(700, 50, 150, 200);
      ctx.fillRect(50, 300, 180, 100);
      ctx.fillRect(500, 350, 220, 120);
      
      const texture = new THREE.CanvasTexture(canvas);
      setEarthTexture(texture);
    }
  }, []);
  
  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[2, 64, 64]} />
      <meshStandardMaterial 
        map={earthTexture}
        color="#4a90e2"
        roughness={0.8}
        metalness={0.1}
      />
    </mesh>
  );
}

// Main Globe Scene component
function GlobeScene() {
  const { camera } = useThree();
  
  useEffect(() => {
    camera.position.set(0, 0, 6);
  }, [camera]);
  
  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 10, 5]} intensity={1} />
      <pointLight position={[-10, -10, -5]} intensity={0.5} />
      
      {/* Earth Globe */}
      <EarthGlobe />
      
      {/* Validator Pins */}
      {mockValidators.map((validator) => (
        <ValidatorPin key={validator.id} validator={validator} />
      ))}
      
      {/* Orbit Controls for interaction */}
      <OrbitControls 
        enableZoom={true}
        enablePan={false}
        enableRotate={true}
        autoRotate={true}
        autoRotateSpeed={0.5}
        minDistance={3}
        maxDistance={10}
        mouseButtons={{
          LEFT: THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN
        }}
      />
    </>
  );
}

// Main component
export default function Globe3D() {
  const [stats, setStats] = useState({
    activeValidators: mockValidators.filter(v => v.status === 'active').length,
    totalValidators: mockValidators.length,
    totalStake: mockValidators.reduce((sum, v) => sum + v.stake, 0),
  });
  
  return (
    <div className="w-full h-full flex flex-col items-center">
      {/* Stats */}
      <div className="text-white mb-4 text-center">
        <h2 className="text-2xl font-bold mb-2">Global Validator Network</h2>
        <div className="flex gap-6 text-sm">
          <div>Active: <span className="text-green-400">{stats.activeValidators}</span></div>
          <div>Total: <span className="text-blue-400">{stats.totalValidators}</span></div>
          <div>Total Stake: <span className="text-purple-400">{stats.totalStake} MON</span></div>
        </div>
      </div>
      
      {/* 3D Globe */}
      <div className="w-full h-96 md:h-[500px]">
        <Canvas>
          <GlobeScene />
        </Canvas>
      </div>
      
      {/* Controls info */}
      <div className="text-white/60 text-xs mt-2 text-center">
        <p>Click and drag to rotate • Scroll to zoom • Hover pins for details</p>
      </div>
    </div>
  );
} 