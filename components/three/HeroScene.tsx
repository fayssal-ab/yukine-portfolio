"use client";

import { Suspense, useMemo, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor, Sparkles } from "@react-three/drei";
import * as THREE from "three";
import { useInViewFrameloop } from "./useInViewFrameloop";
import Mascot, { CharacterLights, FoxfireRing, Moon } from "./Mascot";
import { curveOf, sweep } from "./character/geometry";

/** A lacquered shrine gate standing behind him. */
function Torii({ position, scale }: { position: [number, number, number]; scale: number }) {
  const roof = useMemo(() => {
    const beam = (w: number, y: number, lift: number) => curveOf([[-w, y + lift, 0], [-w / 2, y + lift * 0.2, 0], [0, y, 0], [w / 2, y + lift * 0.2, 0], [w, y + lift, 0]]);
    const out = () => new THREE.Vector3(0, 1, 0);
    const box = { segs: 40, radial: 4, out };
    return [sweep(beam(2.15, 2.25, 0.24), () => 0.24, () => 0.13, box), sweep(beam(1.95, 2.02, 0.2), () => 0.2, () => 0.15, box)];
  }, []);
  const red = <meshPhysicalMaterial color="#c81d30" roughness={0.3} clearcoat={0.9} clearcoatRoughness={0.15} emissive="#7a0a18" emissiveIntensity={0.35} />;
  const black = <meshPhysicalMaterial color="#14060f" roughness={0.3} clearcoat={0.8} />;
  return (
    <group position={position} scale={scale}>
      <mesh geometry={roof[0]}>{black}</mesh>
      <mesh geometry={roof[1]}>{red}</mesh>
      <mesh position={[0, 1.3, 0]}>
        <boxGeometry args={[3.3, 0.2, 0.2]} />
        {red}
      </mesh>
      <mesh position={[0, 1.66, 0.02]}>
        <boxGeometry args={[0.28, 0.5, 0.16]} />
        <meshStandardMaterial color="#ffd36a" metalness={0.9} roughness={0.3} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[s * 1.25, 0, 0]} rotation={[0, 0, s * 0.045]}>
          <mesh position={[0, -0.3, 0]}>
            <cylinderGeometry args={[0.14, 0.17, 4.6, 24]} />
            {red}
          </mesh>
          <mesh position={[0, -2.5, 0]}>
            <cylinderGeometry args={[0.22, 0.24, 0.4, 24]} />
            {black}
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Camera eases toward the pointer, so the moon, the gate and the character part in depth. */
function Rig() {
  useFrame((state, dt) => {
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 0.55, 2.5, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, state.pointer.y * 0.28, 2.5, dt);
    cam.lookAt(0, 0, 0);
  });
  return null;
}

export default function HeroScene() {
  const { ref, frameloop } = useInViewFrameloop();
  const [dpr, setDpr] = useState<number | [number, number]>([1, 1.6]);

  return (
    <div ref={ref} className="fade-bottom fade-sides h-full w-full">
      <Canvas
        shadows="percentage"
        frameloop={frameloop}
        dpr={dpr}
        camera={{ position: [0, 0, 7.4], fov: 34 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        {/* slower graphics cards drop to a lighter resolution instead of stuttering */}
        <PerformanceMonitor onDecline={() => setDpr(1)} onFallback={() => setDpr(0.8)} flipflops={2} />
        <Suspense fallback={null}>
          <CharacterLights />
          <Moon position={[0.7, 0.5, -3]} size={4} />
          <Torii position={[-1.35, -0.3, -2.1]} scale={0.6} />
          <FoxfireRing count={5} />
          <Mascot scale={0.9} position={[0.1, 0.78, 0]} pose="idle" />
          <Sparkles count={45} scale={[6, 5, 3]} size={3} speed={0.35} color="#ffc4cf" opacity={0.8} />
          <Environment resolution={256} frames={1} environmentIntensity={0.45}>
            <Lightformer form="rect" intensity={3} position={[0, 4, 3]} scale={[8, 2, 1]} />
            <Lightformer form="rect" intensity={2.5} color="#5fdcff" position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
            <Lightformer form="rect" intensity={3} color="#ff5a4a" position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
          </Environment>
          <Rig />
        </Suspense>
      </Canvas>
    </div>
  );
}
