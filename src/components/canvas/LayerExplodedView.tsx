import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, RoundedBox, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { VGGStage } from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';

export interface PartMetadata {
  id: string;
  title: string;
  badge: string;
  color: string;
  description: string;
}

export function getPartsForStage(stage: VGGStage): PartMetadata[] {
  if (stage.category === 'conv') {
    return [
      {
        id: 'input-channels',
        title: '1. Input Channels',
        badge: `${stage.inputShape}`,
        color: '#4fc3f7',
        description: `Receives ${stage.inChannels} stacked feature-map channels of size ${stage.height}×${stage.width}. Every 3×3 filter reads across ALL ${stage.inChannels} input channels simultaneously.`,
      },
      {
        id: 'padding',
        title: '2. Zero Padding',
        badge: 'pad = 1 (Same)',
        color: '#00e5ff',
        description: `Adds a 1-pixel border of zeros around the ${stage.height}×${stage.width} input so the 3×3 kernel preserves exact spatial dimensions (${stage.outputShape}).`,
      },
      {
        id: 'kernel-bias',
        title: '3. 3×3 Kernel + Bias',
        badge: `${stage.filters} filters · s=1`,
        color: '#ff9800',
        description: `${stage.filters} learnable 3×3×${stage.inChannels} kernels slide 1 px at a time (dot-product sum + 1 bias per filter). Formula: ${stage.paramFormula}.`,
      },
      {
        id: 'relu',
        title: '4. ReLU Activation',
        badge: 'max(0, x)',
        color: '#69f0ae',
        description: 'Zeroes out negative activations (red) and passes positive feature responses (green), adding non-linearity without vanishing gradients.',
      },
      {
        id: 'output-channels',
        title: '5. Output Channels',
        badge: `${stage.outputShape}`,
        color: '#ffab40',
        description: `Produces ${stage.filters} separate feature maps (channels), each highlighting a distinct learned pattern. Receptive field: ${stage.receptiveField}.`,
      },
    ];
  }

  if (stage.category === 'pool') {
    return [
      {
        id: 'pool-input',
        title: '1. Input Channels',
        badge: `${stage.inputShape}`,
        color: '#4fc3f7',
        description: `Takes ${stage.channels} feature maps. A 2×2 window scans each channel independently with stride 2 (jumping 2 pixels each step).`,
      },
      {
        id: 'pool-max',
        title: '2. MaxPool 2×2 Selector',
        badge: 'MAX(a,b,c,d) · 0 weights',
        color: '#ffd740',
        description: 'Picks ONLY the strongest (maximum) value inside each 2×2 patch and discards the other 3 values. Adds translation invariance with 0 learnable weights.',
      },
      {
        id: 'pool-output',
        title: '3. Downsampled Channels',
        badge: `${stage.outputShape}`,
        color: '#ffab40',
        description: `Spatial width and height are halved (${stage.inputShape} → ${stage.outputShape}), reducing spatial activations by 75% while keeping all ${stage.channels} channels.`,
      },
    ];
  }

  if (stage.category === 'input') {
    return [
      {
        id: 'rgb-r',
        title: '1. Red Channel',
        badge: '224 × 224 × 1',
        color: '#ff5252',
        description: 'Red color intensity plane of the 224×224 input image (50,176 pixel values).',
      },
      {
        id: 'rgb-g',
        title: '2. Green Channel',
        badge: '224 × 224 × 1',
        color: '#69f0ae',
        description: 'Green color intensity plane of the 224×224 input image (50,176 pixel values).',
      },
      {
        id: 'rgb-b',
        title: '3. Blue Channel',
        badge: '224 × 224 × 1',
        color: '#4fc3f7',
        description: 'Blue color intensity plane of the 224×224 input image (50,176 pixel values).',
      },
      {
        id: 'mean-sub',
        title: '4. Mean Subtraction',
        badge: 'X − μ_ImageNet',
        color: '#00e5ff',
        description: 'Subtracts the ImageNet mean [123.68, 116.78, 103.94] from R, G, B to zero-center inputs for stable gradient flow into Conv1_1.',
      },
    ];
  }

  if (stage.category === 'flatten') {
    return [
      {
        id: 'flat-vol',
        title: '1. Final 3D Tensor',
        badge: '7 × 7 × 512',
        color: '#ff7043',
        description: 'The compact 7×7 spatial grid across 512 semantic channels emerging from MaxPool5.',
      },
      {
        id: 'flat-op',
        title: '2. Unroll / Reshape',
        badge: '0 parameters',
        color: '#64ffda',
        description: 'Unrolls all 512 7×7 feature grids sequentially into a flat 1D vector without modifying any values or learning weights.',
      },
      {
        id: 'flat-vec',
        title: '3. 1D Feature Vector',
        badge: '25,088 elements',
        color: '#b388ff',
        description: '25,088-element vector ready to feed the Fully Connected Classifier (FC1).',
      },
    ];
  }

  if (stage.category === 'fc') {
    return [
      {
        id: 'fc-in',
        title: '1. Input Vector',
        badge: `${stage.inputShape} units`,
        color: '#4fc3f7',
        description: `Receives the ${stage.inputShape}-dimensional feature vector from the previous layer.`,
      },
      {
        id: 'fc-weights',
        title: '2. Dense Matrix + Bias',
        badge: `${stage.totalParams.toLocaleString()} params`,
        color: '#b388ff',
        description: `Every output neuron connects to every input element via dense matrix W + bias b. Formula: ${stage.paramFormula}.`,
      },
      {
        id: 'fc-relu',
        title: '3. ReLU Activation',
        badge: 'max(0, x)',
        color: '#69f0ae',
        description: 'Applies element-wise ReLU non-linearity across all 4,096 neurons.',
      },
      {
        id: 'fc-dropout',
        title: '4. Dropout (p = 0.50)',
        badge: '50% randomly off',
        color: '#ff6e9c',
        description: 'Randomly silences 50% of neurons during training (shown blinking dim) to prevent overfitting in these massive dense layers.',
      },
    ];
  }

  // Output / FC3
  return [
    {
      id: 'out-in',
      title: '1. 4,096 Embedding',
      badge: '4,096 units',
      color: '#b388ff',
      description: 'High-level 4,096-D semantic feature vector from FC2.',
    },
    {
      id: 'out-linear',
      title: '2. Class Logits (W₃·h₂+b₃)',
      badge: '4,097,000 params',
      color: '#00e5ff',
      description: 'Computes 1,000 raw class scores (logits), one per ImageNet category.',
    },
    {
      id: 'out-softmax',
      title: '3. Softmax Probabilities',
      badge: 'Σ P(class) = 1.0',
      color: '#69f0ae',
      description: 'Converts the 1,000 logits into calibrated probabilities between 0 and 1, highlighting the top predicted class.',
    },
  ];
}

