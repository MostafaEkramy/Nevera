import { Component, Suspense, useEffect, useMemo, type ReactNode } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { MathUtils, Mesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { pharmacistModels, type PharmacistModel } from '@/utils/pharmacistAvatar';
import AvatarFallback from './AvatarFallback';

interface PharmacistAvatarProps {
  model: PharmacistModel;
  audioLevel?: number;
  pharmacistName: string;
  className?: string;
}

function SpeakingModel({ model, audioLevel }: Pick<PharmacistAvatarProps, 'model'> & { audioLevel: number }) {
  const { scene } = useLoader(GLTFLoader, pharmacistModels[model]);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [audioLevel, invalidate]);
  const { character, mouths } = useMemo(() => {
    const character = scene.clone(true);
    const mouths: { weights: number[]; index: number }[] = [];
    character.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const index = part.morphTargetDictionary?.viseme_aa;
      if (index !== undefined && part.morphTargetInfluences) {
        mouths.push({ weights: part.morphTargetInfluences, index });
      }
    });
    return { character, mouths };
  }, [scene]);

  useFrame((_, delta) => {
    const target = MathUtils.clamp(audioLevel, 0, 1);
    for (const { weights, index } of mouths) {
      const next = MathUtils.damp(weights[index], target, 23, delta);
      weights[index] = Math.abs(next - target) < 0.005 ? target : next;
    }
    if (mouths.length && mouths[0].weights[mouths[0].index] !== target) invalidate();
  });

  return <primitive object={character} dispose={null} />;
}

class AvatarBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function PharmacistAvatar({ model, audioLevel = 0, pharmacistName, className = '' }: PharmacistAvatarProps) {
  const fallback = <AvatarFallback audioLevel={audioLevel} pharmacistName={pharmacistName} />;
  return (
    <div className={`relative h-full w-full overflow-hidden rounded-3xl border border-burgundy-primary/30 bg-gradient-to-b from-[#371728] to-[#160812] ${className}`}>
      <div className="absolute start-4 top-4 z-10 rounded-full bg-black/50 px-3 py-1.5 text-xs text-cream">
        {pharmacistName}
      </div>
      <AvatarBoundary key={model} fallback={fallback}>
        <Suspense fallback={fallback}>
          <Canvas camera={{ position: [0, 0.43, 1.2], fov: 34, near: 0.05, far: 8 }}
            dpr={[1, 1.5]} frameloop="demand" fallback={fallback} aria-label={pharmacistName}>
            <hemisphereLight args={['#fff8f3', '#ccb5bd', 1.7]} />
            <directionalLight position={[2, 3, 4]} intensity={2} />
            <SpeakingModel model={model} audioLevel={audioLevel} />
            <OrbitControls target={[0, 0.43, 0]} enableZoom={false} enablePan={false}
              minPolarAngle={Math.PI / 2.3} maxPolarAngle={Math.PI / 1.9}
              minAzimuthAngle={-Math.PI / 6} maxAzimuthAngle={Math.PI / 6} />
          </Canvas>
        </Suspense>
      </AvatarBoundary>
    </div>
  );
}
