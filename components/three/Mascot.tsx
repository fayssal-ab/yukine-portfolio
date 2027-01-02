"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import { EYE, coatEdge, curveOf, furMatrices, makeBrow, makeFoxMask, makeHair, makeHead, makeLash, makeMouth, makeSleeve, makeTorso, sweep, type V3 } from "./character/geometry";
import { clothTexture, eyeTexture, hairTexture, maskTexture, moonTexture } from "./character/textures";

/**
 * YUKINE in 3D: the character from the channel art, as a waist-up figure.
 * Silver-lavender hair, crimson-to-gold eyes, fox mask on a red cord, navy coat
 * with a white fur collar and red lining, blue foxfire around him.
 *
 * Motion is layered so nothing ever stops dead: breathing, weight shift, eyes
 * that lead and a head that follows on a spring, hair that trails the head,
 * blinking, and a pose per page.
 */
export type Pose = "idle" | "read" | "wave" | "laptop" | "think" | "cheer" | "lost";

/* ---------- materials ---------- */

const Skin = (p: { vertexColors?: boolean }) => (
  <meshPhysicalMaterial color={p.vertexColors ? "#ffffff" : "#ffd3ba"} vertexColors={p.vertexColors} roughness={0.46} clearcoat={0.22} clearcoatRoughness={0.45} emissive="#ffb095" emissiveIntensity={0.17} envMapIntensity={0.2} />
);
const Cloth = ({ color, side }: { color: string; side?: THREE.Side }) => {
  const bump = useMemo(clothTexture, []);
  return <meshStandardMaterial color={color} side={side} roughness={0.4} bumpMap={bump} bumpScale={0.5} envMapIntensity={0.7} />;
};
const Lacquer = ({ color, glow = 0 }: { color: string; glow?: number }) => (
  <meshPhysicalMaterial color={color} roughness={0.28} clearcoat={1} clearcoatRoughness={0.08} emissive={color} emissiveIntensity={glow} />
);
const Gold = () => <meshStandardMaterial color="#ffd36a" metalness={1} roughness={0.22} />;

/* ---------- foxfire ---------- */

const flameVert = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const flameFrag = `
varying vec2 vUv; uniform float t; uniform float seed; uniform float power;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 p=vec2((vUv.x-.5)*2.,vUv.y*2.-.62);
  float y=clamp(p.y,-.6,1.4);
  p.x+=(n(vec2(p.x*2.+seed,y*2.4-t*2.2))-.5)*.55*smoothstep(-.2,1.2,y);
  float w=.44*pow(clamp(1.-y/1.3,0.,1.),1.15)*smoothstep(-.52,-.05,y);
  float d=abs(p.x)/max(w,.001);
  float body=smoothstep(1.,.35,d)*step(.002,w);
  float core=smoothstep(.62,.1,length(vec2(p.x*1.5,(y+.08)*1.15)));
  float halo=exp(-dot(p*vec2(1.5,1.1),p*vec2(1.5,1.1))*2.6)*.38;
  vec3 c=mix(vec3(.03,.28,.85),vec3(.25,.85,1.),body)*1.1+vec3(.75,1.,1.)*core*.55;
  float edge=smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x)*smoothstep(0.,.1,vUv.y)*smoothstep(1.,.85,vUv.y);
  float a=clamp(body*.9+core+halo,0.,1.)*power*edge;
  gl_FragColor=vec4(c,a);
}`;

