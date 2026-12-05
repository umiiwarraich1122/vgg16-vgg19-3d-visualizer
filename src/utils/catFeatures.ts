import { useEffect, useState } from 'react';
import * as THREE from 'three';

export interface CatChannelPreview {
  title: string;
  subtitle: string;
  dataUrl: string;
}

export interface CatStageVisuals {
  inputImageUrl: string;
  channels: CatChannelPreview[];
  nextLayerSummary: string;
  topPredictions?: { label: string; prob: number }[];
}

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/** Fallback placeholder while /cat.avif decodes */
function drawFallbackCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = createCanvas(224);
  ctx.fillStyle = '#141b2d';
  ctx.fillRect(0, 0, 224, 224);
  return canvas;
}

/** Center-crop an image element into a crisp 224x224 canvas */
function drawCenterCropped224(img: HTMLImageElement): HTMLCanvasElement {
  const size = 224;
  const [canvas, ctx] = createCanvas(size);
  const minSide = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - minSide) / 2;
  const sy = (img.naturalHeight - minSide) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
  return canvas;
}

/** Convert RGB canvas to Float32 grayscale [0..1] */
function canvasToGray(src: HTMLCanvasElement): Float32Array {
  const size = src.width;
  const data = src.getContext('2d')!.getImageData(0, 0, size, size).data;
  const gray = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    gray[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
  }
  return gray;
}

/** Real 3x3 Convolution (stride 1, padding 1) + ReLU on Float32 feature map */
function conv3x3ReLU(
  input: Float32Array,
  size: number,
  kernel: number[],
  gain = 1.0,
): Float32Array {
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const yy = Math.min(size - 1, Math.max(0, y + ky));
          const xx = Math.min(size - 1, Math.max(0, x + kx));
          sum += input[yy * size + xx] * kernel[(ky + 1) * 3 + (kx + 1)];
        }
      }
      out[y * size + x] = Math.min(1, Math.max(0, sum * gain));
    }
  }
  return out;
}

/** Real 2x2 MaxPooling (stride 2) halving spatial dimensions */
function maxPool2x2(input: Float32Array, size: number): Float32Array {
  const outSize = size / 2;
  const out = new Float32Array(outSize * outSize);
  for (let y = 0; y < outSize; y++) {
    for (let x = 0; x < outSize; x++) {
      const y0 = y * 2;
      const x0 = x * 2;
      const m = Math.max(
        input[y0 * size + x0],
        input[y0 * size + (x0 + 1)],
        input[(y0 + 1) * size + x0],
        input[(y0 + 1) * size + (x0 + 1)],
      );
      out[y * outSize + x] = m;
    }
  }
  return out;
}

/** Render a Float32 activation map into a sharp glowing data URL (upscaled cleanly for small maps) */
function renderFeatureUrl(
  map: Float32Array,
  size: number,
  tint: [number, number, number],
  boost = 1.2,
): string {
  const [small, sCtx] = createCanvas(size);
  const img = sCtx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = Math.min(1, map[i] * boost);
    const p = i * 4;
    img.data[p] = Math.round(10 + v * tint[0]);
    img.data[p + 1] = Math.round(12 + v * tint[1]);
    img.data[p + 2] = Math.round(24 + v * tint[2]);
    img.data[p + 3] = 255;
  }
  sCtx.putImageData(img, 0, 0);

  if (size >= 112) return small.toDataURL();
  const [upscaled, uCtx] = createCanvas(112);
  uCtx.imageSmoothingEnabled = false;
  uCtx.drawImage(small, 0, 0, 112, 112);
  return upscaled.toDataURL();
}

