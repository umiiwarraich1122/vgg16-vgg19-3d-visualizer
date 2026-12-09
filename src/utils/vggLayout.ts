import * as THREE from 'three';
import {
  VGG16_STAGES,
  VGG19_STAGES,
  type VGGModelVariant,
  type VGGStage,
  type VGGBlockId,
} from '../data/vgg16';

export interface StageLayout {
  stage: VGGStage;
  x: number;
  w: number;
  h: number;
  d: number;
  color: THREE.Color;
}

const DIAGRAM_COLORS: Record<VGGStage['category'], string> = {
  input: '#8cd3ff',
  conv: '#5cb8ff',
  pool: '#ff5c6c',
  flatten: '#64ffda',
  fc: '#5ae68c',
  output: '#5ae68c',
};

function spatialVisualSize(dim: number): number {
  if (dim >= 224) return 5.2;
  if (dim >= 112) return 3.55;
  if (dim >= 56) return 2.25;
  if (dim >= 28) return 1.45;
  if (dim >= 14) return 0.95;
  return 0.62;
}

function channelVisualThickness(channels: number): number {
  if (channels <= 3) return 0.12;
  if (channels <= 64) return 0.24;
  if (channels <= 128) return 0.4;
  if (channels <= 256) return 0.62;
  return 0.96;
}

function buildStageLayouts(stages: VGGStage[]): StageLayout[] {
  let cursorX = 0;
  let prevBlock: VGGBlockId | null = null;
  let prevCenterX: number | null = null;

  const layouts: StageLayout[] = stages.map((stage) => {
    let w = 0.5;
    let h = 1.0;
    let d = 1.0;

    if (stage.category === 'input' || stage.category === 'conv' || stage.category === 'pool') {
      const sp = spatialVisualSize(stage.height ?? 7);
      h = sp;
      d = sp;
      w = channelVisualThickness(stage.channels ?? 64);
    } else if (stage.category === 'flatten') {
      w = 0.26;
      h = 0.28;
      d = 0.36;
    } else if (stage.category === 'fc') {
      w = 1.75;
      h = 0.28;
      d = 0.46;
    } else if (stage.category === 'output') {
      w = 1.15;
      h = 0.28;
      d = 0.46;
    }

    const blockGap = prevBlock !== null && prevBlock !== stage.block ? 0.55 : 0;
    const poolDropGap = stage.category === 'pool' ? 0.45 : 0;
    const intraGap = stage.category === 'input' ? 1.1 : 0.85;

    let x = cursorX + blockGap + poolDropGap + w / 2;
    // Guarantee minimum center-to-center spacing so 3D labels never collide
    if (prevCenterX !== null) {
      const minCenterStep = stage.category === 'pool' ? 1.95 : 1.62;
      x = Math.max(x, prevCenterX + minCenterStep);
    }

    cursorX = x + w / 2 + intraGap;
    prevCenterX = x;
    prevBlock = stage.block;

    return {
      stage,
      x,
      w,
      h,
      d,
      color: new THREE.Color(DIAGRAM_COLORS[stage.category]),
    };
  });

  const minX = layouts[0].x;
  const maxX = layouts[layouts.length - 1].x;
  const center = (minX + maxX) / 2;
  return layouts.map((l) => ({ ...l, x: l.x - center }));
}

export const STAGE_LAYOUTS: StageLayout[] = buildStageLayouts(VGG16_STAGES);
export const VGG19_STAGE_LAYOUTS: StageLayout[] = buildStageLayouts(VGG19_STAGES);

export function getStageLayouts(variant: VGGModelVariant): StageLayout[] {
  return variant === 'vgg19' ? VGG19_STAGE_LAYOUTS : STAGE_LAYOUTS;
}
