import { useMemo, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Grid, Text, RoundedBox, Line } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  getVGGModelConfig,
  formatLayerParams,
  type VGGBlockMeta,
  type VGGStage,
} from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';
import { getStageLayouts, type StageLayout } from '../../utils/vggLayout';
import LayerExplodedView from './LayerExplodedView';
import CatExampleView from './CatExampleView';
import CatFullPipeline from './CatFullPipeline';

function FeatureMapSlices({
  w,
  h,
  d,
  channels,
  category,
  color,
  isSelected,
}: {
  w: number;
  h: number;
  d: number;
  channels: number;
  category: VGGStage['category'];
  color: THREE.Color;
  isSelected: boolean;
}) {
  const sliceCount =
    category === 'input'
      ? 3
      : channels <= 64
        ? 4
        : channels <= 128
          ? 5
          : channels <= 256
            ? 7
            : 9;

  const rgbColors = ['#ff5252', '#69f0ae', '#4fc3f7'];

  return (
    <group>
      {Array.from({ length: sliceCount }).map((_, idx) => {
        const t = idx / (sliceCount - 1) - 0.5;
        const offsetX = t * (w * 0.78);
        const sliceColor =
          category === 'input' ? rgbColors[idx % 3] : color.getStyle();
        return (
          <mesh key={idx} position={[offsetX, 0, 0]}>
            <boxGeometry args={[0.025, h * 0.9, d * 0.9]} />
            <meshStandardMaterial
              color={sliceColor}
              emissive={sliceColor}
              emissiveIntensity={isSelected ? 0.85 : 0.25}
              transparent
              opacity={category === 'input' ? 0.55 : 0.28}
              roughness={0.3}
              metalness={0.4}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function SlidingKernel({
  w,
  h,
  d,
  isPlaying,
  speed,
  isSelected,
  isPool,
  phaseOffset,
}: {
  w: number;
  h: number;
  d: number;
  isPlaying: boolean;
  speed: number;
  isSelected: boolean;
  isPool: boolean;
  phaseOffset: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const kernelH = Math.min(h * 0.28, 0.42);
  const kernelD = kernelH;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = isPlaying ? clock.getElapsedTime() * speed * 1.4 + phaseOffset : phaseOffset;
    const rangeY = Math.max(h * 0.32, 0.1);
    const rangeZ = Math.max(d * 0.32, 0.1);
    ref.current.position.y = Math.sin(t * 1.7) * rangeY;
    ref.current.position.z = Math.cos(t * 1.1) * rangeZ;
  });

  const kernelColor = isPool ? '#ffd740' : '#00e5ff';

  return (
    <mesh ref={ref} position={[w / 2 + 0.08, 0, 0]}>
      <boxGeometry args={[0.14, kernelH, kernelD]} />
      <meshStandardMaterial
        color={kernelColor}
        emissive={kernelColor}
        emissiveIntensity={isSelected ? 1.8 : 1.0}
        transparent
        opacity={0.75}
      />
    </mesh>
  );
}

function FCNeuronColumn({
  w,
  neurons,
  color,
  isSelected,
  isOutput,
}: {
  w: number;
  neurons: number;
  color: THREE.Color;
  isSelected: boolean;
  isOutput: boolean;
}) {
  const count = isOutput ? 6 : 9;
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const t = i / (count - 1) - 0.5;
        const x = t * (w * 0.82);
        return (
          <mesh key={i} position={[x, 0, 0]}>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={isSelected ? 1.5 : 0.55}
              roughness={0.2}
              metalness={0.5}
            />
          </mesh>
        );
      })}
      {/* Visual hint for neuron count */}
      <Text
        position={[0, -0.35, 0]}
        fontSize={0.16}
        color="#9aa3c2"
        anchorX="center"
        anchorY="top"
      >
        {`${neurons.toLocaleString()} units`}
      </Text>
    </group>
  );
}

function StageNode({
  layout,
  weightLayerCount,
}: {
  layout: StageLayout;
  weightLayerCount: number;
}) {
  const { stage, x, w, h, d, color } = layout;
  const selectedStageId = useVGGStore((s) => s.selectedStageId);
  const selectStage = useVGGStore((s) => s.selectStage);
  const listMode = useVGGStore((s) => s.listMode);
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);
  const showLabels = useVGGStore((s) => s.showLabels);
  const showKernels = useVGGStore((s) => s.showKernels);

  const isSelected = selectedStageId === stage.id;
  const isDimmed = listMode === '16-layers' && stage.weightLayerNumber === null && !isSelected;

  const boxMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    if (!boxMatRef.current) return;
    if (isSelected) {
      const pulse = Math.sin(clock.getElapsedTime() * 3.5) * 0.25;
      boxMatRef.current.emissiveIntensity = 1.15 + pulse;
      boxMatRef.current.opacity = 0.42;
    } else if (isPlaying && !isDimmed) {
      const wave = Math.sin(clock.getElapsedTime() * speed * 1.6 - stage.stageIndex * 0.45) * 0.14;
      boxMatRef.current.emissiveIntensity = 0.28 + Math.max(0, wave);
      boxMatRef.current.opacity = 0.22;
    } else {
      boxMatRef.current.emissiveIntensity = isDimmed ? 0.08 : 0.24;
      boxMatRef.current.opacity = isDimmed ? 0.1 : 0.22;
    }
  });

  const wireColor = isSelected ? '#00e5ff' : color.getStyle();

  return (
    <group position={[x, 0, 0]}>
      {/* Clickable outer volume */}
      <RoundedBox
        args={[w, h, d]}
        radius={0.05}
        smoothness={4}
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
        <meshStandardMaterial
          ref={boxMatRef}
          color={color}
          emissive={color}
          emissiveIntensity={0.28}
          transparent
          opacity={0.22}
          roughness={0.25}
          metalness={0.5}
          depthWrite={false}
        />
      </RoundedBox>

      {/* Crisp wireframe edge */}
      <RoundedBox args={[w, h, d]} radius={0.05} smoothness={4}>
        <meshBasicMaterial
          color={wireColor}
          wireframe
          transparent
          opacity={isSelected ? 0.9 : isDimmed ? 0.14 : 0.4}
        />
      </RoundedBox>

      {/* Selection halo ring */}
      {isSelected && (
        <mesh position={[0, -h / 2 - 0.18, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.55, Math.max(w, d) * 0.72, 32]} />
          <meshBasicMaterial color="#00e5ff" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Internal geometry depending on stage type */}
      {(stage.category === 'input' || stage.category === 'conv' || stage.category === 'pool') && (
        <FeatureMapSlices
          w={w}
          h={h}
          d={d}
          channels={stage.channels ?? 64}
          category={stage.category}
          color={color}
          isSelected={isSelected}
        />
      )}

      {(stage.category === 'fc' || stage.category === 'output') && (
        <FCNeuronColumn
          w={w}
          neurons={stage.neurons ?? 4096}
          color={color}
          isSelected={isSelected}
          isOutput={stage.category === 'output'}
        />
      )}

      {/* Animated 3x3 Conv Kernel or 2x2 Pool Window */}
      {showKernels && (stage.category === 'conv' || stage.category === 'pool') && !isDimmed && (
        <SlidingKernel
          w={w}
          h={h}
          d={d}
          isPlaying={isPlaying}
          speed={speed}
          isSelected={isSelected}
          isPool={stage.category === 'pool'}
          phaseOffset={stage.stageIndex * 0.7}
        />
      )}

      {/* Top Labels */}
      {showLabels && (
        <group position={[0, h / 2 + 0.42, 0]}>
          {stage.weightLayerNumber !== null && (
            <Text
              position={[0, 0.54, 0]}
              fontSize={0.175}
              color={isSelected ? '#00e5ff' : '#ffd740'}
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
            color={isSelected ? '#ffffff' : isDimmed ? '#5a617a' : '#e6ebf7'}
            anchorX="center"
            anchorY="bottom"
          >
            {stage.shortName}
          </Text>
          <Text
            position={[0, 0.11, 0]}
            fontSize={0.12}
            color={isDimmed ? '#464b61' : '#8d96b8'}
            anchorX="center"
            anchorY="bottom"
          >
            {stage.outputShape.replace(' (1D Vector)', '').replace(' Class Probabilities', ' cls')}
          </Text>
          <Text
            position={[0, -0.07, 0]}
            fontSize={0.12}
            color={isDimmed ? '#464b61' : stage.totalParams > 0 ? '#69f0ae' : '#64708f'}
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

function BlockPlatforms({
  blocks,
  layouts,
}: {
  blocks: VGGBlockMeta[];
  layouts: StageLayout[];
}) {
  const showBlockPlates = useVGGStore((s) => s.showBlockPlates);
  if (!showBlockPlates) return null;

  return (
    <group position={[0, -3.1, 0]}>
      {blocks.map((block) => {
        const members = layouts.filter((l) => l.stage.block === block.id);
        if (members.length === 0) return null;
        const left = members[0].x - members[0].w / 2 - 0.25;
        const right = members[members.length - 1].x + members[members.length - 1].w / 2 + 0.25;
        const width = right - left;
        const centerX = (left + right) / 2;

        return (
          <group key={block.id} position={[centerX, 0, 0]}>
            <mesh>
              <boxGeometry args={[width, 0.08, 3.8]} />
              <meshStandardMaterial
                color={block.color}
                emissive={block.color}
                emissiveIntensity={0.22}
                transparent
                opacity={0.18}
              />
            </mesh>
            <Line
              points={[
                [-width / 2, 0.05, 1.9],
                [width / 2, 0.05, 1.9],
                [width / 2, 0.05, -1.9],
                [-width / 2, 0.05, -1.9],
                [-width / 2, 0.05, 1.9],
              ]}
              color={block.color}
              transparent
              opacity={0.45}
              lineWidth={1.2}
            />
            <Text
              position={[0, 0.08, 2.25]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.26}
              color={block.color}
              anchorX="center"
              anchorY="middle"
              fontWeight={700}
            >
              {block.title.toUpperCase()}
            </Text>
            <Text
              position={[0, 0.08, 2.58]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.16}
              color="#9aa3c2"
              anchorX="center"
              anchorY="middle"
            >
              {block.subtitle}
            </Text>
          </group>
        );
      })}
    </group>
  );
}

function DataFlowConnections({ layouts }: { layouts: StageLayout[] }) {
  const showDataFlow = useVGGStore((s) => s.showDataFlow);
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);

  const particleRefs = useRef<(THREE.Mesh | null)[]>([]);
  const totalParticles = 24;

  const minX = layouts[0].x;
  const maxX = layouts[layouts.length - 1].x;

  useFrame(({ clock }) => {
    if (!showDataFlow) return;
    const t = isPlaying ? clock.getElapsedTime() * speed * 0.14 : 0.25;
    particleRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const frac = (t + idx / totalParticles) % 1;
      const px = THREE.MathUtils.lerp(minX, maxX, frac);
      mesh.position.x = px;
      mesh.position.y = Math.sin(frac * Math.PI * 10 + idx) * 0.22;
      mesh.position.z = Math.cos(frac * Math.PI * 8 + idx) * 0.22;
    });
  });

  return (
    <group>
      {/* Inter-layer connector lines */}
      {layouts.slice(0, -1).map((curr, i) => {
        const next = layouts[i + 1];
        const x1 = curr.x + curr.w / 2;
        const x2 = next.x - next.w / 2;
        return (
          <group key={curr.stage.id}>
            <Line
              points={[
                [x1, 0, 0],
                [x2, 0, 0],
              ]}
              color="#4fc3f7"
              transparent
              opacity={0.35}
              lineWidth={1.2}
            />
            <mesh position={[x2 - 0.08, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.08, 0.18, 8]} />
              <meshBasicMaterial color="#4fc3f7" transparent opacity={0.6} />
            </mesh>
          </group>
        );
      })}

      {/* Animated data flow particles */}
      {showDataFlow &&
        Array.from({ length: totalParticles }).map((_, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              particleRefs.current[idx] = el;
            }}
          >
            <sphereGeometry args={[0.08, 10, 10]} />
            <meshStandardMaterial
              color="#69f0ae"
              emissive="#00e5ff"
              emissiveIntensity={1.6}
            />
          </mesh>
        ))}
    </group>
  );
}

function CameraController() {
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const viewMode = useVGGStore((s) => s.viewMode);
  const cameraResetTrigger = useVGGStore((s) => s.cameraResetTrigger);
  const autoRotate = useVGGStore((s) => s.autoRotate);

  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();
  const desiredCamPos = useRef(new THREE.Vector3(10.5, 5.4, 29.0));
  const desiredTarget = useRef(new THREE.Vector3(-0.3, 0, 0));
  const isAnimating = useRef(false);

  // Switch between Overview, Exploded Layer Detail, Cat Example, and Full Cat Pipeline cameras
  useEffect(() => {
    const zOffset = modelVariant === 'vgg19' ? 4.2 : 0;
    if (viewMode === 'layer-detail') {
      desiredCamPos.current.set(0, 2.8, 17.5);
      desiredTarget.current.set(0, 0.1, 0);
      isAnimating.current = true;
    } else if (viewMode === 'cat-example') {
      desiredCamPos.current.set(1.2, 1.8, 18.2);
      desiredTarget.current.set(1.2, 0.15, 0);
      isAnimating.current = true;
    } else if (viewMode === 'cat-full') {
      desiredCamPos.current.set(10.5, 5.4, 30.0 + zOffset);
      desiredTarget.current.set(0, 0, 0);
      isAnimating.current = true;
    } else {
      desiredCamPos.current.set(10.5, 5.4, 29.0 + zOffset);
      desiredTarget.current.set(-0.3, 0, 0);
      isAnimating.current = true;
    }
  }, [modelVariant, viewMode, cameraResetTrigger]);

  // Two-finger horizontal trackpad swipe -> smooth left/right pan along the model
  useEffect(() => {
    const dom = gl.domElement;
    const rightVec = new THREE.Vector3();

    const onWheel = (e: WheelEvent) => {
      const controls = controlsRef.current;
      if (!controls) return;

      // Horizontal two-finger swipe on mouse pad (or Shift + scroll)
      const isHorizontalSwipe =
        !e.ctrlKey && Math.abs(e.deltaX) > 0 && Math.abs(e.deltaX) >= Math.abs(e.deltaY) * 0.6;
      const isShiftPan = !e.ctrlKey && e.shiftKey && Math.abs(e.deltaY) > 0;

      if (isHorizontalSwipe || isShiftPan) {
        e.preventDefault();
        e.stopPropagation();
        isAnimating.current = false;

        const delta = isHorizontalSwipe ? e.deltaX : e.deltaY;
        const dist = camera.position.distanceTo(controls.target);
        const panAmount = delta * dist * 0.0014;

        camera.updateMatrixWorld();
        rightVec.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
        rightVec.multiplyScalar(panAmount);

        camera.position.add(rightVec);
        controls.target.add(rightVec);
        controls.update();
      }
    };

    dom.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => {
      dom.removeEventListener('wheel', onWheel, { capture: true });
    };
  }, [camera, gl]);

  useFrame(() => {
    if (!isAnimating.current || !controlsRef.current) return;
    camera.position.lerp(desiredCamPos.current, 0.1);
    controlsRef.current.target.lerp(desiredTarget.current, 0.12);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(desiredCamPos.current) < 0.05 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.05
    ) {
      isAnimating.current = false;
    }
  });

  const stopAutoAnim = () => {
    isAnimating.current = false;
  };

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      autoRotate={autoRotate}
      autoRotateSpeed={0.45}
      enableDamping
      dampingFactor={0.06}
      enablePan
      screenSpacePanning
      zoomToCursor
      panSpeed={1.15}
      zoomSpeed={1.15}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      minDistance={3}
      maxDistance={65}
      onStart={stopAutoAnim}
    />
  );
}