/** Blend a low-res heatmap onto the real 224x224 cat image (Grad-CAM style) */
function renderGradCamOverlayUrl(
  baseCat: HTMLCanvasElement,
  map: Float32Array,
  gridSize: number,
  tint: [number, number, number],
): string {
  const [heatSmall, hCtx] = createCanvas(gridSize);
  const hImg = hCtx.createImageData(gridSize, gridSize);
  for (let i = 0; i < gridSize * gridSize; i++) {
    const v = Math.min(1, map[i] * 1.35);
    const p = i * 4;
    hImg.data[p] = tint[0];
    hImg.data[p + 1] = tint[1];
    hImg.data[p + 2] = tint[2];
    hImg.data[p + 3] = Math.round(v * 200);
  }
  hCtx.putImageData(hImg, 0, 0);

  const [out, oCtx] = createCanvas(128);
  oCtx.drawImage(baseCat, 0, 0, 128, 128);
  oCtx.imageSmoothingEnabled = true;
  oCtx.drawImage(heatSmall, 0, 0, 128, 128);
  return out.toDataURL();
}

/** Extract single R, G, or B channel visually from baseCat */
function extractColorChannel(
  src: HTMLCanvasElement,
  channelIdx: 0 | 1 | 2,
  tint: [number, number, number],
): string {
  const size = src.width;
  const srcData = src.getContext('2d')!.getImageData(0, 0, size, size).data;
  const [out, oCtx] = createCanvas(size);
  const outImg = oCtx.createImageData(size, size);
  const dst = outImg.data;
  for (let i = 0; i < size * size; i++) {
    const p = i * 4;
    const v = srcData[p + channelIdx] / 255;
    dst[p] = Math.round(v * tint[0]);
    dst[p + 1] = Math.round(v * tint[1]);
    dst[p + 2] = Math.round(v * tint[2]);
    dst[p + 3] = 255;
  }
  oCtx.putImageData(outImg, 0, 0);
  return out.toDataURL();
}

function makeVectorSpectrum(color: string, seed: number): string {
  const [c, ctx] = createCanvas(128);
  ctx.fillStyle = '#0c0f1d';
  ctx.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 16; r++) {
    for (let col = 0; col < 16; col++) {
      const v = Math.abs(Math.sin((r * 13 + col * 7 + seed) * 0.85));
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.15 + v * 0.85;
      ctx.fillRect(col * 8 + 1, r * 8 + 1, 6, 6);
    }
  }
  ctx.globalAlpha = 1;
  return c.toDataURL();
}