function PartPlatform({
  x,
  width = 2.6,
  part,
  children,
}: {
  x: number;
  width?: number;
  part: PartMetadata;
  children: React.ReactNode;
}) {
  const selectedPartId = useVGGStore((s) => s.selectedPartId);
  const selectPart = useVGGStore((s) => s.selectPart);
  const isSelected = selectedPartId === part.id;

  return (
    <group
      position={[x, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        selectPart(isSelected ? null : part.id);
      }}
      onPointerEnter={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerLeave={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {children}

      {/* Floor pad */}
      <group position={[0, -2.0, 0]}>
        <mesh>
          <boxGeometry args={[width, 0.07, 2.8]} />
          <meshStandardMaterial
            color={part.color}
            emissive={part.color}
            emissiveIntensity={isSelected ? 0.9 : 0.25}
            transparent
            opacity={isSelected ? 0.35 : 0.16}
          />
        </mesh>
        <Line
          points={[
            [-width / 2, 0.045, 1.4],
            [width / 2, 0.045, 1.4],
            [width / 2, 0.045, -1.4],
            [-width / 2, 0.045, -1.4],
            [-width / 2, 0.045, 1.4],
          ]}
          color={isSelected ? '#ffffff' : part.color}
          transparent
          opacity={isSelected ? 0.95 : 0.5}
          lineWidth={isSelected ? 2 : 1}
        />
      </group>

      {/* Top Labels */}
      <Text
        position={[0, 2.15, 0]}
        fontSize={0.23}
        color={isSelected ? '#ffffff' : part.color}
        anchorX="center"
        anchorY="bottom"
        fontWeight={700}
      >
        {part.title}
      </Text>
      <Text
        position={[0, 1.85, 0]}
        fontSize={0.16}
        color="#c6cde6"
        anchorX="center"
        anchorY="bottom"
      >
        {part.badge}
      </Text>
    </group>
  );
}

function FlowArrow({ x1, x2, color = '#00e5ff' }: { x1: number; x2: number; color?: string }) {
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);
  const dotRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!dotRef.current) return;
    const t = isPlaying ? (clock.getElapsedTime() * speed * 0.9) % 1 : 0.5;
    dotRef.current.position.x = THREE.MathUtils.lerp(x1, x2, t);
  });

  return (
    <group>
      <Line
        points={[
          [x1, 0, 0],
          [x2, 0, 0],
        ]}
        color={color}
        transparent
        opacity={0.45}
        lineWidth={1.5}
      />
      <mesh position={[x2 - 0.1, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.1, 0.22, 8]} />
        <meshBasicMaterial color={color} transparent opacity={0.75} />
      </mesh>
      <mesh ref={dotRef} position={[(x1 + x2) / 2, 0, 0]}>
        <sphereGeometry args={[0.08, 10, 10]} />
        <meshStandardMaterial color="#ffffff" emissive={color} emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

/* =====================================================
   1. CONV2D EXPLODED 3D VIEW (5 Separate Working Parts)
   ===================================================== */
function ConvExploded3D({ stage, parts }: { stage: VGGStage; parts: PartMetadata[] }) {
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);

  const patchRef = useRef<THREE.Mesh>(null);
  const kernelGroupRef = useRef<THREE.Group>(null);
  const outPixelRef = useRef<THREE.Mesh>(null);
  const negSphereRef = useRef<THREE.Mesh>(null);
  const posSphereRef = useRef<THREE.Mesh>(null);

  const inSlices = Math.min(Math.max(stage.inChannels === 3 ? 3 : 6, 3), 6);
  const outSlices = Math.min(Math.max((stage.filters ?? 64) >= 256 ? 8 : 6, 5), 8);
  const rgbColors = ['#ff5252', '#69f0ae', '#4fc3f7'];

  useFrame(({ clock }) => {
    const t = isPlaying ? clock.getElapsedTime() * speed : 1.0;
    const scanY = Math.sin(t * 1.4) * 0.72;
    const scanZ = Math.cos(t * 0.9) * 0.72;

    if (patchRef.current) {
      patchRef.current.position.y = scanY;
      patchRef.current.position.z = scanZ;
    }
    if (kernelGroupRef.current) {
      kernelGroupRef.current.position.y = scanY * 0.45;
      kernelGroupRef.current.position.z = scanZ * 0.45;
    }
    if (outPixelRef.current) {
      outPixelRef.current.position.y = scanY;
      outPixelRef.current.position.z = scanZ;
    }

    // ReLU particle animation: negative gets blocked at gate (x=0), positive passes through!
    const cycle = (t * 0.55) % 1;
    if (negSphereRef.current) {
      const negX = THREE.MathUtils.lerp(-0.9, 0.0, Math.min(cycle * 1.6, 1));
      const scale = cycle < 0.6 ? 1 : Math.max(0.05, 1 - (cycle - 0.6) * 3);
      negSphereRef.current.position.set(negX, -0.45, 0);
      negSphereRef.current.scale.setScalar(scale);
    }
    if (posSphereRef.current) {
      const posX = THREE.MathUtils.lerp(-0.9, 0.9, cycle);
      posSphereRef.current.position.set(posX, 0.45, 0);
      posSphereRef.current.scale.setScalar(1.0);
    }
  });

  return (
    <group>
      {/* PART 1: Input Channels */}
      <PartPlatform x={-6.4} width={2.4} part={parts[0]}>
        <group>
          {Array.from({ length: inSlices }).map((_, i) => {
            const xOff = (i / (inSlices - 1) - 0.5) * 1.1;
            const c = stage.inChannels === 3 ? rgbColors[i % 3] : '#4fc3f7';
            return (
              <mesh key={i} position={[xOff, 0, 0]}>
                <boxGeometry args={[0.04, 2.2, 2.2]} />
                <meshStandardMaterial
                  color={c}
                  emissive={c}
                  emissiveIntensity={0.35}
                  transparent
                  opacity={0.38}
                />
              </mesh>
            );
          })}
          {/* Sliding 3x3 receptive patch on input */}
          <mesh ref={patchRef} position={[0.62, 0, 0]}>
            <boxGeometry args={[0.08, 0.55, 0.55]} />
            <meshStandardMaterial color="#00e5ff" emissive="#00e5ff" emissiveIntensity={1.6} transparent opacity={0.8} />
          </mesh>
        </group>
      </PartPlatform>

      <FlowArrow x1={-5.0} x2={-4.4} color="#4fc3f7" />

      {/* PART 2: Zero Padding Border */}
      <PartPlatform x={-3.2} width={2.1} part={parts[1]}>
        <group>
          {/* Inner active feature region */}
          <mesh>
            <boxGeometry args={[0.14, 1.85, 1.85]} />
            <meshStandardMaterial color="#4fc3f7" emissive="#4fc3f7" emissiveIntensity={0.3} transparent opacity={0.32} />
          </mesh>
          {/* Outer 1px Zero-Padding Frame */}
          <RoundedBox args={[0.18, 2.35, 2.35]} radius={0.03} smoothness={2}>
            <meshBasicMaterial color="#00e5ff" wireframe transparent opacity={0.85} />
          </RoundedBox>
          <Text position={[0, 1.28, 0]} fontSize={0.18} color="#00e5ff" anchorX="center">
            0  0  0  (pad=1)
          </Text>
        </group>
      </PartPlatform>

      <FlowArrow x1={-2.0} x2={-1.35} color="#00e5ff" />

      {/* PART 3: 3x3 Kernel (9 Weight Cubes) + Bias */}
      <PartPlatform x={0} width={2.5} part={parts[2]}>
        <group>
          <group ref={kernelGroupRef} position={[-0.25, 0, 0]}>
            {[-1, 0, 1].map((ry) =>
              [-1, 0, 1].map((rz) => (
                <mesh key={`${ry}-${rz}`} position={[0, ry * 0.36, rz * 0.36]}>
                  <boxGeometry args={[0.24, 0.28, 0.28]} />
                  <meshStandardMaterial
                    color="#ff9800"
                    emissive="#ff9800"
                    emissiveIntensity={1.0}
                    roughness={0.2}
                    metalness={0.5}
                  />
                </mesh>
              )),
            )}
          </group>
          {/* Bias node + Dot-product sum */}
          <mesh position={[0.68, 0, 0]}>
            <sphereGeometry args={[0.22, 16, 16]} />
            <meshStandardMaterial color="#ffd740" emissive="#ffd740" emissiveIntensity={1.3} />
          </mesh>
          <Text position={[0.68, -0.45, 0]} fontSize={0.17} color="#ffd740" anchorX="center">
            Σ(W·X) + Bias
          </Text>
        </group>
      </PartPlatform>

      <FlowArrow x1={1.35} x2={2.0} color="#ff9800" />

      {/* PART 4: ReLU Activation Gate */}
      <PartPlatform x={3.2} width={2.1} part={parts[3]}>
        <group>
          {/* ReLU Gate Plane */}
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.06, 2.0, 1.8]} />
            <meshStandardMaterial color="#69f0ae" emissive="#69f0ae" emissiveIntensity={0.5} transparent opacity={0.28} />
          </mesh>
          {/* ReLU curve */}
          <Line
            points={[
              [-0.8, -0.7, 0.95],
              [0, -0.7, 0.95],
              [0.8, 0.7, 0.95],
            ]}
            color="#69f0ae"
            lineWidth={2.5}
          />
          {/* Negative value blocked */}
          <mesh ref={negSphereRef}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial color="#ff5252" emissive="#ff5252" emissiveIntensity={1.4} />
          </mesh>
          <Text position={[-0.45, -0.82, 0]} fontSize={0.14} color="#ff5252" anchorX="center">
            neg → 0
          </Text>
          {/* Positive value passes */}
          <mesh ref={posSphereRef}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial color="#69f0ae" emissive="#69f0ae" emissiveIntensity={1.5} />
          </mesh>
          <Text position={[0.4, 0.82, 0]} fontSize={0.14} color="#69f0ae" anchorX="center">
            pos → pass
          </Text>
        </group>
      </PartPlatform>

      <FlowArrow x1={4.4} x2={5.0} color="#69f0ae" />

      {/* PART 5: Fanned Output Feature Channels */}
      <PartPlatform x={6.4} width={2.5} part={parts[4]}>
        <group>
          {Array.from({ length: outSlices }).map((_, i) => {
            const xOff = (i / (outSlices - 1) - 0.5) * 1.45;
            return (
              <mesh key={i} position={[xOff, 0, 0]}>
                <boxGeometry args={[0.035, 2.2, 2.2]} />
                <meshStandardMaterial
                  color="#ffab40"
                  emissive="#ff9800"
                  emissiveIntensity={0.45}
                  transparent
                  opacity={0.34}
                />
              </mesh>
            );
          })}
          <mesh ref={outPixelRef} position={[0.8, 0, 0]}>
            <boxGeometry args={[0.09, 0.28, 0.28]} />
            <meshStandardMaterial color="#69f0ae" emissive="#69f0ae" emissiveIntensity={1.8} />
          </mesh>
        </group>
      </PartPlatform>
    </group>
  );
}

