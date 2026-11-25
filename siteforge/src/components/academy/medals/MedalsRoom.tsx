"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { Medal3D, type MedalVisual } from "./Medal3D";

export type RoomMedal = MedalVisual & {
  moduleTitle: string;
  earnedAt: string;
  glbUrl?: string | null;
};

function useIsCompact() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const apply = () => setCompact(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return compact;
}

function Pedestal({ lit }: { lit: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.1, 0]} castShadow={false}>
        <cylinderGeometry args={[0.46, 0.54, 0.2, 24]} />
        <meshStandardMaterial color="#12100e" roughness={0.45} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.38, 0.38, 0.28, 20]} />
        <meshStandardMaterial color="#0e0c0a" roughness={0.5} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.36, 0.016, 8, 28]} />
        <meshStandardMaterial
          color={lit ? "#f0c14b" : "#3a2e22"}
          emissive={lit ? "#f0c14b" : "#000"}
          emissiveIntensity={lit ? 0.4 : 0}
          metalness={0.9}
          roughness={0.25}
        />
      </mesh>
      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.04, 24]} />
        <meshStandardMaterial color="#1a1410" roughness={0.35} metalness={0.65} />
      </mesh>
    </group>
  );
}

function RoomShell() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={false}>
        <circleGeometry args={[7.6, 48]} />
        <meshStandardMaterial color="#080706" roughness={0.7} metalness={0.25} />
      </mesh>
      {[2.4, 3.8, 5.2].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <torusGeometry args={[r, 0.01, 6, 64]} />
          <meshStandardMaterial
            color="#5a3d1c"
            emissive="#3a2810"
            emissiveIntensity={0.3}
            metalness={0.85}
            roughness={0.4}
          />
        </mesh>
      ))}
      <mesh position={[0, 2.2, 0]}>
        <cylinderGeometry args={[7.5, 7.5, 4.4, 32, 1, true]} />
        <meshStandardMaterial
          color="#100e0c"
          side={THREE.BackSide}
          roughness={0.9}
          metalness={0.1}
        />
      </mesh>
    </group>
  );
}

function PlaceholderDisc() {
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.35, 0]}>
      <cylinderGeometry args={[0.35, 0.35, 0.06, 24]} />
      <meshStandardMaterial color="#3a2a18" metalness={0.7} roughness={0.4} />
    </mesh>
  );
}

function MedalOnPedestal({
  medal,
  angle,
  radius,
  selected,
  onSelect,
  onEnter,
  targetSize,
}: {
  medal: RoomMedal;
  angle: number;
  radius: number;
  selected: boolean;
  onSelect: () => void;
  onEnter?: () => void;
  targetSize: number;
}) {
  const x = Math.sin(angle) * radius;
  const z = Math.cos(angle) * radius;

  return (
    <group position={[x, 0, z]} rotation={[0, angle + Math.PI, 0]}>
      <Pedestal lit={selected || medal.open} />
      <group
        position={[0, 0.58, 0]}
        scale={selected ? 1.1 : 1}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onEnter?.();
        }}
        onPointerOver={() => {
          document.body.style.cursor = "grab";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      >
        <Suspense fallback={<PlaceholderDisc />}>
          <Medal3D
            medal={medal}
            selected={selected}
            glbUrl={medal.glbUrl}
            grounded
            targetSize={targetSize}
          />
        </Suspense>
      </group>
    </group>
  );
}

function PreloadShared({ urls }: { urls: string[] }) {
  for (const u of urls) useGLTF.preload(u);
  return null;
}

/** Locked framing — full ring of medals visible, same default on phone & desktop. */
const VIEW = {
  distance: 9.4,
  targetY: 0.85,
  polarMin: Math.PI * 0.28,
  polarMax: Math.PI * 0.48,
  fov: 42,
  camY: 3.35,
} as const;

