import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, RoundedBox, Line } from '@react-three/drei';
import * as THREE from 'three';
import { getVGGModelConfig, CATEGORY_COLORS, type VGGStage } from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';
import {
  getCatStageVisuals,
  getBaseCatImageUrl,
  getTextureFromDataUrl,
  useCatVisualsRevision,
} from '../../utils/catFeatures';

function TexturedCatPlane({
  dataUrl,
  position,
  size = 2.6,
  borderColor = '#00e5ff',
}: {
  dataUrl: string;
  position: [number, number, number];
  size?: number;
  borderColor?: string;
}) {
  const texture = useMemo(() => getTextureFromDataUrl(dataUrl), [dataUrl]);

  return (
    <group position={position}>
      <mesh>
        <planeGeometry args={[size, size]} />
        <meshBasicMaterial map={texture} side={THREE.DoubleSide} />
      </mesh>
      <Line
        points={[
          [-size / 2, -size / 2, 0.01],
          [size / 2, -size / 2, 0.01],
          [size / 2, size / 2, 0.01],
          [-size / 2, size / 2, 0.01],
          [-size / 2, -size / 2, 0.01],
        ]}
        color={borderColor}
        lineWidth={1.6}
      />
    </group>
  );
}

function StreamParticles({
  startX,
  endX,
  color,
  count = 6,
}: {
  startX: number;
  endX: number;
  color: string;
  count?: number;
}) {
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);
  const refs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = isPlaying ? clock.getElapsedTime() * speed * 0.7 : 0.4;
    refs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const frac = (t + idx / count) % 1;
      mesh.position.x = THREE.MathUtils.lerp(startX, endX, frac);
      mesh.position.y = Math.sin(frac * Math.PI * 3 + idx) * 0.16;
      mesh.position.z = Math.cos(frac * Math.PI * 2 + idx) * 0.14;
    });
  });

  return (
    <group>
      <Line
        points={[
          [startX, 0, 0],
          [endX, 0, 0],
        ]}
        color={color}
        transparent
        opacity={0.45}
        lineWidth={1.5}
      />
      <mesh position={[endX - 0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.1, 0.22, 8]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {Array.from({ length: count }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          position={[startX, 0, 0]}
        >
          <sphereGeometry args={[0.07, 10, 10]} />
          <meshStandardMaterial color="#ffffff" emissive={color} emissiveIntensity={1.6} />
        </mesh>
      ))}
    </group>
  );
}

