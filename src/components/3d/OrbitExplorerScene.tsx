import React, { useMemo, useEffect } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Line, Html, Ring } from '@react-three/drei';
import * as THREE from 'three';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import type { Song } from '../../data/mockData';
import { useThemeContext } from '../../context/ThemeContext';

// Helper to calculate similarity distance (lower diff = closer)
function calculateConcentricPosition(song: Song, focalSong: Song): [number, number, number] {
  if (song.id === focalSong.id) return [0, 0, 0];
  
  const dna1 = song.tuneDNA;
  const dna2 = focalSong.tuneDNA;
  
  let diff = 0;
  diff += Math.abs(dna1.energy - dna2.energy);
  diff += Math.abs(dna1.emotion - dna2.emotion);
  diff += Math.abs(dna1.danceability - dna2.danceability);
  diff += Math.abs(dna1.complexity - dna2.complexity);
  diff += Math.abs(dna1.tempo - dna2.tempo);
  diff += Math.abs(dna1.instrumentDensity - dna2.instrumentDensity);
  diff += Math.abs(dna1.instrumentalness - dna2.instrumentalness);
  
  // Base radius derived from similarity difference
  const radius = Math.max(10, diff * 0.35); 
  
  // Use original deterministic positions to distribute angle evenly
  // Modulo prevents giant numbers, multiplier spreads them
  const theta = (Math.abs(song.positionX) * 123.45) % (Math.PI * 2);
  
  const x = radius * Math.cos(theta);
  const z = radius * Math.sin(theta);
  
  // Slight vertical variance for 3D depth, but keep it mostly a flat solar system
  const y = (song.positionY % 15) - 7.5;
  
  return [x, y, z];
}

const StarNode = ({ song, position, isFaded }: { song: Song, position: [number, number, number], isFaded: boolean }) => {
  const { activeSong, setActiveSong, hoveredSong, setHoveredSong } = useThemeContext();
  const isActive = activeSong?.id === song.id;
  const isHovered = hoveredSong?.id === song.id;
  
  const color = song.color;

  return (
    <group position={position}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          setActiveSong(song);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (!isFaded) {
            setHoveredSong(song);
            document.body.style.cursor = 'pointer';
          }
        }}
        onPointerOut={() => {
          setHoveredSong(null);
          document.body.style.cursor = 'default';
        }}
      >
        <sphereGeometry args={[isActive || isHovered ? 1.2 : 0.6, 24, 24]} />
        <meshStandardMaterial 
          color={color} 
          emissive={color} 
          emissiveIntensity={isActive ? 4 : (isHovered ? 2 : (isFaded ? 0.05 : 1))}
          toneMapped={false}
          transparent
          opacity={isFaded ? 0.1 : 1}
          roughness={0.2}
        />
        
        {/* Connection line back to center for highlighted nodes */}
        {(isHovered) && !isFaded && (
          <Line 
            points={[[0, 0, 0], [0,0,0]]} // Start line logic would be complex here, handled in Constellations
            color={color}
          />
        )}
      </mesh>
      
      {(isHovered || isActive) && !isFaded && (
        <Html position={[0, 2, 0]} center className="star-tooltip glass-panel">
          <div className="tooltip-content" style={{ textAlign: 'center' }}>
            <div className="tooltip-title" style={{ fontSize: '12px', fontWeight: 'bold' }}>{song.title}</div>
            <div className="tooltip-artist" style={{ fontSize: '10px', opacity: 0.8 }}>{song.artist}</div>
          </div>
        </Html>
      )}
    </group>
  );
};

const OrbitalRings = () => {
  const ringRadii = [30, 60, 90, 120, 150];
  
  return (
    <group rotation={[-Math.PI / 2, 0, 0]}>
      {ringRadii.map((radius, i) => (
        <Ring key={i} args={[radius, radius + 0.2, 128]} position={[0, 0, 0]}>
          <meshBasicMaterial color="#ffffff" transparent opacity={0.05} side={THREE.DoubleSide} />
        </Ring>
      ))}
    </group>
  );
};

const ConcentricUniverse = () => {
  const { activeSong, globalTracks } = useThemeContext();
  const focalSong = activeSong || globalTracks[0];
  
  // Calculate dynamic positions
  const nodePositions = useMemo(() => {
    return globalTracks.map(song => ({
      song,
      position: calculateConcentricPosition(song, focalSong)
    }));
  }, [focalSong, globalTracks]);

  const connectedIds = useMemo(() => {
    const ids = new Set([focalSong.id]);
    focalSong.similarity.forEach(s => ids.add(s.id));
    if (focalSong.oppositeId) ids.add(focalSong.oppositeId);
    return ids;
  }, [focalSong]);

  return (
    <group>
      {/* Central Focal Node Marker */}
      <Html position={[0, -3, 0]} center>
        <div className="retro-display" style={{ color: 'var(--theme-color)', fontSize: '10px', background: 'rgba(0,0,0,0.8)', padding: '4px 8px', borderRadius: '12px', whiteSpace: 'nowrap', border: '1px solid var(--theme-color)' }}>
          FOCAL POINT
        </div>
      </Html>

      <OrbitalRings />

      {nodePositions.map(({ song, position }) => {
        // High opacity only for the focal song and its direct similarities
        const isFaded = song.id !== focalSong.id && !connectedIds.has(song.id);
        
        return (
          <StarNode 
            key={song.id} 
            song={song} 
            position={position} 
            isFaded={isFaded}
          />
        );
      })}
    </group>
  );
};

const CameraController = () => {
  const { camera, controls } = useThree();
  
  useEffect(() => {
    if (controls) {
      // Always look at the center of the concentric universe
      const targetPos = new THREE.Vector3(0, 0, 0);
      (controls as any).target.copy(targetPos);
      
      // Pull camera back to see the orbits
      const idealCamPos = new THREE.Vector3(0, 80, 150);
      camera.position.copy(idealCamPos);
    }
  }, [controls, camera]);
  
  return null;
};

export const OrbitExplorerScene: React.FC = () => {
  return (
    <div className="orbit-explorer-container" style={{ width: '100%', height: '100%' }}>
      <Canvas camera={{ position: [0, 80, 150], fov: 60 }} dpr={[1, 2]}>
        <color attach="background" args={['#000000']} />
        <ambientLight intensity={0.2} />
        
        <Stars radius={150} depth={50} count={2000} factor={2} saturation={0} fade speed={0.1} />
        
        <ConcentricUniverse />
        
        <OrbitControls 
          enableDamping 
          dampingFactor={0.05} 
          minDistance={20} 
          maxDistance={300}
          maxPolarAngle={Math.PI / 1.5} // Prevent going entirely below the disc
        />
        <CameraController />
        
        <EffectComposer>
          <Bloom luminanceThreshold={1} mipmapBlur intensity={2} />
          <ChromaticAberration blendFunction={BlendFunction.NORMAL} offset={new THREE.Vector2(0.001, 0.001)} />
          <Noise opacity={0.03} />
          <Vignette eskil={false} offset={0.1} darkness={1.1} />
        </EffectComposer>
      </Canvas>
    </div>
  );
};