function Scene({
  medals,
  selectedId,
  onSelect,
  onEnter,
  preloadUrls,
  compact,
}: {
  medals: RoomMedal[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onEnter?: (id: string) => void;
  preloadUrls: string[];
  compact: boolean;
}) {
  const n = medals.length;
  const radius = useMemo(
    () => Math.max(compact ? 2.35 : 2.6, n * (compact ? 0.34 : 0.38)),
    [n, compact],
  );
  const medalSize = compact ? 1.08 : 1.0;

  return (
    <>
      <color attach="background" args={["#050403"]} />
      <fog attach="fog" args={["#050403", 12, 24]} />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={["#ffe2b8", "#1a1008", 0.7]} />
      <directionalLight position={[4, 8, 3]} intensity={1.8} color="#fff0d8" />
      <directionalLight position={[-3, 2, -4]} intensity={0.55} color="#8aa0ff" />
      <RoomShell />
      <PreloadShared urls={preloadUrls} />

      {medals.map((m, i) => {
        const angle = (i / n) * Math.PI * 2;
        return (
          <MedalOnPedestal
            key={m.id}
            medal={m}
            angle={angle}
            radius={radius}
            selected={selectedId === m.id}
            onSelect={() => onSelect(selectedId === m.id ? null : m.id)}
            onEnter={m.open ? () => onEnter?.(m.id) : undefined}
            targetSize={medalSize}
          />
        );
      })}

      <OrbitControls
        makeDefault
        enablePan={false}
        enableRotate
        enableZoom={false}
        autoRotate={!selectedId}
        autoRotateSpeed={0.45}
        enableDamping
        dampingFactor={0.08}
        minDistance={VIEW.distance}
        maxDistance={VIEW.distance}
        maxPolarAngle={VIEW.polarMax}
        minPolarAngle={VIEW.polarMin}
        target={[0, VIEW.targetY, 0]}
      />
    </>
  );
}

export function MedalsRoom({
  medals,
  selectedId,
  onSelect,
  onEnter,
}: {
  medals: RoomMedal[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onEnter?: (id: string) => void;
}) {
  const compact = useIsCompact();
  const preloadUrls = useMemo(() => {
    const set = new Set<string>();
    for (const m of medals) if (m.glbUrl) set.add(m.glbUrl);
    return [...set];
  }, [medals]);

  return (
    <div
      className={`medal-hall relative w-full overflow-hidden rounded-[22px] border border-[#c4a574]/40 bg-[#050403] shadow-[0_30px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,224,168,0.12)] sm:rounded-[28px] ${
        compact
          ? "h-[min(62svh,480px)]"
          : "h-[min(70vh,640px)] md:h-[min(76vh,700px)]"
      }`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(0,0,0,0.55)_100%)]"
      />
      <Canvas
        dpr={compact ? [1, 1.25] : [1, 1.5]}
        shadows={false}
        camera={{
          position: [0, VIEW.camY, VIEW.distance],
          fov: VIEW.fov,
          near: 0.1,
          far: 40,
        }}
        gl={{
          antialias: !compact,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.35,
          stencil: false,
        }}
        performance={{ min: 0.5 }}
      >
        <Suspense fallback={null}>
          <Scene
            medals={medals}
            selectedId={selectedId}
            onSelect={onSelect}
            onEnter={onEnter}
            preloadUrls={preloadUrls}
            compact={compact}
          />
        </Suspense>
      </Canvas>
      <p className="pointer-events-none absolute inset-x-2 bottom-2 z-[2] rounded-full border border-[#c4a574]/25 bg-black/60 px-2.5 py-1.5 text-center text-[10px] leading-snug tracking-wide text-[#d2c0b0] backdrop-blur-sm sm:inset-x-auto sm:start-3 sm:bottom-3 sm:max-w-none sm:px-3 sm:text-start sm:text-[11px]">
        {compact
          ? "גררו לסיבוב · לחצו לבחירה · לחיצה כפולה לכניסה"
          : "החדר מסתובב · גררו לסיבוב ידני · לחצו לבחירה · לחיצה כפולה לכניסה"}
      </p>
    </div>
  );
}