/* =====================================================
   2. MAXPOOL 2x2 EXPLODED 3D VIEW
   ===================================================== */
function PoolExploded3D({ parts }: { parts: PartMetadata[] }) {
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);
  const winRef = useRef<THREE.Mesh>(null);
  const barRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = isPlaying ? clock.getElapsedTime() * speed : 0.8;
    // Step stride=2 style discrete jumps
    const step = Math.floor(t * 1.5) % 4;
    const coords: [number, number][] = [
      [0.55, 0.55],
      [0.55, -0.55],
      [-0.55, -0.55],
      [-0.55, 0.55],
    ];
    if (winRef.current) {
      winRef.current.position.y = coords[step][0];
      winRef.current.position.z = coords[step][1];
    }

    const heights = [
      [0.5, 1.35, 0.35, 0.7],
      [1.4, 0.4, 0.6, 0.5],
      [0.3, 0.65, 1.3, 0.45],
      [0.6, 0.5, 0.4, 1.45],
    ][step];

    barRefs.current.forEach((b, idx) => {
      if (!b) return;
      b.scale.y = heights[idx];
      b.position.y = -0.8 + heights[idx] * 0.5;
    });
  });

  return (
    <group>
      <PartPlatform x={-4.4} width={2.6} part={parts[0]}>
        <group>
          {[-0.45, -0.15, 0.15, 0.45].map((xOff, i) => (
            <mesh key={i} position={[xOff, 0, 0]}>
              <boxGeometry args={[0.04, 2.2, 2.2]} />
              <meshStandardMaterial color="#4fc3f7" emissive="#4fc3f7" emissiveIntensity={0.35} transparent opacity={0.35} />
            </mesh>
          ))}
          <mesh ref={winRef} position={[0.56, 0.55, 0.55]}>
            <boxGeometry args={[0.1, 0.85, 0.85]} />
            <meshStandardMaterial color="#ffd740" emissive="#ffd740" emissiveIntensity={1.6} transparent opacity={0.75} />
          </mesh>
        </group>
      </PartPlatform>

      <FlowArrow x1={-2.9} x2={-1.7} color="#ffd740" />

      <PartPlatform x={0} width={2.8} part={parts[1]}>
        <group>
          {[-0.6, -0.2, 0.2, 0.6].map((zOff, idx) => (
            <mesh
              key={idx}
              ref={(el) => {
                barRefs.current[idx] = el;
              }}
              position={[0, -0.3, zOff]}
            >
              <boxGeometry args={[0.32, 1.0, 0.28]} />
              <meshStandardMaterial color="#ffd740" emissive="#ff9800" emissiveIntensity={0.9} />
            </mesh>
          ))}
        </group>
      </PartPlatform>

      <FlowArrow x1={1.7} x2={2.9} color="#ffab40" />

      <PartPlatform x={4.4} width={2.4} part={parts[2]}>
        <group>
          {[-0.45, -0.15, 0.15, 0.45].map((xOff, i) => (
            <mesh key={i} position={[xOff, 0, 0]}>
              <boxGeometry args={[0.04, 1.15, 1.15]} />
              <meshStandardMaterial color="#ffab40" emissive="#ffab40" emissiveIntensity={0.55} transparent opacity={0.55} />
            </mesh>
          ))}
        </group>
      </PartPlatform>
    </group>
  );
}

