import React, { useState } from 'react';

interface Point {
  id: string;
  x: number;
  y: number;
  label: string;
  data?: Record<string, unknown>;
}

interface BlobProps {
  size: number;
  points: Point[];
  onPointClick: (pointId: string) => void;
  label: string;
}

const InteractiveBlob: React.FC<BlobProps> = ({
  size,
  points,
  onPointClick,
  label,
}) => {
  const [hoveredPoint, setHoveredPoint] = useState<string | null>(null);
  const centerX = size / 2;
  const centerY = size / 2;
  const radius = size * 0.4;

  // Generate blob path
  const generateBlobPath = () => {
    // Create more circular blob shape with subtle variations
    let path = `M ${centerX + radius * Math.cos(0)} ${centerY + radius * Math.sin(0)}`;
    
    const numPoints = 12; // More points for smoother circle
    for (let i = 1; i <= numPoints; i++) {
      const angle = (i * 2 * Math.PI) / numPoints;
      const prevAngle = ((i - 1) * 2 * Math.PI) / numPoints;
      
      // Smaller random variation for more circular shape
      const radiusVariation = radius * (0.95 + Math.random() * 0.1);
      
      // Control points closer to circle
      const cp1x = centerX + radius * 1.1 * Math.cos(prevAngle + Math.PI / numPoints);
      const cp1y = centerY + radius * 1.1 * Math.sin(prevAngle + Math.PI / numPoints);
      const cp2x = centerX + radius * 1.1 * Math.cos(angle - Math.PI / numPoints);
      const cp2y = centerY + radius * 1.1 * Math.sin(angle - Math.PI / numPoints);
      
      // End point
      const x = centerX + radiusVariation * Math.cos(angle);
      const y = centerY + radiusVariation * Math.sin(angle);

      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${x} ${y}`;
    }

    path += ' Z';
    return path;
  };

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute top-0 left-0"
      >
        {/* Blob shape with gradient */}
        <defs>
          <linearGradient id={`blob-gradient-${label}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#836EF9', stopOpacity: 0.8 }} />
            <stop offset="100%" style={{ stopColor: '#200052', stopOpacity: 0.9 }} />
          </linearGradient>
        </defs>
        
        <path
          d={generateBlobPath()}
          fill={`url(#blob-gradient-${label})`}
          stroke="#836EF9"
          strokeWidth="1.5"
          className="transition-all duration-300"
          style={{ filter: 'drop-shadow(0 4px 8px rgba(131, 110, 249, 0.2))' }}
        />

        {/* Transaction dots */}
        {points.map((point) => (
          <g key={point.id}>
            <circle
              cx={point.x}
              cy={point.y}
              r={4}
              fill={hoveredPoint === point.id ? '#FFFFFF' : '#200052'}
              className="cursor-pointer transition-all duration-200 hover:scale-150"
              onClick={() => onPointClick(point.id)}
              onMouseEnter={() => setHoveredPoint(point.id)}
              onMouseLeave={() => setHoveredPoint(null)}
              style={{ 
                filter: hoveredPoint === point.id ? 'drop-shadow(0 0 4px rgba(255, 255, 255, 0.5))' : 'none',
              }}
            />
            {hoveredPoint === point.id && point.label && (
              <text
                x={point.x}
                y={point.y - 10}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="12"
                className="font-mono"
              >
                {point.label}
              </text>
            )}
          </g>
        ))}

        {/* Label */}
        <text
          x={size / 2}
          y={size / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fill="#FFFFFF"
          className="text-lg font-medium"
          style={{ textShadow: '0 1px 2px rgba(0, 0, 0, 0.3)' }}
        >
          {label}
        </text>
      </svg>
    </div>
  );
};

export default InteractiveBlob; 