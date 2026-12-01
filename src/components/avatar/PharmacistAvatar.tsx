// @ts-nocheck
import React, { Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Float, Sphere, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';
import AvatarFallback from './AvatarFallback';

export interface PharmacistAvatarProps {
  audioLevel?: number;
  pharmacistName?: string;
  className?: string;
}

// 3D Procedural Pharmacist Figure with Audio Reaction & Idle Bobbing
const ProceduralPharmacistFigure: React.FC<{ audioLevel: number }> = ({ audioLevel }) => {
  const headRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Mesh>(null);
  const crossGroupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();

    // Idle head sway & breathing
    if (headRef.current) {
      headRef.current.position.y = Math.sin(time * 1.5) * 0.05;
      headRef.current.rotation.y = Math.sin(time * 0.8) * 0.08;
    }

    // Floating medical emblem rotation
    if (crossGroupRef.current) {
      crossGroupRef.current.rotation.y = time * 0.5;
      crossGroupRef.current.position.y = 1.35 + Math.sin(time * 2) * 0.06;
    }

    // Audio-reactive mouth synchronization
    if (mouthRef.current) {
      const targetScaleY = 0.2 + audioLevel * 2.8;
      mouthRef.current.scale.y = THREE.MathUtils.lerp(
        mouthRef.current.scale.y,
        targetScaleY,
        0.3
      );
      mouthRef.current.scale.x = THREE.MathUtils.lerp(
        mouthRef.current.scale.x,
        1 + audioLevel * 0.6,
        0.3
      );
    }
  });

  return (
    <group position={[0, -0.2, 0]}>
      {/* Upper Torso / Clinical Lab Coat (Burgundy & Cream) */}
      <mesh position={[0, -1.0, 0]}>
        <cylinderGeometry args={[0.75, 1.05, 1.4, 32]} />
        <meshStandardMaterial
          color="#4A002D"
          roughness={0.4}
          metalness={0.15}
        />
      </mesh>

      {/* Lab Coat Lapel Accents */}
      <mesh position={[0, -0.85, 0.45]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.22, 0.9, 0.05]} />
        <meshStandardMaterial color="#FFF9F0" roughness={0.3} />
      </mesh>

      {/* Head Group with Idle Motion */}
      <group ref={headRef}>
        {/* Head Mesh */}
        <mesh position={[0, 0.35, 0]}>
          <sphereGeometry args={[0.55, 32, 32]} />
          <meshStandardMaterial
            color="#E8C9D8"
            roughness={0.6}
            metalness={0.05}
          />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.18, 0.42, 0.46]}>
          <sphereGeometry args={[0.045, 16, 16]} />
          <meshStandardMaterial color="#220B17" roughness={0.1} />
        </mesh>
        <mesh position={[0.18, 0.42, 0.46]}>
          <sphereGeometry args={[0.045, 16, 16]} />
          <meshStandardMaterial color="#220B17" roughness={0.1} />
        </mesh>

        {/* Eyelashes / Subtle Eye Contours */}
        <mesh position={[-0.18, 0.48, 0.45]} rotation={[0, 0, 0.1]}>
          <boxGeometry args={[0.12, 0.015, 0.02]} />
          <meshStandardMaterial color="#760049" />
        </mesh>
        <mesh position={[0.18, 0.48, 0.45]} rotation={[0, 0, -0.1]}>
          <boxGeometry args={[0.12, 0.015, 0.02]} />
          <meshStandardMaterial color="#760049" />
        </mesh>

        {/* Audio Reactive Mouth */}
        <mesh ref={mouthRef} position={[0, 0.18, 0.5]}>
          <boxGeometry args={[0.16, 0.04, 0.04]} />
          <meshStandardMaterial color="#8B1E5A" roughness={0.4} />
        </mesh>

        {/* Hair / Headpiece (Egyptian Queen subtle homage in burgundy) */}
        <mesh position={[0, 0.65, -0.05]}>
          <cylinderGeometry args={[0.42, 0.58, 0.4, 32]} />
          <meshStandardMaterial
            color="#760049"
            roughness={0.3}
            metalness={0.3}
          />
        </mesh>
      </group>

      {/* Floating Holographic Medical Cross Emblem */}
      <group ref={crossGroupRef} position={[0, 1.35, 0]}>
        <mesh>
          <boxGeometry args={[0.12, 0.38, 0.06]} />
          <meshStandardMaterial
            color="#C58AA5"
            emissive="#760049"
            emissiveIntensity={0.6}
            roughness={0.2}
          />
        </mesh>
        <mesh>
          <boxGeometry args={[0.38, 0.12, 0.06]} />
          <meshStandardMaterial
            color="#C58AA5"
            emissive="#760049"
            emissiveIntensity={0.6}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Background Soft Aura Sphere */}
      <Float speed={2} rotationIntensity={0.2} floatIntensity={0.5}>
        <Sphere args={[1.5, 32, 32]} position={[0, 0, -1.2]}>
          <MeshDistortMaterial
            color="#4A002D"
            distort={0.25}
            speed={1.5}
            roughness={0.8}
            transparent
            opacity={0.35}
          />
        </Sphere>
      </Float>
    </group>
  );
};

export const PharmacistAvatar: React.FC<PharmacistAvatarProps> = ({
  audioLevel = 0,
  pharmacistName = 'Licensed Pharmacist',
  className,
}) => {
  return (
    <div
      className={`relative w-full h-full min-h-[260px] sm:min-h-[380px] rounded-3xl overflow-hidden bg-gradient-to-b from-[#250317] via-[#15020D] to-[#0A0106] border border-burgundy-primary/30 shadow-2xl flex flex-col ${
        className || ''
      }`}
    >
      {/* Consultation Header Tag */}
      <div className="absolute top-4 start-4 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/40 backdrop-blur-md border border-burgundy-rose/20 text-xs text-cream">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        <span className="font-serif tracking-wide">{pharmacistName}</span>
      </div>

      {/* 3D Canvas Scene */}
      <div className="w-full flex-1 relative">
        <Suspense fallback={<AvatarFallback audioLevel={audioLevel} pharmacistName={pharmacistName} />}>
          <Canvas
            camera={{ position: [0, 0.2, 3.2], fov: 45 }}
            gl={{ antialias: true, alpha: true }}
          >
            {/* Professional Studio Lighting */}
            <ambientLight intensity={0.85} color="#FFF9F0" />
            <directionalLight
              position={[4, 5, 4]}
              intensity={1.2}
              color="#FFF9F0"
              castShadow
            />
            {/* Rim light with Burgundy Glow */}
            <pointLight position={[-4, -2, -2]} intensity={1.5} color="#C58AA5" />
            <pointLight position={[3, 2, -2]} intensity={1.0} color="#760049" />

            <ProceduralPharmacistFigure audioLevel={audioLevel} />

            <OrbitControls
              enableZoom={false}
              enablePan={false}
              maxPolarAngle={Math.PI / 1.9}
              minPolarAngle={Math.PI / 2.3}
              maxAzimuthAngle={Math.PI / 6}
              minAzimuthAngle={-Math.PI / 6}
            />
          </Canvas>
        </Suspense>
      </div>

      {/* Bottom Live Audio Indicator */}
      <div className="py-2.5 px-4 bg-stone-950/60 backdrop-blur-md border-t border-burgundy-primary/20 flex items-center justify-between text-[11px] text-burgundy-rose">
        <span>3D Pharmacist Avatar Active</span>
        <span>Mouth Movement Synchronized</span>
      </div>
    </div>
  );
};

export default PharmacistAvatar;