/* =====================================================
   3. INPUT RGB EXPLODED 3D VIEW
   ===================================================== */
function InputExploded3D({ parts }: { parts: PartMetadata[] }) {
  const rgb = ['#ff5252', '#69f0ae', '#4fc3f7'];
  const xs = [-5.0, -1.8, 1.4];

  return (
    <group>
      {xs.map((x, idx) => (
        <group key={idx}>
          <PartPlatform x={x} width={2.3} part={parts[idx]}>
            <mesh>
              <boxGeometry args={[0.08, 2.3, 2.3]} />
              <meshStandardMaterial
                color={rgb[idx]}
                emissive={rgb[idx]}
                emissiveIntensity={0.65}
                transparent
                opacity={0.55}
              />
            </mesh>
          </PartPlatform>
          <FlowArrow x1={x + 1.25} x2={x + 1.95} color={rgb[idx]} />
        </group>
      ))}
      <PartPlatform x={4.8} width={2.5} part={parts[3]}>
        <group>
          <RoundedBox args={[0.55, 2.1, 2.1]} radius={0.06}>
            <meshStandardMaterial color="#00e5ff" emissive="#00e5ff" emissiveIntensity={0.5} transparent opacity={0.35} />
          </RoundedBox>
          <Text position={[0, 0, 1.15]} fontSize={0.22} color="#ffffff" anchorX="center">
            X - μ_RGB
          </Text>
        </group>
      </PartPlatform>
    </group>
  );
}