export default function VGGScene() {
  const defaultCameraPos = useMemo<[number, number, number]>(() => [10.5, 5.4, 29.0], []);
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const viewMode = useVGGStore((s) => s.viewMode);
  const selectedStageId = useVGGStore((s) => s.selectedStageId);
  const modelConfig = useMemo(() => getVGGModelConfig(modelVariant), [modelVariant]);
  const layouts = useMemo(() => getStageLayouts(modelVariant), [modelVariant]);
  const selectedStage =
    modelConfig.stages.find((s) => s.id === selectedStageId) ?? modelConfig.stages[1];

  return (
    <div className="w-full h-full">
      <Canvas
        camera={{ position: defaultCameraPos, fov: 48, near: 0.1, far: 300 }}
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#07080f']} />
        <fog attach="fog" args={['#07080f', 45, 140]} />

        <ambientLight intensity={0.35} />
        <pointLight position={[12, 14, 14]} intensity={1.1} color="#4fc3f7" />
        <pointLight position={[-14, 10, -10]} intensity={0.7} color="#b388ff" />
        <directionalLight position={[0, 10, 8]} intensity={0.5} />

        <Stars radius={90} depth={40} count={1400} factor={2.5} saturation={0.4} fade speed={0.4} />
        <Grid
          position={[0, -3.25, 0]}
          args={[90, 40]}
          cellSize={1}
          cellThickness={0.35}
          cellColor="#171b36"
          sectionSize={5}
          sectionThickness={0.75}
          sectionColor="#262c56"
          fadeDistance={55}
          fadeStrength={1.6}
        />

        <CameraController />

        {viewMode === 'overview' && (
          <>
            <BlockPlatforms blocks={modelConfig.blocks} layouts={layouts} />
            <DataFlowConnections layouts={layouts} />
            {layouts.map((layout) => (
              <StageNode
                key={layout.stage.id}
                layout={layout}
                weightLayerCount={modelConfig.weightLayerCount}
              />
            ))}
          </>
        )}
        {viewMode === 'cat-full' && (
          <>
            <BlockPlatforms blocks={modelConfig.blocks} layouts={layouts} />
            <DataFlowConnections layouts={layouts} />
            <CatFullPipeline
              layouts={layouts}
              weightLayerCount={modelConfig.weightLayerCount}
            />
          </>
        )}
        {viewMode === 'layer-detail' && <LayerExplodedView stage={selectedStage} />}
        {viewMode === 'cat-example' && <CatExampleView stage={selectedStage} />}

        <EffectComposer>
          <Bloom intensity={0.45} luminanceThreshold={0.7} luminanceSmoothing={0.4} mipmapBlur />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