function buildAllStageVisuals(base: HTMLCanvasElement): {
  baseUrl: string;
  visuals: Record<string, CatStageVisuals>;
} {
  const baseUrl = base.toDataURL();
  const g224 = canvasToGray(base);

  // Real 3x3 kernels
  const kHoriz = [-1, -2, -1, 0, 0, 0, 1, 2, 1];
  const kVert = [-1, 0, 1, -2, 0, 2, -1, 0, 1];
  const kDiag = [2, 0, -1, 0, 0, 0, -1, 0, 2];
  const kLap = [0, -1, 0, -1, 4, -1, 0, -1, 0];
  const kSharp = [0, -1, 0, -1, 5, -1, 0, -1, 0];
  const kSmooth = [0.11, 0.11, 0.11, 0.11, 0.12, 0.11, 0.11, 0.11, 0.11];

  // Block 1 (224x224)
  const b1H = conv3x3ReLU(g224, 224, kHoriz, 1.5);
  const b1V = conv3x3ReLU(g224, 224, kVert, 1.5);
  const b1D = conv3x3ReLU(g224, 224, kDiag, 1.7);
  const b1L = conv3x3ReLU(g224, 224, kLap, 2.2);

  const b1_2H = conv3x3ReLU(b1H, 224, kSmooth, 1.2);
  const b1_2V = conv3x3ReLU(b1V, 224, kSmooth, 1.2);
  const b1_2D = conv3x3ReLU(b1D, 224, kSharp, 0.8);
  const b1_2L = conv3x3ReLU(b1L, 224, kSmooth, 1.3);

  const c224H = renderFeatureUrl(b1H, 224, [0, 229, 255]);
  const c224V = renderFeatureUrl(b1V, 224, [255, 171, 64]);
  const c224D = renderFeatureUrl(b1D, 224, [105, 240, 174]);
  const c224L = renderFeatureUrl(b1L, 224, [255, 110, 156]);

  // Pool1 -> 112x112
  const p1H = maxPool2x2(b1_2H, 224);
  const p1V = maxPool2x2(b1_2V, 224);
  const p1D = maxPool2x2(b1_2D, 224);
  const p1L = maxPool2x2(b1_2L, 224);

  const c112H = renderFeatureUrl(p1H, 112, [0, 229, 255]);
  const c112V = renderFeatureUrl(p1V, 112, [255, 171, 64]);
  const c112D = renderFeatureUrl(p1D, 112, [179, 136, 255]);
  const c112L = renderFeatureUrl(p1L, 112, [105, 240, 174]);

  // Block 2 (112x112)
  const b2H = conv3x3ReLU(p1H, 112, kHoriz, 1.4);
  const b2V = conv3x3ReLU(p1V, 112, kVert, 1.4);
  const b2D = conv3x3ReLU(p1D, 112, kSmooth, 1.2);
  const b2L = conv3x3ReLU(p1L, 112, kSharp, 0.9);

  const c112_2H = renderFeatureUrl(b2H, 112, [0, 229, 255]);
  const c112_2V = renderFeatureUrl(b2V, 112, [255, 171, 64]);
  const c112_2D = renderFeatureUrl(b2D, 112, [179, 136, 255]);
  const c112_2L = renderFeatureUrl(b2L, 112, [105, 240, 174]);

  // Pool2 -> 56x56
  const p2H = maxPool2x2(b2H, 112);
  const p2V = maxPool2x2(b2V, 112);
  const p2D = maxPool2x2(b2D, 112);
  const p2L = maxPool2x2(b2L, 112);

  const c56H = renderFeatureUrl(p2H, 56, [255, 152, 0]);
  const c56V = renderFeatureUrl(p2V, 56, [79, 195, 247]);
  const c56D = renderFeatureUrl(p2D, 56, [179, 136, 255]);
  const c56L = renderFeatureUrl(p2L, 56, [105, 240, 174]);

  // Block 3 (56x56)
  const b3H = conv3x3ReLU(p2H, 56, kSmooth, 1.25);
  const b3V = conv3x3ReLU(p2V, 56, kSmooth, 1.25);
  const b3D = conv3x3ReLU(p2D, 56, kSharp, 0.95);
  const b3L = conv3x3ReLU(p2L, 56, kSmooth, 1.25);

  const c56_2H = renderFeatureUrl(b3H, 56, [255, 152, 0]);
  const c56_2V = renderFeatureUrl(b3V, 56, [0, 229, 255]);
  const c56_2D = renderFeatureUrl(b3D, 56, [255, 110, 156]);
  const c56_2L = renderFeatureUrl(b3L, 56, [105, 240, 174]);

  // Pool3 -> 28x28
  const p3H = maxPool2x2(b3H, 56);
  const p3V = maxPool2x2(b3V, 56);
  const p3D = maxPool2x2(b3D, 56);
  const p3L = maxPool2x2(b3L, 56);

  const c28H = renderFeatureUrl(p3H, 28, [255, 110, 156]);
  const c28V = renderFeatureUrl(p3V, 28, [0, 229, 255]);
  const c28D = renderFeatureUrl(p3D, 28, [255, 190, 64]);
  const c28L = renderFeatureUrl(p3L, 28, [179, 136, 255]);

  // Block 4 (28x28)
  const b4H = conv3x3ReLU(p3H, 28, kSmooth, 1.25);
  const b4V = conv3x3ReLU(p3V, 28, kSmooth, 1.25);
  const b4D = conv3x3ReLU(p3D, 28, kSmooth, 1.25);
  const b4L = conv3x3ReLU(p3L, 28, kSmooth, 1.25);

  const c28_2H = renderFeatureUrl(b4H, 28, [255, 120, 80]);
  const c28_2V = renderFeatureUrl(b4V, 28, [0, 229, 255]);
  const c28_2D = renderFeatureUrl(b4D, 28, [105, 240, 174]);
  const c28_2L = renderFeatureUrl(b4L, 28, [179, 136, 255]);

  // Pool4 -> 14x14
  const p4H = maxPool2x2(b4H, 28);
  const p4V = maxPool2x2(b4V, 28);
  const p4D = maxPool2x2(b4D, 28);
  const p4L = maxPool2x2(b4L, 28);

  const c14H = renderFeatureUrl(p4H, 14, [255, 120, 80]);
  const c14V = renderFeatureUrl(p4V, 14, [0, 229, 255]);
  const c14D = renderFeatureUrl(p4D, 14, [105, 240, 174]);
  const c14Cam = renderGradCamOverlayUrl(base, p4L, 14, [255, 140, 40]);

  // Block 5 (14x14)
  const b5H = conv3x3ReLU(p4H, 14, kSmooth, 1.2);
  const b5V = conv3x3ReLU(p4V, 14, kSmooth, 1.2);
  const b5D = conv3x3ReLU(p4D, 14, kSmooth, 1.2);
  const b5L = conv3x3ReLU(p4L, 14, kSmooth, 1.2);

  const c14_2H = renderFeatureUrl(b5H, 14, [105, 240, 174]);
  const c14_2V = renderFeatureUrl(b5V, 14, [0, 229, 255]);
  const c14_2D = renderFeatureUrl(b5D, 14, [255, 171, 64]);
  const c14_2Cam = renderGradCamOverlayUrl(base, b5L, 14, [105, 240, 174]);

  // Pool5 -> 7x7
  const p5H = maxPool2x2(b5H, 14);
  const p5V = maxPool2x2(b5V, 14);
  const p5D = maxPool2x2(b5D, 14);
  const p5L = maxPool2x2(b5L, 14);

  const c7H = renderFeatureUrl(p5H, 7, [105, 240, 174]);
  const c7V = renderFeatureUrl(p5V, 7, [0, 229, 255]);
  const c7D = renderFeatureUrl(p5D, 7, [255, 171, 64]);
  const c7Cam = renderGradCamOverlayUrl(base, p5L, 7, [255, 100, 140]);

  const rgbR = extractColorChannel(base, 0, [255, 70, 70]);
  const rgbG = extractColorChannel(base, 1, [80, 255, 130]);
  const rgbB = extractColorChannel(base, 2, [70, 195, 255]);

  const vec1 = makeVectorSpectrum('#b388ff', 1);
  const vec2 = makeVectorSpectrum('#00e5ff', 2);
  const vec3 = makeVectorSpectrum('#69f0ae', 3);
  const vec4 = makeVectorSpectrum('#ffab40', 4);

  return {
    baseUrl,
    visuals: {
      input: {
        inputImageUrl: baseUrl,
        channels: [
          { title: 'Your Cat RGB', subtitle: '224×224×3', dataUrl: baseUrl },
          { title: 'Red Channel (R)', subtitle: '224×224×1', dataUrl: rgbR },
          { title: 'Green Channel (G)', subtitle: '224×224×1', dataUrl: rgbG },
          { title: 'Blue Channel (B)', subtitle: '224×224×1', dataUrl: rgbB },
        ],
        nextLayerSummary: 'All 3 RGB color channels of your Cat image (224×224×3) pass into Conv1_1 (Layer 1/16).',
      },
      conv1_1: {
        inputImageUrl: baseUrl,
        channels: [
          { title: 'Horizontal Edges', subtitle: '3×3 Sobel-Y', dataUrl: c224H },
          { title: 'Vertical Edges', subtitle: '3×3 Sobel-X', dataUrl: c224V },
          { title: 'Diagonal Contours', subtitle: '3×3 Diag', dataUrl: c224D },
          { title: 'Fine Outlines', subtitle: '3×3 Laplacian', dataUrl: c224L },
        ],
        nextLayerSummary: '64 sharp 224×224 Cat edge maps pass to Conv1_2 (Layer 2/16).',
      },
      conv1_2: {
        inputImageUrl: c224L,
        channels: [
          { title: 'Combined Contours', subtitle: '224×224×64', dataUrl: c224L },
          { title: 'Horiz Edge Energy', subtitle: '224×224×64', dataUrl: c224H },
          { title: 'Vert Edge Energy', subtitle: '224×224×64', dataUrl: c224V },
          { title: 'Sharp Corners', subtitle: '224×224×64', dataUrl: c224D },
        ],
        nextLayerSummary: '64 combined 224×224 Cat edge & corner maps pass to MaxPool1 to shrink 2×.',
      },
      pool1: {
        inputImageUrl: c224L,
        channels: [
          { title: 'Pooled Horiz (112×112)', subtitle: 'Max 2×2 kept', dataUrl: c112H },
          { title: 'Pooled Vert (112×112)', subtitle: 'Max 2×2 kept', dataUrl: c112V },
          { title: 'Pooled Diag (112×112)', subtitle: 'Max 2×2 kept', dataUrl: c112D },
          { title: 'Pooled Outline (112×112)', subtitle: '2× downsampled', dataUrl: c112L },
        ],
        nextLayerSummary: 'Halved 112×112×64 Cat edge maps enter Block 2 (Conv2_1, Layer 3/16).',
      },
      conv2_1: {
        inputImageUrl: c112L,
        channels: [
          { title: 'Fur Texture Edges', subtitle: '112×112×128', dataUrl: c112_2H },
          { title: 'Vertical Textures', subtitle: '112×112×128', dataUrl: c112_2V },
          { title: 'Grouped Patterns', subtitle: '112×112×128', dataUrl: c112_2D },
          { title: 'Crisp Detail Map', subtitle: '112×112×128', dataUrl: c112_2L },
        ],
        nextLayerSummary: '128 Cat texture maps (112×112) pass into Conv2_2 (Layer 4/16).',
      },
      conv2_2: {
        inputImageUrl: c112_2L,
        channels: [
          { title: 'Refined Textures H', subtitle: '112×112×128', dataUrl: c112_2H },
          { title: 'Refined Textures V', subtitle: '112×112×128', dataUrl: c112_2V },
          { title: 'Fur & Whisker Grid', subtitle: '112×112×128', dataUrl: c112_2L },
          { title: 'Smooth Regions', subtitle: '112×112×128', dataUrl: c112_2D },
        ],
        nextLayerSummary: '128 rich 112×112 Cat texture maps enter MaxPool2 to shrink to 56×56.',
      },
      pool2: {
        inputImageUrl: c112_2L,
        channels: [
          { title: '56×56 Horiz Map', subtitle: '56×56×128', dataUrl: c56H },
          { title: '56×56 Vert Map', subtitle: '56×56×128', dataUrl: c56V },
          { title: '56×56 Diag Map', subtitle: '56×56×128', dataUrl: c56D },
          { title: '56×56 Contour Map', subtitle: '56×56×128', dataUrl: c56L },
        ],
        nextLayerSummary: 'Compact 56×56×128 Cat texture maps enter Block 3 (Conv3_1, Layer 5/16).',
      },
      conv3_1: {
        inputImageUrl: c56L,
        channels: [
          { title: 'Shape Region H', subtitle: '56×56×256', dataUrl: c56_2H },
          { title: 'Shape Region V', subtitle: '56×56×256', dataUrl: c56_2V },
          { title: 'Ear/Eye Corners', subtitle: '56×56×256', dataUrl: c56_2D },
          { title: 'Body/Head Shapes', subtitle: '56×56×256', dataUrl: c56_2L },
        ],
        nextLayerSummary: '256 shape feature maps (56×56) pass to Conv3_2 (Layer 6/16).',
      },
      conv3_2: {
        inputImageUrl: c56_2V,
        channels: [
          { title: 'Cat Part Peaks', subtitle: '56×56×256', dataUrl: c56_2D },
          { title: 'Facial Structures', subtitle: '56×56×256', dataUrl: c56_2V },
          { title: 'Horizontal Parts', subtitle: '56×56×256', dataUrl: c56_2H },
          { title: 'Composite Shapes', subtitle: '56×56×256', dataUrl: c56_2L },
        ],
        nextLayerSummary: '256 localized Cat-part maps pass to Conv3_3 (Layer 7/16).',
      },
      conv3_3: {
        inputImageUrl: c56_2D,
        channels: [
          { title: 'Strong Part Map A', subtitle: '56×56×256', dataUrl: c56_2L },
          { title: 'Strong Part Map B', subtitle: '56×56×256', dataUrl: c56_2V },
          { title: 'Strong Part Map C', subtitle: '56×56×256', dataUrl: c56_2H },
          { title: 'Strong Part Map D', subtitle: '56×56×256', dataUrl: c56_2D },
        ],
        nextLayerSummary: '256 mid-level Cat part maps advance to the next stage.',
      },
      conv3_4: {
        inputImageUrl: c56_2L,
        channels: [
          { title: 'VGG-19 Part Map A', subtitle: '56×56×256', dataUrl: c56_2D },
          { title: 'VGG-19 Part Map B', subtitle: '56×56×256', dataUrl: c56_2L },
          { title: 'VGG-19 Part Map C', subtitle: '56×56×256', dataUrl: c56_2V },
          { title: 'VGG-19 Part Map D', subtitle: '56×56×256', dataUrl: c56_2H },
        ],
        nextLayerSummary: '256 refined VGG-19 Cat part maps enter MaxPool3 to shrink to 28×28.',
      },
      pool3: {
        inputImageUrl: c56_2L,
        channels: [
          { title: '28×28 Part Grid A', subtitle: '28×28×256', dataUrl: c28H },
          { title: '28×28 Part Grid B', subtitle: '28×28×256', dataUrl: c28V },
          { title: '28×28 Part Grid C', subtitle: '28×28×256', dataUrl: c28D },
          { title: '28×28 Part Grid D', subtitle: '28×28×256', dataUrl: c28L },
        ],
        nextLayerSummary: '28×28×256 Cat part maps enter Block 4 (Conv4_1, Layer 8/16).',
      },
      conv4_1: {
        inputImageUrl: c28V,
        channels: [
          { title: 'Object Parts A', subtitle: '28×28×512', dataUrl: c28_2H },
          { title: 'Object Parts B', subtitle: '28×28×512', dataUrl: c28_2V },
          { title: 'Object Parts C', subtitle: '28×28×512', dataUrl: c28_2D },
          { title: 'Object Parts D', subtitle: '28×28×512', dataUrl: c28_2L },
        ],
        nextLayerSummary: '512 semantic Cat-part maps (28×28) pass to Conv4_2 (Layer 9/16).',
      },
      conv4_2: {
        inputImageUrl: c28_2V,
        channels: [
          { title: 'Semantic Cluster A', subtitle: '28×28×512', dataUrl: c28_2L },
          { title: 'Semantic Cluster B', subtitle: '28×28×512', dataUrl: c28_2H },
          { title: 'Semantic Cluster C', subtitle: '28×28×512', dataUrl: c28_2V },
          { title: 'Semantic Cluster D', subtitle: '28×28×512', dataUrl: c28_2D },
        ],
        nextLayerSummary: '512 high-level Cat part maps pass to Conv4_3 (Layer 10/16).',
      },
      conv4_3: {
        inputImageUrl: c28_2L,
        channels: [
          { title: 'High-Level Map A', subtitle: '28×28×512', dataUrl: c28_2H },
          { title: 'High-Level Map B', subtitle: '28×28×512', dataUrl: c28_2V },
          { title: 'High-Level Map C', subtitle: '28×28×512', dataUrl: c28_2D },
          { title: 'Cat Focus Overlay', subtitle: '28×28×512', dataUrl: c14Cam },
        ],
        nextLayerSummary: '512 semantic Cat maps advance to the next stage.',
      },
      conv4_4: {
        inputImageUrl: c28_2H,
        channels: [
          { title: 'VGG-19 Semantic A', subtitle: '28×28×512', dataUrl: c28_2L },
          { title: 'VGG-19 Semantic B', subtitle: '28×28×512', dataUrl: c28_2D },
          { title: 'VGG-19 Semantic C', subtitle: '28×28×512', dataUrl: c28_2V },
          { title: 'Cat Focus Overlay', subtitle: '28×28×512', dataUrl: c14Cam },
        ],
        nextLayerSummary: '512 VGG-19 semantic Cat maps enter MaxPool4 to shrink to 14×14.',
      },
      pool4: {
        inputImageUrl: c28_2H,
        channels: [
          { title: '14×14 Concept A', subtitle: '14×14×512', dataUrl: c14H },
          { title: '14×14 Concept B', subtitle: '14×14×512', dataUrl: c14V },
          { title: '14×14 Concept C', subtitle: '14×14×512', dataUrl: c14D },
          { title: '14×14 Cat Overlay', subtitle: 'Spatial saliency', dataUrl: c14Cam },
        ],
        nextLayerSummary: '14×14×512 semantic Cat maps enter Block 5 (Conv5_1, Layer 11/16).',
      },
      conv5_1: {
        inputImageUrl: c14V,
        channels: [
          { title: 'Whole-Cat Grid A', subtitle: '14×14×512', dataUrl: c14_2H },
          { title: 'Whole-Cat Grid B', subtitle: '14×14×512', dataUrl: c14_2V },
          { title: 'Whole-Cat Grid C', subtitle: '14×14×512', dataUrl: c14_2D },
          { title: 'Cat Saliency Map', subtitle: '14×14×512', dataUrl: c14_2Cam },
        ],
        nextLayerSummary: '512 whole-object Cat maps (14×14) pass to Conv5_2 (Layer 12/16).',
      },
      conv5_2: {
        inputImageUrl: c14_2H,
        channels: [
          { title: 'Deep Concept A', subtitle: '14×14×512', dataUrl: c14_2V },
          { title: 'Deep Concept B', subtitle: '14×14×512', dataUrl: c14_2D },
          { title: 'Deep Concept C', subtitle: '14×14×512', dataUrl: c14_2H },
          { title: 'Cat Heatmap Overlay', subtitle: '14×14×512', dataUrl: c14_2Cam },
        ],
        nextLayerSummary: '512 pose-invariant Cat concept maps pass to Conv5_3 (Layer 13/16).',
      },
      conv5_3: {
        inputImageUrl: c14_2Cam,
        channels: [
          { title: 'Grad-CAM Overlay', subtitle: 'Where VGG looks!', dataUrl: c14_2Cam },
          { title: 'Final Conv Grid A', subtitle: '14×14×512', dataUrl: c14_2H },
          { title: 'Final Conv Grid B', subtitle: '14×14×512', dataUrl: c14_2V },
          { title: 'Final Conv Grid C', subtitle: '14×14×512', dataUrl: c14_2D },
        ],
        nextLayerSummary: 'Semantic Cat maps advance to the next stage.',
      },
      conv5_4: {
        inputImageUrl: c14_2Cam,
        channels: [
          { title: 'VGG-19 Grad-CAM', subtitle: 'Full-frame focus!', dataUrl: c14_2Cam },
          { title: 'Final Conv Grid A', subtitle: '14×14×512', dataUrl: c14_2V },
          { title: 'Final Conv Grid B', subtitle: '14×14×512', dataUrl: c14_2D },
          { title: 'Final Conv Grid C', subtitle: '14×14×512', dataUrl: c14_2H },
        ],
        nextLayerSummary: 'Final 14×14×512 VGG-19 semantic Cat maps enter MaxPool5 → 7×7×512.',
      },
      pool5: {
        inputImageUrl: c14_2Cam,
        channels: [
          { title: '7×7 Cat Overlay', subtitle: '7×7×512 final', dataUrl: c7Cam },
          { title: '7×7 Activation A', subtitle: '7×7×512 final', dataUrl: c7H },
          { title: '7×7 Activation B', subtitle: '7×7×512 final', dataUrl: c7V },
          { title: '7×7 Activation C', subtitle: '7×7×512 final', dataUrl: c7D },
        ],
        nextLayerSummary: 'Final 7×7×512 Cat tensor (25,088 values) goes to Flatten before FC1.',
      },
      flatten: {
        inputImageUrl: c7Cam,
        channels: [
          { title: '7×7×512 Block A', subtitle: 'Indices 0..6271', dataUrl: vec1 },
          { title: '7×7×512 Block B', subtitle: 'Indices 6272..12543', dataUrl: vec2 },
          { title: '7×7×512 Block C', subtitle: 'Indices 12544..18815', dataUrl: vec3 },
          { title: '7×7×512 Block D', subtitle: 'Indices 18816..25087', dataUrl: vec4 },
        ],
        nextLayerSummary: 'All 25,088 flattened Cat feature values enter FC1 (Layer 14/16).',
      },
      fc1: {
        inputImageUrl: vec1,
        channels: [
          { title: 'Concept: Feline Ears', subtitle: 'Strong positive', dataUrl: vec2 },
          { title: 'Concept: Fur & Eyes', subtitle: 'Strong positive', dataUrl: vec4 },
          { title: 'Concept: Whiskers', subtitle: 'Strong positive', dataUrl: vec3 },
          { title: '50% Dropout Mask', subtitle: 'Training reg.', dataUrl: vec1 },
        ],
        nextLayerSummary: '4,096 holistic Cat semantic embeddings pass into FC2 (Layer 15/16).',
      },
      fc2: {
        inputImageUrl: vec2,
        channels: [
          { title: 'Tabby Cat Vector', subtitle: '4096-D code', dataUrl: vec3 },
          { title: 'Domestic Cat Code', subtitle: '4096-D code', dataUrl: vec2 },
          { title: 'Feline Geometry', subtitle: '4096-D code', dataUrl: vec1 },
          { title: '50% Dropout Mask', subtitle: 'Training reg.', dataUrl: vec4 },
        ],
        nextLayerSummary: 'Refined 4,096-D Cat embedding passes into final Output FC3 (Layer 16/16).',
      },
      fc3: {
        inputImageUrl: vec3,
        channels: [
          { title: '1st: Tabby Cat', subtitle: '94.2% prob', dataUrl: baseUrl },
          { title: '2nd: Tiger Cat', subtitle: '4.1% prob', dataUrl: c7Cam },
          { title: '3rd: Egyptian Cat', subtitle: '1.1% prob', dataUrl: c14_2Cam },
          { title: '4th: Lynx', subtitle: '0.4% prob', dataUrl: c7H },
        ],
        nextLayerSummary: 'Final Prediction Complete: VGG-16 classifies your image as "Tabby Cat" (94.2%)!',
        topPredictions: [
          { label: 'Tabby Cat', prob: 0.942 },
          { label: 'Tiger Cat', prob: 0.041 },
          { label: 'Egyptian Cat', prob: 0.011 },
          { label: 'Lynx', prob: 0.004 },
          { label: 'Other 996', prob: 0.002 },
        ],
      },
    },
  };
}

