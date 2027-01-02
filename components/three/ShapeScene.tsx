"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Float, Lightformer, PerformanceMonitor, MeshDistortMaterial } from "@react-three/drei";
import * as THREE from "three";
import { useInViewFrameloop } from "./useInViewFrameloop";
import Mascot, { CharacterLights, FoxfireRing, Moon, type Pose } from "./Mascot";

export type ShapeKind = "knot" | "torus" | "gem" | "blob" | "rings" | "mascot" | `mascot-${Pose}`;

const chrome = { color: "#fbe9e6", metalness: 1, roughness: 0.1 } as const;

function Geometry({ kind }: { kind: ShapeKind }) {
  switch (kind) {
    case "knot":
      return (
        <mesh>
          <torusKnotGeometry args={[1, 0.32, 260, 40, 2, 3]} />
          <meshStandardMaterial {...chrome} />
        </mesh>
      );
    case "torus":
      return (
        <mesh rotation={[0.6, 0.2, 0]}>
          <torusGeometry args={[1.15, 0.42, 64, 160]} />
          <meshStandardMaterial {...chrome} />
        </mesh>
      );
    case "gem":
      return (
        <mesh scale={1.35}>
          <octahedronGeometry args={[1, 0]} />
          <meshStandardMaterial {...chrome} roughness={0.04} flatShading />
        </mesh>
      );
    case "blob":
      return (
        <mesh scale={1.35}>
          <sphereGeometry args={[1, 96, 96]} />
          <MeshDistortMaterial {...chrome} roughness={0.06} distort={0.38} speed={1.6} />
        </mesh>
      );
    case "rings":
      return (
        <group>
          {[0, 1, 2].map((i) => (
            <mesh key={i} rotation={[i * 0.9, i * 0.6, 0]} scale={1 - i * 0.2}>
              <torusGeometry args={[1.3, 0.07, 32, 160]} />
              <meshStandardMaterial {...chrome} color={i === 1 ? "#ff5a4a" : chrome.color} />
            </mesh>
          ))}
          <mesh scale={0.42}>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial {...chrome} color="#5fdcff" flatShading />
          </mesh>
        </group>
      );
  }
}

/** Spins slowly and leans toward the pointer. */
function Spinner({ kind }: { kind: ShapeKind }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state, dt) => {
    const g = ref.current;
    if (!g) return;
    g.rotation.x += dt * 0.12;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, state.pointer.x * 0.8 + state.clock.elapsedTime * 0.18, 2, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, state.pointer.y * 0.4, 2, dt);
  });
  return (
    <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.8}>
      <group ref={ref}>
        <Geometry kind={kind} />
      </group>
    </Float>
  );
}

/** A single chrome object lit in the brand colours (moon red + foxfire blue). */
export default function ShapeScene({ kind = "knot" }: { kind?: ShapeKind }) {
  const { ref, frameloop } = useInViewFrameloop();
  const [dpr, setDpr] = useState<number | [number, number]>([1, 1.5]);
  return (
    <div ref={ref} className={`h-full w-full ${kind.startsWith("mascot") ? "fade-bottom" : ""}`}>
      <Canvas
        shadows="percentage"
        frameloop={frameloop}
        dpr={dpr}
        camera={{ position: [0, 0, 7.4], fov: 35 }}
        gl={{ antialias: true, alpha: true }}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        {/* slower graphics cards drop to a lighter resolution instead of stuttering */}
        <PerformanceMonitor onDecline={() => setDpr(1)} onFallback={() => setDpr(0.8)} flipflops={2} />
        <Suspense fallback={null}>
          {kind.startsWith("mascot") ? (
            <>
              <CharacterLights />
              <Moon position={[0.55, 0.5, -2.2]} size={3.7} />
              <FoxfireRing count={4} />
              <Mascot scale={0.86} position={[0, 0.72, 0]} pose={(kind.split("-")[1] as Pose) || "read"} />
            </>
          ) : (
            <Spinner kind={kind} />
          )}
          <Environment resolution={256} frames={1} environmentIntensity={kind.startsWith("mascot") ? 0.45 : 1}>
            <Lightformer form="rect" intensity={3} position={[0, 5, 2]} scale={[10, 2, 1]} />
            <Lightformer form="rect" intensity={4} color="#ff5a4a" position={[-5, -1, 0]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} />
            <Lightformer form="rect" intensity={3.5} color="#5fdcff" position={[5, 1, 0]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
            <Lightformer form="circle" intensity={2} color="#ffd36a" position={[0, -4, -3]} scale={3} />
          </Environment>
        </Suspense>
      </Canvas>
    </div>
  );
}