export function Foxfire({ size = 0.5, seed = 0 }: { size?: number; seed?: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ t: { value: 0 }, seed: { value: seed * 7.3 }, power: { value: 1 } }), [seed]);
  useFrame((s) => {
    if (!mat.current) return;
    mat.current.uniforms.t.value = s.clock.elapsedTime + seed * 3;
    mat.current.uniforms.power.value = 0.9 + Math.sin(s.clock.elapsedTime * 5 + seed * 4) * 0.08;
  });
  return (
    <Billboard>
      <mesh scale={[size, size * 1.35, 1]} raycast={() => null}>
        <planeGeometry />
        <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={flameVert} fragmentShader={flameFrag} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

/** Foxfires drifting around him on slow, uneven orbits. */
export function FoxfireRing({ count = 5 }: { count?: number }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    refs.current.forEach((g, i) => {
      if (!g) return;
      const a = t * 0.22 + (i / count) * Math.PI * 2;
      g.position.set(Math.sin(a) * (2 + (i % 2) * 0.35), -0.9 + Math.sin(t * 0.7 + i * 2.1) * 0.35 + ((i * 1.7) % 2) * 0.7, Math.cos(a) * 1.5 - 0.2);
    });
  });
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)}>
          <Foxfire size={0.5 + (i % 3) * 0.13} seed={i + 1} />
        </group>
      ))}
    </>
  );
}

/** The red pixel moon with a soft glow behind it. */
export function Moon({ position, size }: { position: V3; size: number }) {
  const map = useMemo(moonTexture, []);
  const glow = useMemo(() => ({ c: { value: new THREE.Color("#ff3b30") } }), []);
  return (
    <group position={position}>
      <mesh position={[0, 0, -0.05]} scale={size * 1.75} raycast={() => null}>
        <planeGeometry />
        <shaderMaterial uniforms={glow} transparent depthWrite={false} vertexShader={flameVert} fragmentShader={`varying vec2 vUv; uniform vec3 c; void main(){ float d=length(vUv-.5)*2.; gl_FragColor=vec4(c,.5*pow(max(0.,1.-d),2.)); }`} />
      </mesh>
      <mesh scale={size} raycast={() => null}>
        <planeGeometry />
        <meshBasicMaterial map={map} alphaTest={0.5} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ---------- light ---------- */

/** Portrait lighting from the artwork: soft key, orange moon rim on one side, cyan foxfire rim on the other. */
export function CharacterLights({ shadows = true }: { shadows?: boolean }) {
  return (
    <>
      <hemisphereLight args={["#eee2ff", "#8a4458", 0.7]} />
      <directionalLight
        position={[1.6, 3.2, 5]}
        intensity={2}
        color="#f8f2ff"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.025}
        shadow-radius={5}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-4}
      />
      <directionalLight position={[4, 1.8, -3.2]} intensity={2.6} color="#ff6a3c" />
      <directionalLight position={[-4, 1, -2.6]} intensity={2.8} color="#4fd8ff" />
    </>
  );
}

/* ---------- parts ---------- */

type Live = { look: THREE.Vector2; lid: number; mood: number };

