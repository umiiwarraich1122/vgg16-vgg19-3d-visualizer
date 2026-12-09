import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, RoundedBox, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { StageLayout } from '../../utils/vggLayout';
import { formatLayerParams } from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';
import {
  getCatStageVisuals,
  getBaseCatImageUrl,
  getTextureFromDataUrl,
  useCatVisualsRevision,
} from '../../utils/catFeatures';

function CatFullStageNode({
  layout,
  catRev,
  weightLayerCount,
}: {
  layout: StageLayout;
  catRev: number;
  weightLayerCount: number;
}) {
  const { stage, x, w, h, d, color } = layout;
  const selectStage = useVGGStore((s) => s.selectStage);
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);
  const showLabels = useVGGStore((s) => s.showLabels);
  const showKernels = useVGGStore((s) => s.showKernels);

  const visuals = useMemo(() => getCatStageVisuals(stage.id), [stage.id, catRev]);
  const mainUrl =
    stage.category === 'input'
      ? visuals.inputImageUrl
      : visuals.channels[0].dataUrl;
  const texture = useMemo(() => getTextureFromDataUrl(mainUrl), [mainUrl]);

  const boxMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const kernelRef = useRef<THREE.Mesh>(null);
  const activeWaveRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = isPlaying ? clock.getElapsedTime() * speed : 0.8;
    // Sequential forward-pass wave sweeping across 0..22
    const wavePos = ((t * 3.5) % 24) - 0.5;
    const dist = Math.abs(wavePos - stage.stageIndex);
    const waveBoost = Math.max(0, 1 - dist / 1.8);

    if (boxMatRef.current) {
      boxMatRef.current.emissiveIntensity = 0.25 + waveBoost * 1.1;
      boxMatRef.current.opacity = 0.22 + waveBoost * 0.28;
    }
    if (activeWaveRef.current) {
      activeWaveRef.current.visible = waveBoost > 0.2;
    }
    if (kernelRef.current) {
      const range = Math.max(h * 0.28, 0.08);
      kernelRef.current.position.y = Math.sin(t * 1.6 + stage.stageIndex) * range;
      kernelRef.current.position.z = Math.cos(t * 1.1 + stage.stageIndex) * range;
    }
  });

  const isSpatial =
    stage.category === 'input' ||
    stage.category === 'conv' ||
    stage.category === 'pool';

  const imgSize = Math.min(h, d) * 0.9;

  return (
    <group
      position={[x, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        selectStage(stage.id);
      }}
      onPointerEnter={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerLeave={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Main 3D Volume */}
      <RoundedBox args={[w, h, d]} radius={0.04} smoothness={3}>
        <meshStandardMaterial
          ref={boxMatRef}
          color={color}
          emissive={color}
          emissiveIntensity={0.28}
          transparent
          opacity={0.24}
          depthWrite={false}
        />
      </RoundedBox>
      <RoundedBox args={[w, h, d]} radius={0.04} smoothness={3}>
        <meshBasicMaterial color={color} wireframe transparent opacity={0.45} />
      </RoundedBox>

      {/* Active Forward-Pass Ring underneath */}
      <mesh ref={activeWaveRef} position={[0, -h / 2 - 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[Math.max(w, d) * 0.5, Math.max(w, d) * 0.68, 24]} />
        <meshBasicMaterial color="#69f0ae" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>

      {/* Real Cat / Extracted Feature Map on +X Square Face & Front Face */}
      {isSpatial && (
        <>
          <mesh position={[w / 2 + 0.015, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[imgSize, imgSize]} />
            <meshBasicMaterial map={texture} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[-w / 2 - 0.015, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[imgSize, imgSize]} />
            <meshBasicMaterial map={texture} side={THREE.DoubleSide} />
          </mesh>

          {/* Moving 3x3 / 2x2 Kernel Scanner on +X square face */}
          {showKernels && (stage.category === 'conv' || stage.category === 'pool') && (
            <mesh ref={kernelRef} position={[w / 2 + 0.05, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <boxGeometry
                args={[
                  Math.max(imgSize * 0.24, 0.14),
                  Math.max(imgSize * 0.24, 0.14),
                  0.06,
                ]}
              />
              <meshStandardMaterial
                color={stage.category === 'pool' ? '#ffd740' : '#00e5ff'}
                emissive={stage.category === 'pool' ? '#ffd740' : '#00e5ff'}
                emissiveIntensity={1.6}
                transparent
                opacity={0.75}
              />
            </mesh>
          )}
        </>
      )}

      {/* Classifier neuron spheres arranged horizontally along the bar */}
      {!isSpatial && (
        <group>
          {Array.from({ length: stage.category === 'output' ? 6 : 8 }).map((_, i, arr) => (
            <mesh key={i} position={[(i / (arr.length - 1) - 0.5) * (w * 0.8), 0, 0]}>
              <sphereGeometry args={[0.075, 10, 10]} />
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.85}
              />
            </mesh>
          ))}
        </group>
      )}

      {/* Top Labels */}
      {showLabels && (
        <group position={[0, h / 2 + 0.42, 0]}>
          {stage.weightLayerNumber !== null && (
            <Text
              position={[0, 0.54, 0]}
              fontSize={0.175}
              color="#ffd740"
              anchorX="center"
              anchorY="bottom"
              fontWeight={700}
            >
              {`L${stage.weightLayerNumber}/${weightLayerCount}`}
            </Text>
          )}
          <Text
            position={[0, 0.31, 0]}
            fontSize={0.185}
            color="#eef2ff"
            anchorX="center"
            anchorY="bottom"
          >
            {stage.shortName}
          </Text>
          <Text
            position={[0, 0.11, 0]}
            fontSize={0.12}
            color="#8d96b8"
            anchorX="center"
            anchorY="bottom"
          >
            {stage.outputShape.replace(' (1D Vector)', '').replace(' Class Probabilities', ' cls')}
          </Text>
          <Text
            position={[0, -0.07, 0]}
            fontSize={0.12}
            color={stage.totalParams > 0 ? '#69f0ae' : '#64708f'}
            anchorX="center"
            anchorY="bottom"
            fontWeight={600}
          >
            {formatLayerParams(stage.totalParams)}
          </Text>
        </group>
      )}
    </group>
  );
}

function FinalCatPredictionBadge({
  lastLayout,
  catRev,
}: {
  lastLayout: StageLayout;
  catRev: number;
}) {
  const baseUrl = useMemo(() => getBaseCatImageUrl(), [catRev]);
  const tex = useMemo(() => getTextureFromDataUrl(baseUrl), [baseUrl]);

  return (
    <group position={[lastLayout.x + 2.35, 0.15, 0]}>
      <Line
        points={[
          [-1.9, -0.15, 0],
          [-0.95, 0, 0],
        ]}
        color="#69f0ae"
        lineWidth={2}
      />
      <RoundedBox args={[2.1, 2.75, 0.16]} radius={0.08}>
        <meshStandardMaterial
          color="#0d1924"
          emissive="#69f0ae"
          emissiveIntensity={0.25}
          transparent
          opacity={0.9}
        />
      </RoundedBox>
      <RoundedBox args={[2.12, 2.77, 0.17]} radius={0.08}>
        <meshBasicMaterial color="#69f0ae" wireframe transparent opacity={0.65} />
      </RoundedBox>

      <Text position={[0, 1.05, 0.1]} fontSize={0.18} color="#69f0ae" anchorX="center" fontWeight={700}>
        PREDICTION
      </Text>
      <mesh position={[0, 0.2, 0.1]}>
        <planeGeometry args={[1.35, 1.35]} />
        <meshBasicMaterial map={tex} />
      </mesh>
      <Text position={[0, -0.72, 0.1]} fontSize={0.2} color="#ffffff" anchorX="center" fontWeight={700}>
        Tabby Cat
      </Text>
      <Text position={[0, -1.02, 0.1]} fontSize={0.22} color="#69f0ae" anchorX="center" fontWeight={700}>
        94.2%
      </Text>
    </group>
  );
}

export default function CatFullPipeline({
  layouts,
  weightLayerCount,
}: {
  layouts: StageLayout[];
  weightLayerCount: number;
}) {
  const catRev = useCatVisualsRevision();
  const lastLayout = layouts[layouts.length - 1];

  return (
    <group>
      {layouts.map((layout) => (
        <CatFullStageNode
          key={layout.stage.id}
          layout={layout}
          catRev={catRev}
          weightLayerCount={weightLayerCount}
        />
      ))}
      <FinalCatPredictionBadge lastLayout={lastLayout} catRev={catRev} />
    </group>
  );
}