/* =====================================================
   4. FLATTEN EXPLODED 3D VIEW
   ===================================================== */
function FlattenExploded3D({ parts }: { parts: PartMetadata[] }) {
  return (
    <group>
      <PartPlatform x={-4.2} width={2.4} part={parts[0]}>
        <group>
          {[-0.5, -0.25, 0, 0.25, 0.5].map((xOff, i) => (
            <mesh key={i} position={[xOff, 0, 0]}>
              <boxGeometry args={[0.05, 1.3, 1.3]} />
              <meshStandardMaterial color="#ff7043" emissive="#ff7043" emissiveIntensity={0.5} transparent opacity={0.5} />
            </mesh>
          ))}
        </group>
      </PartPlatform>
      <FlowArrow x1={-2.8} x2={-1.5} color="#64ffda" />
      <PartPlatform x={0} width={2.4} part={parts[1]}>
        <RoundedBox args={[1.4, 0.55, 0.55]} radius={0.08}>
          <meshStandardMaterial color="#64ffda" emissive="#64ffda" emissiveIntensity={0.75} transparent opacity={0.45} />
        </RoundedBox>
      </PartPlatform>
      <FlowArrow x1={1.5} x2={2.8} color="#b388ff" />
      <PartPlatform x={4.2} width={2.2} part={parts[2]}>
        <group>
          {Array.from({ length: 12 }).map((_, i) => (
            <mesh key={i} position={[0, (i / 11 - 0.5) * 2.5, 0]}>
              <sphereGeometry args={[0.09, 12, 12]} />
              <meshStandardMaterial color="#b388ff" emissive="#b388ff" emissiveIntensity={1.1} />
            </mesh>
          ))}
        </group>
      </PartPlatform>
    </group>
  );
}