function Eye({ side, live }: { side: 1 | -1; live: React.RefObject<Live> }) {
  const ball = useRef<THREE.Mesh>(null), lid = useRef<THREE.Group>(null);
  const map = useMemo(eyeTexture, []);
  const lash = useMemo(() => makeLash(side), [side]);
  const z = useMemo(() => makeHead().surf(EYE.x, EYE.y) - EYE.r - 0.034, []);
  useFrame(() => {
    const l = live.current;
    if (ball.current) ball.current.rotation.set(-l.look.y * 0.2, l.look.x * 0.28, 0);
    // negative x lifts the lid; fully shut it passes the lower rim
    if (lid.current) lid.current.rotation.x = THREE.MathUtils.lerp(-0.6, 0.6 - l.mood * 0.1, l.lid);
  });
  return (
    <group position={[side * EYE.x, EYE.y, z]}>
      <mesh ref={ball}>
        <sphereGeometry args={[EYE.r, 48, 32]} />
        <meshPhysicalMaterial map={map} emissiveMap={map} emissive="#ffffff" emissiveIntensity={0.2} roughness={0.18} clearcoat={1} clearcoatRoughness={0.03} envMapIntensity={0.7} />
      </mesh>
      <mesh position={[-0.034, 0.04, EYE.r * 0.975]} scale={[0.018, 0.022, 0.01]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh position={[0.032, -0.036, EYE.r * 0.975]} scale={0.008}>
        <sphereGeometry args={[1, 12, 8]} />
        <meshBasicMaterial color="#ffe9d8" toneMapped={false} />
      </mesh>
      <group ref={lid}>
        <mesh>
          <sphereGeometry args={[EYE.r + 0.008, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Skin />
        </mesh>
        <mesh geometry={lash}>
          <meshStandardMaterial color="#0e050c" roughness={0.5} />
        </mesh>
      </group>
    </group>
  );
}

function Hair({ vel }: { vel: React.RefObject<THREE.Vector2> }) {
  const geo = useMemo(makeHair, []);
  const map = useMemo(hairTexture, []);
  const uniforms = useMemo(() => ({ uT: { value: 0 }, uVel: { value: new THREE.Vector2() } }), []);
  const patch = useMemo(
    () => (shader: THREE.WebGLProgramParametersWithUniforms) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 aSway; uniform float uT; uniform vec2 uVel;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float wind = sin(uT*1.1 + position.x*1.6 + aSway.y*.35)*.5 + sin(uT*2.3 + aSway.y)*.3;
          transformed.x += aSway.x*(wind*.05 - uVel.x*.16);
          transformed.y += aSway.x*(sin(uT*1.7 + aSway.y)*.012 + uVel.y*.1);
          transformed.z += aSway.x*cos(uT*1.3 + aSway.y)*.022;`,
        );
    },
    [uniforms],
  );
  useFrame((s) => {
    uniforms.uT.value = s.clock.elapsedTime;
    uniforms.uVel.value.copy(vel.current);
  });
  return (
    <>
      <mesh scale={[0.75, 1.05, 0.9]} position={[0, 0.03, -0.04]} rotation={[-0.72, 0, 0]}>
        <sphereGeometry args={[1, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
        <meshStandardMaterial color="#a98aa0" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshPhysicalMaterial map={map} vertexColors roughness={0.36} clearcoat={0.45} clearcoatRoughness={0.3} envMapIntensity={0.75} onBeforeCompile={patch} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

function FoxMask() {
  const geo = useMemo(makeFoxMask, []);
  const map = useMemo(maskTexture, []);
  return (
    <group position={[-0.6, 0.66, 0.66]} rotation={[-0.42, -0.62, 0.3]} scale={0.98}>
      <mesh geometry={geo} castShadow>
        <meshPhysicalMaterial map={map} roughness={0.22} clearcoat={1} clearcoatRoughness={0.06} side={THREE.DoubleSide} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[s * 0.235, 0.27, 0.02]} rotation={[0, 0, s * -0.32]} scale={[1, 1, 0.45]}>
          <mesh castShadow>
            <coneGeometry args={[0.125, 0.34, 24]} />
            <Lacquer color="#fff8f2" />
          </mesh>
          <mesh position={[0, -0.02, 0.07]} scale={[0.6, 0.72, 0.9]}>
            <coneGeometry args={[0.125, 0.34, 24]} />
            <Lacquer color="#c8172c" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Instanced fur: thousands of soft tufts in one draw call. */
function Fur({ curve, radius, count, seed, len }: { curve: THREE.Curve<THREE.Vector3>; radius: (t: number) => number; count: number; seed: number; len?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tuft = useMemo(() => sweep(curveOf([[0, -0.03, 0], [0.006, 0.06, 0.006], [0.03, 0.17, 0.02]]), (t) => 0.023 * (1 - t) + 0.001, (t) => 0.016 * (1 - t) + 0.001, { segs: 3, radial: 3, out: () => new THREE.Vector3(0, 0, 1) }), []);
  useLayoutEffect(() => {
    const m = ref.current!;
    const c = new THREE.Color();
    furMatrices(curve, radius, count, seed, len).forEach((x, i) => {
      m.setMatrixAt(i, x);
      m.setColorAt(i, c.set(i % 4 === 0 ? "#e4cdd5" : i % 3 === 0 ? "#f5e9e8" : "#fffaf6"));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [curve, radius, count, seed, len]);
  return (
    <instancedMesh ref={ref} args={[tuft, undefined, count]} receiveShadow raycast={() => null}>
      <meshLambertMaterial />
    </instancedMesh>
  );
}

const COLLAR = curveOf([[-0.3, -3.05, 0.66], [-0.52, -2.55, 0.7], [-0.74, -2.05, 0.58], [-0.78, -1.62, 0.2], [-0.52, -1.38, -0.32], [0, -1.28, -0.52], [0.52, -1.38, -0.32], [0.78, -1.62, 0.2], [0.74, -2.05, 0.58], [0.52, -2.55, 0.7], [0.3, -3.05, 0.66]]);
const LINING = curveOf([[-0.24, -2.9, 0.6], [-0.38, -2.4, 0.62], [-0.52, -1.95, 0.52], [-0.54, -1.5, 0.16], [-0.38, -1.24, -0.24], [0, -1.16, -0.4], [0.38, -1.24, -0.24], [0.54, -1.5, 0.16], [0.52, -1.95, 0.52], [0.38, -2.4, 0.62], [0.24, -2.9, 0.6]]);
const collarR = (t: number) => 0.1 + 0.13 * Math.pow(Math.sin(Math.PI * t), 0.6);
const CUFF = curveOf([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i): V3 => [0.2 * Math.sin((i / 8) * 6.2832), -0.86, 0.2 * Math.cos((i / 8) * 6.2832)]));
const cuffR = () => 0.05;
const out = (p: THREE.Vector3) => new THREE.Vector3(p.x, 0.25, p.z).normalize();

function Body() {
  const g = useMemo(
    () => ({
      coat: makeTorso(0, true),
      lining: makeTorso(0.03, true),
      skin: makeTorso(0.13, false, 0.16, 0.62),
      shirt: makeTorso(0.1, false, 0.2, 1, 0.5),
      pipes: [1, -1].map((s) => sweep(coatEdge(s as 1 | -1), () => 0.022, () => 0.022, { segs: 60, radial: 8 })),
      collar: sweep(COLLAR, collarR, collarR, { segs: 90, radial: 14, out }),
      inner: sweep(LINING, (t) => 0.05 + 0.15 * Math.sin(Math.PI * t), () => 0.045, { segs: 90, radial: 10, out }),
      neck: sweep(curveOf([[0, -0.6, -0.14], [0, -1.15, -0.1], [0, -1.55, -0.04], [0, -1.85, 0]]), (t) => 0.34 + 0.56 * t ** 3.4, (t) => 0.31 + 0.2 * t ** 3.4, { segs: 24, radial: 32, out: () => new THREE.Vector3(0, 0, 1) }),
    }),
    [],
  );
  return (
    <>
      <mesh geometry={g.neck} receiveShadow><Skin /></mesh>
      <mesh geometry={g.skin} receiveShadow><Skin /></mesh>
      <mesh geometry={g.shirt} receiveShadow><Cloth color="#1a0b18" /></mesh>
      <mesh geometry={g.coat} receiveShadow><Cloth color="#2b2350" /></mesh>
      <mesh geometry={g.lining}><Cloth color="#b3182b" side={THREE.DoubleSide} /></mesh>
      {g.pipes.map((p, i) => (
        <mesh key={i} geometry={p}><Lacquer color="#d3202f" glow={0.1} /></mesh>
      ))}
      <mesh geometry={g.inner} receiveShadow><Cloth color="#c81d30" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={g.collar} castShadow receiveShadow><meshLambertMaterial color="#f3e6e6" /></mesh>
      <Fur curve={COLLAR} radius={collarR} count={3800} seed={4} />
      {/* gold clasps */}
      {[-3.3, -3.75].map((y) => (
        <mesh key={y} position={[0, y, 0.66]} rotation={[0, 0, Math.PI / 2]}>
          <capsuleGeometry args={[0.035, 0.2, 6, 14]} />
          <Gold />
        </mesh>
      ))}
    </>
  );
}

const glove = <meshPhysicalMaterial color="#1b1020" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.2} />;

/** Gloved hand with curled fingers; `curl` 0 is open, 1 is a fist. */
function Hand({ side, curl }: { side: 1 | -1; curl: number }) {
  return (
    <group position={[0, -1.04, 0]} rotation={[0, side * -0.5, 0]} scale={1.35}>
      <mesh scale={[0.125, 0.15, 0.062]} castShadow>
        <sphereGeometry args={[1, 24, 18]} />
        {glove}
      </mesh>
      {[-1.5, -0.5, 0.5, 1.5].map((k) => (
        <group key={k} position={[k * 0.054, -0.11 + Math.abs(k) * 0.012, 0]} rotation={[-curl * 0.9 - 0.08, 0, k * 0.07]}>
          <mesh position={[0, -0.055, 0]}>
            <capsuleGeometry args={[0.03, 0.09, 6, 12]} />
            {glove}
          </mesh>
          <group position={[0, -0.115, 0]} rotation={[-curl * 1.2 - 0.12, 0, 0]}>
            <mesh position={[0, -0.045, 0]}>
              <capsuleGeometry args={[0.026, 0.075, 6, 12]} />
              {glove}
            </mesh>
          </group>
        </group>
      ))}
      <group position={[-side * 0.1, -0.02, 0.01]} rotation={[-0.3 - curl * 0.5, 0, side * -0.75]}>
        <mesh position={[0, -0.06, 0]}>
          <capsuleGeometry args={[0.032, 0.11, 6, 12]} />
          {glove}
        </mesh>
      </group>
    </group>
  );
}

// shoulder x, shoulder z, elbow x, elbow y, elbow z. Written for his left side (+x); the right is mirrored.
type Arms = [number, number, number, number, number];
const REST: Arms = [0.05, 0.16, -0.3, -0.2, 0];
const HOLD: Arms = [-0.3, 0.1, -1.45, -0.72, 0];
const ARMS: Record<Pose, { l: Arms; r: Arms; curl: [number, number] }> = {
  idle: { l: REST, r: [-0.25, 0.22, -1.75, 0.15, 0], curl: [0.5, 0.18] },
  read: { l: HOLD, r: HOLD, curl: [0.55, 0.55] },
  laptop: { l: HOLD, r: HOLD, curl: [0.4, 0.4] },
  wave: { l: [0, 0.95, -0.15, 0, 1.75], r: REST, curl: [0.02, 0.5] },
  think: { l: [-0.62, -0.02, -2.15, -0.62, 0], r: [-0.3, 0.05, -1.35, -1.05, 0], curl: [0.75, 0.6] },
  cheer: { l: [-0.1, 2.35, -0.25, 0, 0.5], r: [-0.1, 2.35, -0.25, 0, 0.5], curl: [1, 1] },
  lost: { l: [-0.15, 0.35, -1.45, 0.75, 0], r: [-0.15, 0.35, -1.45, 0.75, 0], curl: [0.05, 0.05] },
};

function Arm({ side, pose }: { side: 1 | -1; pose: Pose }) {
  const sh = useRef<THREE.Group>(null), el = useRef<THREE.Group>(null);
  const g = useMemo(() => ({ up: makeSleeve(1.02, 0.34, 0.26, side), low: makeSleeve(0.86, 0.265, 0.235, side + 2) }), [side]);
  const p = ARMS[pose];
  useFrame((s, dt) => {
    if (!sh.current || !el.current) return;
    const t = s.clock.elapsedTime, a = side === 1 ? p.l : p.r;
    const w = [0, 0, 0, 0, 0];
    w[0] = Math.sin(t * 1.25 + side) * 0.025;
    w[2] = Math.sin(t * 1.25 + 0.7 + side) * 0.035;
    if (pose === "wave" && side === 1) (w[4] = Math.sin(t * 5.2) * 0.32), (w[1] = Math.sin(t * 5.2 - 0.6) * 0.05);
    if (pose === "laptop") w[2] += Math.sin(t * 11 + side * 1.6) * 0.035 * (Math.sin(t * 0.9) > -0.3 ? 1 : 0);
    if (pose === "cheer") (w[1] = Math.sin(t * 3.6 + side) * 0.09), (w[4] = Math.sin(t * 3.6 + side - 0.7) * 0.14);
    if (pose === "lost") w[2] += Math.sin(t * 1.6) * 0.08;
    const k = 5, d = THREE.MathUtils.damp;
    sh.current.rotation.x = d(sh.current.rotation.x, a[0] + w[0], k, dt);
    sh.current.rotation.z = d(sh.current.rotation.z, side * (a[1] + w[1]), k, dt);
    el.current.rotation.x = d(el.current.rotation.x, a[2] + w[2], k, dt);
    el.current.rotation.y = d(el.current.rotation.y, side * a[3], k, dt);
    el.current.rotation.z = d(el.current.rotation.z, side * (a[4] + w[4]), k, dt);
  });
  const a = side === 1 ? p.l : p.r;
  return (
    <group ref={sh} position={[side * 1.1, -1.98, 0]} rotation={[a[0], 0, side * a[1]]}>
      <mesh scale={[0.345, 0.35, 0.36]} position={[0, 0.03, 0]} castShadow receiveShadow><sphereGeometry args={[1, 32, 24]} /><Cloth color="#2b2350" /></mesh>
      <mesh geometry={g.up} receiveShadow><Cloth color="#2b2350" /></mesh>
      <group ref={el} position={[0, -0.98, 0]} rotation={[a[2], side * a[3], side * a[4], "YXZ"]}>
        <mesh scale={0.265}><sphereGeometry args={[1, 28, 20]} /><Cloth color="#2b2350" /></mesh>
        <mesh geometry={g.low} castShadow receiveShadow><Cloth color="#2b2350" /></mesh>
        <mesh position={[0, -0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.235, 0.016, 8, 40]} />
          <Lacquer color="#d3202f" glow={0.1} />
        </mesh>
        <Fur curve={CUFF} radius={cuffR} count={460} seed={20 + side} len={0.09} />
        <Hand side={side} curl={p.curl[side === 1 ? 0 : 1]} />
        {pose === "idle" && side === -1 && (
          <group position={[0.02, -1.24, 0.34]}>
            <Foxfire size={0.72} seed={9} />
          </group>
        )}
      </group>
    </group>
  );
}

function Prop({ pose }: { pose: Pose }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (ref.current) ref.current.position.y = Math.sin(s.clock.elapsedTime * 1.25) * 0.03;
  });
  if (pose === "read")
    return (
      <group ref={ref}>
        <group position={[0, -2.52, 1.42]} rotation={[0.75, 0, 0]}>
          {[1, -1].map((s) => (
            <group key={s} rotation={[0, 0, s * 0.2]}>
              <mesh position={[s * 0.3, 0, 0]} castShadow><boxGeometry args={[0.6, 0.035, 0.8]} /><Lacquer color="#9c1626" /></mesh>
              <mesh position={[s * 0.28, 0.05, 0]} castShadow><boxGeometry args={[0.54, 0.07, 0.74]} /><meshStandardMaterial color="#fff3e2" roughness={0.9} /></mesh>
            </group>
          ))}
        </group>
      </group>
    );
  if (pose === "laptop")
    return (
      <group ref={ref}>
        <group position={[0, -2.72, 1.3]} rotation={[0.16, 0, 0]}>
          <mesh castShadow><boxGeometry args={[1.35, 0.05, 0.85]} /><meshPhysicalMaterial color="#21131f" metalness={0.8} roughness={0.25} clearcoat={0.6} /></mesh>
          {/* lid seen from behind, with the moon as its badge */}
          <group position={[0, 0.36, 0.55]} rotation={[0.28, 0, 0]}>
            <mesh castShadow><boxGeometry args={[1.35, 0.78, 0.035]} /><meshPhysicalMaterial color="#21131f" metalness={0.8} roughness={0.25} clearcoat={0.6} /></mesh>
            <mesh position={[0, 0, 0.022]}><circleGeometry args={[0.13, 40]} /><meshBasicMaterial color="#ff7350" toneMapped={false} /></mesh>
          </group>
        </group>
      </group>
    );
  if (pose === "lost")
    return (
      <group ref={ref}>
        <group position={[1.35, 0.95, 0.2]} rotation={[0, -0.3, -0.12]}>
          <mesh rotation={[0, 0, -0.9]}><torusGeometry args={[0.2, 0.06, 16, 40, Math.PI * 1.35]} /><Lacquer color="#5fdcff" glow={0.4} /></mesh>
          <mesh position={[0, -0.26, 0]}><capsuleGeometry args={[0.055, 0.1, 6, 14]} /><Lacquer color="#5fdcff" glow={0.4} /></mesh>
          <mesh position={[0, -0.5, 0]}><sphereGeometry args={[0.07, 20, 16]} /><Lacquer color="#5fdcff" glow={0.4} /></mesh>
        </group>
      </group>
    );
  return null;
}

/* ---------- the character ---------- */

export default function Mascot({ scale = 1, position = [0, 0, 0] as V3, pose = "idle" as Pose }) {
  const root = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), head = useRef<THREE.Group>(null), mouth = useRef<THREE.Mesh>(null);
  const live = useRef<Live>({ look: new THREE.Vector2(), lid: 0, mood: 0 });
  const vel = useRef(new THREE.Vector2());
  const st = useRef({ yaw: 0, pitch: 0, vy: 0, vp: 0, nextBlink: 1.6, glance: new THREE.Vector2(), nextGlance: 1, spin: 0, moved: -10, lastX: 0, lastY: 0 });
  const [hover, setHover] = useState(false);
  const { geo: skull } = useMemo(makeHead, []);
  const parts = useMemo(
    () => ({
      brows: [makeBrow(1), makeBrow(-1)],
      mouth: makeMouth(),
      cord: sweep(curveOf([[-0.62, 0.72, 0.58], [-0.2, 0.79, 0.84], [0.25, 0.7, 0.9], [0.68, 0.48, 0.66], [0.93, 0.28, 0.1], [0.72, 0.3, -0.62], [0, 0.42, -1.02], [-0.72, 0.52, -0.6], [-0.9, 0.62, 0.1], [-0.62, 0.72, 0.58]]), () => 0.026, () => 0.02, { segs: 90, radial: 8 }),
    }),
    [],
  );
  useEffect(() => () => void (document.body.style.cursor = ""), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 1 / 20), t = state.clock.elapsedTime, s = st.current, l = live.current;
    const d = THREE.MathUtils.damp;
    const { x: px, y: py } = state.pointer;
    if (Math.abs(px - s.lastX) + Math.abs(py - s.lastY) > 0.002) (s.moved = t), (s.lastX = px), (s.lastY = py);
    const watching = hover || t - s.moved < 3;
    const busy = (pose === "read" || pose === "laptop") && !hover;

    // small glances when nobody is moving the mouse
    if (t > s.nextGlance) {
      s.glance.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.35);
      s.nextGlance = t + 1.4 + Math.random() * 2.8;
    }
    const gx = watching ? px : s.glance.x, gy = watching ? py : s.glance.y;
    const tx = busy ? gx * 0.25 : gx, ty = busy ? -0.75 : gy;

    // the eyes lead...
    l.look.x = d(l.look.x, THREE.MathUtils.clamp(tx * 1.25 - s.yaw * 0.9, -1, 1), 14, dt);
    l.look.y = d(l.look.y, THREE.MathUtils.clamp(ty * 1.1 + s.pitch * 0.9, -1, 0.8), 14, dt);
    // ...and the head follows on a spring, with a touch of overshoot
    const goalYaw = tx * 0.42 + Math.sin(t * 0.45) * 0.035;
    const goalPitch = -ty * 0.2 + (busy ? 0.1 : 0) + (pose === "think" ? -0.08 : 0) + Math.sin(t * 0.62) * 0.018;
    s.vy += ((goalYaw - s.yaw) * 26 - s.vy * 7.5) * dt;
    s.vp += ((goalPitch - s.pitch) * 26 - s.vp * 7.5) * dt;
    s.yaw += s.vy * dt;
    s.pitch += s.vp * dt;
    vel.current.x = d(vel.current.x, THREE.MathUtils.clamp(s.vy + s.spin * 2, -2.5, 2.5), 7, dt);
    vel.current.y = d(vel.current.y, THREE.MathUtils.clamp(s.vp, -2, 2), 7, dt);

    const breath = Math.sin(t * 1.25);
    if (head.current) {
      const tilt = pose === "think" ? -0.13 : pose === "lost" ? Math.sin(t * 1.3) * 0.13 : pose === "wave" ? -0.07 : 0;
      head.current.rotation.set(s.pitch, s.yaw, d(head.current.rotation.z, tilt + Math.sin(t * 0.55) * 0.022 - s.yaw * 0.1, 4, dt));
      head.current.position.y = breath * 0.012;
    }
    if (body.current) {
      body.current.rotation.y = d(body.current.rotation.y, s.yaw * 0.3, 2.5, dt);
      body.current.rotation.z = Math.sin(t * 0.5) * 0.014;
      body.current.scale.set(1 + breath * 0.005, 1, 1 + breath * 0.014);
      body.current.position.y = 0.27 + breath * 0.01;
    }

    // mood: a slow smile; blink: fast down, slower up, sometimes twice
    l.mood = d(l.mood, hover || pose === "cheer" || pose === "wave" ? 1 : 0.04, 5, dt);
    if (mouth.current?.morphTargetInfluences) mouth.current.morphTargetInfluences[0] = l.mood;
    const b = t - s.nextBlink;
    let shut = 0;
    if (b > 0) {
      shut = b < 0.07 ? b / 0.07 : Math.max(0, 1 - (b - 0.07) / 0.15);
      if (b > 0.24) s.nextBlink = t + (Math.random() < 0.18 ? 0.12 : 2 + Math.random() * 3.4);
    }
    const rest = (busy ? 0.28 : 0.16) + l.mood * 0.1 + Math.max(0, -l.look.y) * 0.08;
    l.lid = Math.max(rest, shut);

    if (root.current) {
      s.spin = Math.max(0, s.spin - dt / 1.1);
      const k = 1 - s.spin, ease = k * k * (3 - 2 * k);
      root.current.rotation.y = s.spin > 0 ? ease * Math.PI * 2 : 0;
      root.current.position.y = position[1] + (pose === "cheer" ? Math.abs(Math.sin(t * 3.6)) * 0.05 : Math.sin(t * 0.8) * 0.02) + Math.sin(k * Math.PI) * (s.spin > 0 ? 0.22 : 0);
      root.current.scale.setScalar(d(root.current.scale.x, scale * (hover ? 1.025 : 1), 6, dt));
    }
  });

  return (
    <group
      ref={root}
      position={position}
      scale={scale}
    >
      {/* one simple invisible target keeps pointer tests cheap */}
      <mesh
        position={[0, -1.2, 0]}
        onPointerOver={(e) => (e.stopPropagation(), setHover(true), (document.body.style.cursor = "pointer"))}
        onPointerOut={() => (setHover(false), (document.body.style.cursor = ""))}
        onClick={(e) => (e.stopPropagation(), st.current.spin <= 0 && (st.current.spin = 1))}
      >
        <capsuleGeometry args={[0.95, 2.6, 4, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>

      <group ref={body}>
        <Body />
        <Arm side={1} pose={pose} />
        <Arm side={-1} pose={pose} />
        <Prop pose={pose} />
      </group>

      <group ref={head}>
        <mesh geometry={skull} receiveShadow><Skin vertexColors /></mesh>
        {[1, -1].map((s) => (
          <mesh key={s} position={[s * 0.665, -0.24, -0.02]} rotation={[0, s * 0.35, s * -0.12]} scale={[0.07, 0.19, 0.11]}>
            <sphereGeometry args={[1, 20, 16]} />
            <Skin />
          </mesh>
        ))}
        <Eye side={1} live={live} />
        <Eye side={-1} live={live} />
        {parts.brows.map((g, i) => (
          <mesh key={i} geometry={g}><meshStandardMaterial color="#33203a" roughness={0.7} /></mesh>
        ))}
        <mesh ref={mouth} geometry={parts.mouth} morphTargetInfluences={[0]}><meshStandardMaterial color="#6e2a2e" roughness={0.5} /></mesh>
        <Hair vel={vel} />
        <mesh geometry={parts.cord}><Lacquer color="#d3202f" glow={0.12} /></mesh>
        <FoxMask />
      </group>
    </group>
  );
}