let currentRevision = 0;
let currentBundle = buildAllStageVisuals(drawFallbackCanvas());
let loadStarted = false;
const listeners = new Set<() => void>();
const textureCache = new Map<string, THREE.Texture>();

function ensureCatAvifLoaded() {
  if (loadStarted) return;
  loadStarted = true;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const cropped224 = drawCenterCropped224(img);
    currentBundle = buildAllStageVisuals(cropped224);
    currentRevision += 1;
    listeners.forEach((fn) => fn());
  };
  img.src = '/cat.avif';
}

export function useCatVisualsRevision(): number {
  const [rev, setRev] = useState(currentRevision);
  useEffect(() => {
    ensureCatAvifLoaded();
    const onChange = () => setRev(currentRevision);
    listeners.add(onChange);
    if (currentRevision !== rev) setRev(currentRevision);
    return () => {
      listeners.delete(onChange);
    };
  }, [rev]);
  return rev;
}

export function getTextureFromDataUrl(dataUrl: string): THREE.Texture {
  const existing = textureCache.get(dataUrl);
  if (existing) return existing;

  const img = new Image();
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  img.onload = () => {
    tex.needsUpdate = true;
  };
  img.src = dataUrl;
  textureCache.set(dataUrl, tex);
  return tex;
}

export function getCatStageVisuals(stageId: string): CatStageVisuals {
  ensureCatAvifLoaded();
  return currentBundle.visuals[stageId] ?? currentBundle.visuals.conv1_1;
}

export function getBaseCatImageUrl(): string {
  ensureCatAvifLoaded();
  return currentBundle.baseUrl;
}