export default function CatExampleView({ stage }: { stage: VGGStage }) {
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);
  const selectStage = useVGGStore((s) => s.selectStage);
  const catRev = useCatVisualsRevision();

  const modelConfig = useMemo(() => getVGGModelConfig(modelVariant), [modelVariant]);
  const visuals = useMemo(() => getCatStageVisuals(stage.id), [stage.id, catRev]);
  const baseCatUrl = useMemo(() => getBaseCatImageUrl(), [catRev]);

  const stageColor = CATEGORY_COLORS[stage.category];
  const nextStage = modelConfig.stages[stage.stageIndex + 1] ?? null;

  const kernelScannerRef = useRef<THREE.Group>(null);
  const outDotRef = useRef<THREE.Mesh>(null);
  const convCubeGroupRef = useRef<THREE.Group>(null);

  // Move kernel smoothly across the cat portrait (ears -> eyes -> nose -> whiskers)
  useFrame(({ clock }) => {
    const t = isPlaying ? clock.getElapsedTime() * speed : 1.0;
    const scanX = Math.sin(t * 1.15) * 0.85;
    const scanY = Math.cos(t * 0.75) * 0.85;

    if (kernelScannerRef.current) {
      kernelScannerRef.current.position.x = scanX;
      kernelScannerRef.current.position.y = scanY;
    }
    if (outDotRef.current) {
      outDotRef.current.position.x = scanX * 0.72;
      outDotRef.current.position.y = scanY * 0.72;
    }
    if (convCubeGroupRef.current) {
      convCubeGroupRef.current.rotation.y = Math.sin(t * 0.8) * 0.22;
    }
  });

  const isConv = stage.category === 'conv';
  const isPool = stage.category === 'pool';
  const isOutput = stage.category === 'output';

  return (
    <group position={[0, 0.35, 0]}>
      {/* =========================================================
          1. LEFT: INPUT CAT / PREVIOUS FEATURE + LIVE MOVING KERNEL
          ========================================================= */}
      <group position={[-5.4, 0, 0]}>
        <Text position={[0, 2.05, 0]} fontSize={0.24} color="#4fc3f7" anchorX="center" fontWeight={700}>
          {stage.stageIndex <= 1 ? '1. Cat Input Image' : '1. Previous Layer Feature'}
        </Text>
        <Text position={[0, 1.72, 0]} fontSize={0.16} color="#b8bed4" anchorX="center">
          {stage.inputShape}
        </Text>

        {/* Incoming texture plane */}
        <TexturedCatPlane
          dataUrl={visuals.inputImageUrl}
          position={[0, 0, 0]}
          size={2.7}
          borderColor="#4fc3f7"
        />

        {/* Live Moving Kernel Scanner over the Cat! */}
        {(isConv || isPool) && (
          <group ref={kernelScannerRef} position={[0, 0, 0.08]}>
            <RoundedBox
              args={[isPool ? 0.56 : 0.44, isPool ? 0.56 : 0.44, 0.08]}
              radius={0.02}
            >
              <meshStandardMaterial
                color={isPool ? '#ffd740' : '#00e5ff'}
                emissive={isPool ? '#ffd740' : '#00e5ff'}
                emissiveIntensity={1.6}
                transparent
                opacity={0.45}
              />
            </RoundedBox>
            <RoundedBox
              args={[isPool ? 0.58 : 0.46, isPool ? 0.58 : 0.46, 0.09]}
              radius={0.02}
            >
              <meshBasicMaterial color={isPool ? '#ffd740' : '#00e5ff'} wireframe />
            </RoundedBox>
            <Text
              position={[0, 0.36, 0.05]}
              fontSize={0.14}
              color={isPool ? '#ffd740' : '#00e5ff'}
              anchorX="center"
              fontWeight={700}
            >
              {isPool ? '2×2 Pool' : '3×3 Kernel'}
            </Text>
          </group>
        )}

        {/* Small reference Cat thumbnail underneath when deep in network */}
        {stage.stageIndex > 1 && (
          <group position={[0, -2.0, 0]}>
            <TexturedCatPlane
              dataUrl={baseCatUrl}
              position={[-0.75, 0, 0]}
              size={0.85}
              borderColor="#ffffff"
            />
            <Text position={[0.35, 0, 0]} fontSize={0.14} color="#9aa3c2" anchorX="center" maxWidth={1.6}>
              Original Cat (224×224×3)
            </Text>
          </group>
        )}

        {/* Floor pad */}
        <mesh position={[0, -1.6, 0]}>
          <boxGeometry args={[3.0, 0.06, 1.4]} />
          <meshStandardMaterial color="#4fc3f7" emissive="#4fc3f7" emissiveIntensity={0.25} transparent opacity={0.2} />
        </mesh>
      </group>

      <StreamParticles startX={-3.75} endX={-2.35} color={stageColor} />

      {/* =========================================================
          2. CENTER: ACTIVE LAYER OPERATION (KERNEL / POOL / FC)
          ========================================================= */}
      <group position={[-0.7, 0, 0]}>
        <Text position={[0, 2.05, 0]} fontSize={0.24} color={stageColor} anchorX="center" fontWeight={700}>
          {stage.weightLayerNumber !== null
            ? `2. Layer ${stage.weightLayerNumber}/${modelConfig.weightLayerCount} (${stage.shortName})`
            : `2. ${stage.shortName} Operation`}
        </Text>
        <Text position={[0, 1.72, 0]} fontSize={0.15} color="#ffd740" anchorX="center" maxWidth={3.2}>
          {stage.operationSummary}
        </Text>
        <Text position={[0, 1.42, 0]} fontSize={0.14} color="#69f0ae" anchorX="center" maxWidth={3.4} fontWeight={700}>
          {`Params: ${stage.paramFormula}`}
        </Text>

        {isConv && (
          <group ref={convCubeGroupRef}>
            {/* 3x3 Weight Kernel Cubes */}
            <group position={[-0.55, 0, 0]}>
              {[-1, 0, 1].map((ry) =>
                [-1, 0, 1].map((rx) => (
                  <mesh key={`${rx}-${ry}`} position={[rx * 0.34, ry * 0.34, 0]}>
                    <boxGeometry args={[0.26, 0.26, 0.26]} />
                    <meshStandardMaterial
                      color="#ff9800"
                      emissive="#ff9800"
                      emissiveIntensity={1.0}
                    />
                  </mesh>
                )),
              )}
              <Text position={[0, -0.82, 0]} fontSize={0.15} color="#ffab40" anchorX="center">
                {`${stage.filters} × (3×3) Filters`}
              </Text>
            </group>

            {/* ReLU Gate */}
            <group position={[0.75, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.12, 1.5, 1.2]} />
                <meshStandardMaterial color="#69f0ae" emissive="#69f0ae" emissiveIntensity={0.55} transparent opacity={0.35} />
              </mesh>
              <Line
                points={[
                  [-0.35, -0.45, 0.65],
                  [0, -0.45, 0.65],
                  [0.35, 0.45, 0.65],
                ]}
                color="#69f0ae"
                lineWidth={2.5}
              />
              <Text position={[0, -0.95, 0]} fontSize={0.15} color="#69f0ae" anchorX="center">
                ReLU max(0,x)
              </Text>
            </group>
          </group>
        )}

        {isPool && (
          <group>
            {[-0.6, -0.2, 0.2, 0.6].map((xOff, i) => {
              const h = i === 1 ? 1.45 : 0.4 + i * 0.15;
              return (
                <mesh key={i} position={[xOff, -0.6 + h / 2, 0]}>
                  <boxGeometry args={[0.25, h, 0.25]} />
                  <meshStandardMaterial
                    color={i === 1 ? '#ffd740' : '#4fc3f7'}
                    emissive={i === 1 ? '#ffd740' : '#4fc3f7'}
                    emissiveIntensity={i === 1 ? 1.5 : 0.3}
                  />
                </mesh>
              );
            })}
            <Text position={[0, -0.95, 0]} fontSize={0.16} color="#ffd740" anchorX="center">
              Keeps Max Value (2× Smaller)
            </Text>
          </group>
        )}

        {isOutput && visuals.topPredictions && (
          <group>
            {visuals.topPredictions.map((pred, idx) => {
              const barW = Math.max(0.15, pred.prob * 2.1);
              const y = 0.75 - idx * 0.42;
              const isTop = idx === 0;
              return (
                <group key={pred.label} position={[-0.95, y, 0]}>
                  <mesh position={[barW / 2, 0, 0]}>
                    <boxGeometry args={[barW, 0.24, 0.22]} />
                    <meshStandardMaterial
                      color={isTop ? '#69f0ae' : '#4fc3f7'}
                      emissive={isTop ? '#69f0ae' : '#4fc3f7'}
                      emissiveIntensity={isTop ? 1.4 : 0.45}
                    />
                  </mesh>
                  <Text position={[-0.1, 0, 0.15]} fontSize={0.14} color={isTop ? '#69f0ae' : '#d0d7f0'} anchorX="right">
                    {`${pred.label} ${(pred.prob * 100).toFixed(1)}%`}
                  </Text>
                </group>
              );
            })}
          </group>
        )}

        {!isConv && !isPool && !isOutput && (
          <group>
            <RoundedBox args={[1.6, 1.4, 0.6]} radius={0.08}>
              <meshStandardMaterial color={stageColor} emissive={stageColor} emissiveIntensity={0.6} transparent opacity={0.38} />
            </RoundedBox>
            <Text position={[0, 0, 0.36]} fontSize={0.18} color="#ffffff" anchorX="center" maxWidth={1.4}>
              {stage.shortName}
            </Text>
          </group>
        )}

        <mesh position={[0, -1.6, 0]}>
          <boxGeometry args={[3.0, 0.06, 1.4]} />
          <meshStandardMaterial color={stageColor} emissive={stageColor} emissiveIntensity={0.25} transparent opacity={0.2} />
        </mesh>
      </group>

      <StreamParticles startX={0.95} endX={2.25} color="#69f0ae" />

      {/* =========================================================
          3. RIGHT: EXTRACTED CAT FEATURES PRODUCED BY THIS LAYER
          ========================================================= */}
      <group position={[4.5, 0, 0]}>
        <Text position={[0, 2.05, 0]} fontSize={0.24} color="#69f0ae" anchorX="center" fontWeight={700}>
          3. Extracted Cat Features
        </Text>
        <Text position={[0, 1.72, 0]} fontSize={0.16} color="#b8bed4" anchorX="center">
          {`${stage.outputShape} (4 sample channels shown)`}
        </Text>

        {/* 2x2 Grid of 4 Real Filtered Cat Feature Maps! */}
        {visuals.channels.map((ch, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const px = col === 0 ? -0.95 : 0.95;
          const py = row === 0 ? 0.68 : -0.78;
          return (
            <group key={ch.title} position={[px, py, 0]}>
              <TexturedCatPlane
                dataUrl={ch.dataUrl}
                position={[0, 0, 0]}
                size={1.2}
                borderColor="#69f0ae"
              />
              <Text position={[0, -0.72, 0]} fontSize={0.12} color="#ffffff" anchorX="center" fontWeight={600}>
                {ch.title}
              </Text>
            </group>
          );
        })}

        {/* Active pixel dot showing where kernel output lands */}
        {(isConv || isPool) && (
          <mesh ref={outDotRef} position={[-0.95, 0.68, 0.08]}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshStandardMaterial color="#ffffff" emissive="#69f0ae" emissiveIntensity={2.0} />
          </mesh>
        )}

        <mesh position={[0, -1.75, 0]}>
          <boxGeometry args={[3.7, 0.06, 1.4]} />
          <meshStandardMaterial color="#69f0ae" emissive="#69f0ae" emissiveIntensity={0.25} transparent opacity={0.2} />
        </mesh>
      </group>

      {/* =========================================================
          4. FAR RIGHT: FEATURES GOING TO NEXT LAYER ->
          ========================================================= */}
      {nextStage && (
        <>
          <StreamParticles startX={6.45} endX={7.4} color="#ffd740" count={5} />
          <group
            position={[8.4, 0, 0]}
            onClick={(e) => {
              e.stopPropagation();
              selectStage(nextStage.id);
            }}
            onPointerEnter={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerLeave={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            <Text position={[0, 1.55, 0]} fontSize={0.2} color="#ffd740" anchorX="center" fontWeight={700}>
              Next Layer →
            </Text>
            <RoundedBox args={[1.4, 1.8, 0.9]} radius={0.07}>
              <meshStandardMaterial
                color={CATEGORY_COLORS[nextStage.category]}
                emissive={CATEGORY_COLORS[nextStage.category]}
                emissiveIntensity={0.55}
                transparent
                opacity={0.35}
              />
            </RoundedBox>
            <RoundedBox args={[1.4, 1.8, 0.9]} radius={0.07}>
              <meshBasicMaterial color="#ffd740" wireframe transparent opacity={0.7} />
            </RoundedBox>
            <Text position={[0, 0.15, 0.55]} fontSize={0.2} color="#ffffff" anchorX="center" fontWeight={700}>
              {nextStage.shortName}
            </Text>
            <Text position={[0, -0.2, 0.55]} fontSize={0.13} color="#ffd740" anchorX="center">
              {nextStage.weightLayerNumber !== null
                ? `Layer ${nextStage.weightLayerNumber}/${modelConfig.weightLayerCount}`
                : 'Pooling / Reshape'}
            </Text>
            <Text position={[0, -1.2, 0]} fontSize={0.13} color="#b8bed4" anchorX="center">
              Click to advance
            </Text>
          </group>
        </>
      )}
    </group>
  );
}