/* =====================================================
   5. FULLY CONNECTED (FC1 / FC2 / FC3) EXPLODED 3D VIEW
   ===================================================== */
function FCExploded3D({ stage, parts }: { stage: VGGStage; parts: PartMetadata[] }) {
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const speed = useVGGStore((s) => s.speed);
  const dropRefs = useRef<(THREE.Mesh | null)[]>([]);
  const barRefs = useRef<(THREE.Mesh | null)[]>([]);
  const isOutput = stage.category === 'output';

  const inYs = useMemo(() => Array.from({ length: 7 }, (_, i) => (i / 6 - 0.5) * 2.2), []);
  const outYs = useMemo(() => Array.from({ length: 7 }, (_, i) => (i / 6 - 0.5) * 2.2), []);

  useFrame(({ clock }) => {
    const t = isPlaying ? clock.getElapsedTime() * speed : 0.5;
    if (!isOutput) {
      dropRefs.current.forEach((mesh, idx) => {
        if (!mesh) return;
        const active = Math.sin(t * 2.2 + idx * 1.9) > 0;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = active ? 1.4 : 0.1;
        mat.opacity = active ? 1.0 : 0.25;
      });
    } else {
      barRefs.current.forEach((mesh, idx) => {
        if (!mesh) return;
        const val = idx === 2 ? 1.7 : 0.25 + 0.35 * Math.abs(Math.sin(t + idx));
        mesh.scale.y = val;
        mesh.position.y = -0.9 + val * 0.5;
      });
    }
  });

  if (isOutput) {
    return (
      <group>
        <PartPlatform x={-4.4} width={2.3} part={parts[0]}>
          <group>
            {inYs.map((y, i) => (
              <mesh key={i} position={[0, y, 0]}>
                <sphereGeometry args={[0.1, 12, 12]} />
                <meshStandardMaterial color="#b388ff" emissive="#b388ff" emissiveIntensity={1.0} />
              </mesh>
            ))}
          </group>
        </PartPlatform>
        <FlowArrow x1={-3.0} x2={-1.8} color="#00e5ff" />
        <PartPlatform x={0} width={2.8} part={parts[1]}>
          <group>
            {inYs.map((y1, i) =>
              outYs.map((y2, j) => (
                <Line
                  key={`${i}-${j}`}
                  points={[
                    [-0.85, y1, 0],
                    [0.85, y2, 0],
                  ]}
                  color="#00e5ff"
                  transparent
                  opacity={0.28}
                  lineWidth={1}
                />
              )),
            )}
            {outYs.map((y, i) => (
              <mesh key={i} position={[0.85, y, 0]}>
                <sphereGeometry args={[0.09, 10, 10]} />
                <meshStandardMaterial color="#00e5ff" emissive="#00e5ff" emissiveIntensity={1.1} />
              </mesh>
            ))}
          </group>
        </PartPlatform>
        <FlowArrow x1={1.8} x2={3.0} color="#69f0ae" />
        <PartPlatform x={4.4} width={2.8} part={parts[2]}>
          <group>
            {[-0.8, -0.4, 0, 0.4, 0.8].map((zOff, idx) => (
              <mesh
                key={idx}
                ref={(el) => {
                  barRefs.current[idx] = el;
                }}
                position={[0, -0.4, zOff]}
              >
                <boxGeometry args={[0.35, 1.0, 0.25]} />
                <meshStandardMaterial
                  color={idx === 2 ? '#69f0ae' : '#00e5ff'}
                  emissive={idx === 2 ? '#69f0ae' : '#00e5ff'}
                  emissiveIntensity={idx === 2 ? 1.5 : 0.6}
                />
              </mesh>
            ))}
          </group>
        </PartPlatform>
      </group>
    );
  }

  return (
    <group>
      <PartPlatform x={-5.4} width={2.2} part={parts[0]}>
        <group>
          {inYs.map((y, i) => (
            <mesh key={i} position={[0, y, 0]}>
              <sphereGeometry args={[0.1, 12, 12]} />
              <meshStandardMaterial color="#4fc3f7" emissive="#4fc3f7" emissiveIntensity={1.1} />
            </mesh>
          ))}
        </group>
      </PartPlatform>

      <FlowArrow x1={-4.1} x2={-3.3} color="#b388ff" />

      <PartPlatform x={-1.8} width={2.5} part={parts[1]}>
        <group>
          {inYs.map((y1, i) =>
            outYs.map((y2, j) => (
              <Line
                key={`${i}-${j}`}
                points={[
                  [-0.75, y1, 0],
                  [0.75, y2, 0],
                ]}
                color="#b388ff"
                transparent
                opacity={0.3}
                lineWidth={1}
              />
            )),
          )}
          <mesh position={[0, -1.3, 0.5]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshStandardMaterial color="#ffd740" emissive="#ffd740" emissiveIntensity={1.2} />
          </mesh>
        </group>
      </PartPlatform>

      <FlowArrow x1={-0.3} x2={0.5} color="#69f0ae" />

      <PartPlatform x={1.8} width={2.2} part={parts[2]}>
        <Line
          points={[
            [-0.7, -0.7, 0],
            [0, -0.7, 0],
            [0.7, 0.7, 0],
          ]}
          color="#69f0ae"
          lineWidth={3}
        />
      </PartPlatform>

      <FlowArrow x1={3.1} x2={3.9} color="#ff6e9c" />

      <PartPlatform x={5.4} width={2.3} part={parts[3]}>
        <group>
          {outYs.map((y, i) => (
            <mesh
              key={i}
              ref={(el) => {
                dropRefs.current[i] = el;
              }}
              position={[0, y, 0]}
            >
              <sphereGeometry args={[0.12, 12, 12]} />
              <meshStandardMaterial
                color="#ff6e9c"
                emissive="#ff6e9c"
                emissiveIntensity={1.0}
                transparent
                opacity={1}
              />
            </mesh>
          ))}
        </group>
      </PartPlatform>
    </group>
  );
}

export default function LayerExplodedView({ stage }: { stage: VGGStage }) {
  const parts = useMemo(() => getPartsForStage(stage), [stage]);

  return (
    <group position={[0, 0.2, 0]}>
      {stage.category === 'conv' && <ConvExploded3D stage={stage} parts={parts} />}
      {stage.category === 'pool' && <PoolExploded3D parts={parts} />}
      {stage.category === 'input' && <InputExploded3D parts={parts} />}
      {stage.category === 'flatten' && <FlattenExploded3D parts={parts} />}
      {(stage.category === 'fc' || stage.category === 'output') && (
        <FCExploded3D stage={stage} parts={parts} />
      )}
    </group>
  );
}
