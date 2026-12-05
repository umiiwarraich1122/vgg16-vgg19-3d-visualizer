export type VGGLayerCategory = 'input' | 'conv' | 'pool' | 'flatten' | 'fc' | 'output';

export type VGGBlockId =
  | 'input'
  | 'block1'
  | 'block2'
  | 'block3'
  | 'block4'
  | 'block5'
  | 'classifier';

export interface LayerIngredient {
  name: string;
  value: string;
  color: string;
  detail: string;
}

export interface VGGStage {
  id: string;
  stageIndex: number; // 0..22
  weightLayerNumber: number | null; // 1..16 for trainable weight layers, null for input/pool/flatten
  name: string;
  shortName: string;
  block: VGGBlockId;
  blockLabel: string;
  category: VGGLayerCategory;
  operationSummary: string;

  // Tensor shapes
  inputShape: string;
  outputShape: string;
  width?: number;
  height?: number;
  channels?: number;
  neurons?: number;

  // Hyperparameters
  kernelSize?: number;
  stride?: number;
  padding?: number;
  filters?: number;
  inChannels?: number;
  poolSize?: number;
  activation?: 'ReLU' | 'Softmax' | 'None';
  dropout?: number;
  receptiveField: string;

  // Math & Compute
  weightsCount: number;
  biasesCount: number;
  totalParams: number;
  paramFormula: string;
  macs: number;
  flops: number;
  formulaMath: string;

  // Educational Breakdown ("complete things in this layer")
  ingredients: LayerIngredient[];
  whatItLearns: string;
  whyUsed: string;
}

export interface VGGBlockMeta {
  id: VGGBlockId;
  title: string;
  subtitle: string;
  color: string;
}

export const VGG_BLOCKS: VGGBlockMeta[] = [
  { id: 'input', title: 'Input', subtitle: '224×224×3 RGB', color: '#4fc3f7' },
  { id: 'block1', title: 'Block 1', subtitle: '2× Conv (64) + Pool', color: '#ff9800' },
  { id: 'block2', title: 'Block 2', subtitle: '2× Conv (128) + Pool', color: '#ffab40' },
  { id: 'block3', title: 'Block 3', subtitle: '3× Conv (256) + Pool', color: '#ff7043' },
  { id: 'block4', title: 'Block 4', subtitle: '3× Conv (512) + Pool', color: '#ff5252' },
  { id: 'block5', title: 'Block 5', subtitle: '3× Conv (512) + Pool', color: '#ec407a' },
  { id: 'classifier', title: 'Classifier', subtitle: 'Flatten + 3× FC', color: '#b388ff' },
];

export const CATEGORY_COLORS: Record<VGGLayerCategory, string> = {
  input: '#4fc3f7',
  conv: '#ff9800',
  pool: '#ffd740',
  flatten: '#64ffda',
  fc: '#b388ff',
  output: '#69f0ae',
};

export const VGG16_TOTAL_PARAMS = 138_357_544;
export const VGG16_CONV_PARAMS = 14_714_688;
export const VGG16_FC_PARAMS = 123_642_856;

function makeConvStage(params: {
  id: string;
  stageIndex: number;
  weightLayerNumber: number;
  name: string;
  shortName: string;
  block: VGGBlockId;
  blockLabel: string;
  h: number;
  w: number;
  inC: number;
  outC: number;
  receptiveField: string;
  whatItLearns: string;
  whyUsed: string;
}): VGGStage {
  const weightsCount = 3 * 3 * params.inC * params.outC;
  const biasesCount = params.outC;
  const totalParams = weightsCount + biasesCount;
  const macs = params.h * params.w * 3 * 3 * params.inC * params.outC;

  return {
    id: params.id,
    stageIndex: params.stageIndex,
    weightLayerNumber: params.weightLayerNumber,
    name: params.name,
    shortName: params.shortName,
    block: params.block,
    blockLabel: params.blockLabel,
    category: 'conv',
    operationSummary: `Conv2D 3×3 (${params.outC} filters, s=1, p=1) + Bias + ReLU`,
    inputShape: `${params.h} × ${params.w} × ${params.inC}`,
    outputShape: `${params.h} × ${params.w} × ${params.outC}`,
    width: params.w,
    height: params.h,
    channels: params.outC,
    kernelSize: 3,
    stride: 1,
    padding: 1,
    filters: params.outC,
    inChannels: params.inC,
    activation: 'ReLU',
    receptiveField: params.receptiveField,
    weightsCount,
    biasesCount,
    totalParams,
    paramFormula: `(3 × 3 × ${params.inC} + 1) × ${params.outC} = ${totalParams.toLocaleString()}`,
    macs,
    flops: macs * 2,
    formulaMath: 'Y = ReLU(Conv2D(X, W_{3×3}, s=1, p=1) + b)',
    ingredients: [
      {
        name: '3×3 Convolution Kernels',
        value: `${params.outC} filters × (3×3×${params.inC})`,
        color: '#ff9800',
        detail: `Each of the ${params.outC} filters has size 3×3 across all ${params.inC} input channels, scanning every spatial pixel.`,
      },
      {
        name: 'Zero Padding (Same)',
        value: 'padding = 1 px border',
        color: '#4fc3f7',
        detail: `Adds a 1-pixel zero border around the ${params.h}×${params.w} input so spatial height & width stay ${params.h}×${params.w}.`,
      },
      {
        name: 'Stride',
        value: 'stride = 1 px',
        color: '#64ffda',
        detail: 'Filter shifts 1 pixel at a time horizontally and vertically — capturing fine spatial detail without skipping pixels.',
      },
      {
        name: 'Learnable Bias Vector',
        value: `+${params.outC} biases`,
        color: '#ffd740',
        detail: `1 scalar bias added to each of the ${params.outC} output feature maps before activation.`,
      },
      {
        name: 'ReLU Activation',
        value: 'f(x) = max(0, x)',
        color: '#69f0ae',
        detail: 'Zeroes out negative feature values, introduces non-linearity, and prevents vanishing gradients during backprop.',
      },
      {
        name: 'Effective Receptive Field',
        value: params.receptiveField,
        color: '#b388ff',
        detail: `Each neuron in this output map sees a ${params.receptiveField} pixel patch of the original 224×224 input image.`,
      },
    ],
    whatItLearns: params.whatItLearns,
    whyUsed: params.whyUsed,
  };
}

function makePoolStage(params: {
  id: string;
  stageIndex: number;
  name: string;
  shortName: string;
  block: VGGBlockId;
  blockLabel: string;
  inH: number;
  inW: number;
  c: number;
  receptiveField: string;
}): VGGStage {
  const outH = params.inH / 2;
  const outW = params.inW / 2;
  return {
    id: params.id,
    stageIndex: params.stageIndex,
    weightLayerNumber: null,
    name: params.name,
    shortName: params.shortName,
    block: params.block,
    blockLabel: params.blockLabel,
    category: 'pool',
    operationSummary: `MaxPool2D 2×2 (stride 2, padding 0) · 0 Weights`,
    inputShape: `${params.inH} × ${params.inW} × ${params.c}`,
    outputShape: `${outH} × ${outW} × ${params.c}`,
    width: outW,
    height: outH,
    channels: params.c,
    poolSize: 2,
    stride: 2,
    padding: 0,
    activation: 'None',
    receptiveField: params.receptiveField,
    weightsCount: 0,
    biasesCount: 0,
    totalParams: 0,
    paramFormula: '0 learnable parameters (pure spatial downsampling)',
    macs: outH * outW * params.c * 3,
    flops: outH * outW * params.c * 3,
    formulaMath: 'Y[i, j, c] = max(X[2i : 2i+2, 2j : 2j+2, c])',
    ingredients: [
      {
        name: '2×2 Pooling Window',
        value: '2 × 2 spatial patch',
        color: '#ffd740',
        detail: 'Looks at non-overlapping 2×2 pixel regions inside each channel independently and outputs only the maximum value.',
      },
      {
        name: 'Stride = 2 Downsampling',
        value: `${params.inH}×${params.inW} → ${outH}×${outW}`,
        color: '#4fc3f7',
        detail: 'Cuts width and height in half (75% fewer spatial activations), making the next block 4× cheaper to compute.',
      },
      {
        name: 'Channel Preservation',
        value: `${params.c} channels kept`,
        color: '#64ffda',
        detail: 'Pooling never mixes channels together — every feature map keeps its semantic identity.',
      },
      {
        name: 'Zero Trainable Weights',
        value: '0 parameters',
        color: '#69f0ae',
        detail: 'MaxPool is NOT counted in the "16" of VGG-16 because it has no learnable weights or biases.',
      },
    ],
    whatItLearns:
      'Summarizes local feature responses by keeping only the strongest activation per 2×2 neighborhood, granting local translation invariance.',
    whyUsed:
      'Reduces spatial resolution by 2× after each block so subsequent 3×3 convolutions cover a much larger area of the image with fewer FLOPs.',
  };
}

export const VGG16_STAGES: VGGStage[] = [
  // 0: Input
  {
    id: 'input',
    stageIndex: 0,
    weightLayerNumber: null,
    name: 'Input Image Tensor',
    shortName: 'Input',
    block: 'input',
    blockLabel: 'Input Layer',
    category: 'input',
    operationSummary: 'RGB Image Tensor (224 × 224 × 3) · Mean-Subtracted',
    inputShape: '224 × 224 × 3',
    outputShape: '224 × 224 × 3',
    width: 224,
    height: 224,
    channels: 3,
    activation: 'None',
    receptiveField: '1 × 1 px',
    weightsCount: 0,
    biasesCount: 0,
    totalParams: 0,
    paramFormula: '0 parameters (raw input tensor)',
    macs: 0,
    flops: 0,
    formulaMath: 'X_norm = X_RGB − μ_ImageNet([123.68, 116.78, 103.94])',
    ingredients: [
      {
        name: 'Spatial Resolution',
        value: '224 × 224 pixels',
        color: '#4fc3f7',
        detail: 'Standard fixed ImageNet crop resolution (50,176 pixels per color channel).',
      },
      {
        name: '3 Color Channels',
        value: 'R, G, B (3 channels)',
        color: '#ff6e9c',
        detail: 'Red, Green, and Blue intensity planes stacked along depth = 150,528 total input numbers.',
      },
      {
        name: 'Channel Mean Subtraction',
        value: 'Zero-centered RGB',
        color: '#69f0ae',
        detail: 'VGG-16 subtracts the ImageNet training-set mean RGB values from every pixel before feeding Block 1.',
      },
    ],
    whatItLearns: 'Raw pixel intensities across Red, Green, and Blue color channels.',
    whyUsed: 'Provides standardized 224×224×3 input dimensions that divide cleanly by 2 five times down to 7×7.',
  },

  // BLOCK 1 (64)
  makeConvStage({
    id: 'conv1_1',
    stageIndex: 1,
    weightLayerNumber: 1,
    name: 'Conv1_1 (Layer 1/16)',
    shortName: 'Conv1_1',
    block: 'block1',
    blockLabel: 'Block 1 · 64ch',
    h: 224,
    w: 224,
    inC: 3,
    outC: 64,
    receptiveField: '3 × 3 px',
    whatItLearns:
      'Low-level Gabor-like oriented edges (horizontal, vertical, diagonal), color blobs, and light-dark contrast boundaries.',
    whyUsed:
      'Expands 3 RGB channels into 64 rich primitive edge detectors right at full 224×224 resolution.',
  }),
  makeConvStage({
    id: 'conv1_2',
    stageIndex: 2,
    weightLayerNumber: 2,
    name: 'Conv1_2 (Layer 2/16)',
    shortName: 'Conv1_2',
    block: 'block1',
    blockLabel: 'Block 1 · 64ch',
    h: 224,
    w: 224,
    inC: 64,
    outC: 64,
    receptiveField: '5 × 5 px',
    whatItLearns:
      'Combines primitive edges from Conv1_1 into corners, simple intersections, and fine micro-textures.',
    whyUsed:
      'Two stacked 3×3 convs match a 5×5 receptive field with 2 ReLU non-linearities and fewer parameters than one 5×5 conv.',
  }),
  makePoolStage({
    id: 'pool1',
    stageIndex: 3,
    name: 'MaxPool1',
    shortName: 'Pool1',
    block: 'block1',
    blockLabel: 'Block 1 · Pool',
    inH: 224,
    inW: 224,
    c: 64,
    receptiveField: '6 × 6 px',
  }),

  // BLOCK 2 (128)
  makeConvStage({
    id: 'conv2_1',
    stageIndex: 4,
    weightLayerNumber: 3,
    name: 'Conv2_1 (Layer 3/16)',
    shortName: 'Conv2_1',
    block: 'block2',
    blockLabel: 'Block 2 · 128ch',
    h: 112,
    w: 112,
    inC: 64,
    outC: 128,
    receptiveField: '10 × 10 px',
    whatItLearns:
      'Doubles channel capacity to 128 maps to capture richer textures, curves, hatching, and repeating edge motifs.',
    whyUsed:
      'Following VGG’s golden rule: whenever spatial size halves (224→112), double the number of channels (64→128).',
  }),
  makeConvStage({
    id: 'conv2_2',
    stageIndex: 5,
    weightLayerNumber: 4,
    name: 'Conv2_2 (Layer 4/16)',
    shortName: 'Conv2_2',
    block: 'block2',
    blockLabel: 'Block 2 · 128ch',
    h: 112,
    w: 112,
    inC: 128,
    outC: 128,
    receptiveField: '14 × 14 px',
    whatItLearns:
      'Structured surface textures (fur, bricks, ripples, foliage patterns) across 14×14 pixel regions.',
    whyUsed:
      'Deepens non-linear feature extraction at 112×112 resolution before downsampling again.',
  }),
  makePoolStage({
    id: 'pool2',
    stageIndex: 6,
    name: 'MaxPool2',
    shortName: 'Pool2',
    block: 'block2',
    blockLabel: 'Block 2 · Pool',
    inH: 112,
    inW: 112,
    c: 128,
    receptiveField: '16 × 16 px',
  }),

  // BLOCK 3 (256)
  makeConvStage({
    id: 'conv3_1',
    stageIndex: 7,
    weightLayerNumber: 5,
    name: 'Conv3_1 (Layer 5/16)',
    shortName: 'Conv3_1',
    block: 'block3',
    blockLabel: 'Block 3 · 256ch',
    h: 56,
    w: 56,
    inC: 128,
    outC: 256,
    receptiveField: '24 × 24 px',
    whatItLearns:
      'Mid-level geometric shapes, arcs, grids, and early recognizable object components across 24×24 patches.',
    whyUsed:
      'Doubles depth to 256 feature maps at 56×56 resolution, balancing spatial accuracy and semantic expressiveness.',
  }),
  makeConvStage({
    id: 'conv3_2',
    stageIndex: 8,
    weightLayerNumber: 6,
    name: 'Conv3_2 (Layer 6/16)',
    shortName: 'Conv3_2',
    block: 'block3',
    blockLabel: 'Block 3 · 256ch',
    h: 56,
    w: 56,
    inC: 256,
    outC: 256,
    receptiveField: '32 × 32 px',
    whatItLearns:
      'Composite parts like wheels, windows, eyes, petals, and distinct textural boundaries.',
    whyUsed:
      'Block 3 upgrades from 2 convs to 3 stacked 3×3 convs (matching a 7×7 receptive field with 3 ReLUs and 45% fewer params).',
  }),
  makeConvStage({
    id: 'conv3_3',
    stageIndex: 9,
    weightLayerNumber: 7,
    name: 'Conv3_3 (Layer 7/16)',
    shortName: 'Conv3_3',
    block: 'block3',
    blockLabel: 'Block 3 · 256ch',
    h: 56,
    w: 56,
    inC: 256,
    outC: 256,
    receptiveField: '40 × 40 px',
    whatItLearns:
      'Refined mid-level object sub-parts invariant to lighting and minor texture noise.',
    whyUsed:
      'Third 3×3 conv in Block 3 builds strong multi-part representations prior to 56→28 pooling.',
  }),
  makePoolStage({
    id: 'pool3',
    stageIndex: 10,
    name: 'MaxPool3',
    shortName: 'Pool3',
    block: 'block3',
    blockLabel: 'Block 3 · Pool',
    inH: 56,
    inW: 56,
    c: 256,
    receptiveField: '44 × 44 px',
  }),

  // BLOCK 4 (512)
  makeConvStage({
    id: 'conv4_1',
    stageIndex: 11,
    weightLayerNumber: 8,
    name: 'Conv4_1 (Layer 8/16)',
    shortName: 'Conv4_1',
    block: 'block4',
    blockLabel: 'Block 4 · 512ch',
    h: 28,
    w: 28,
    inC: 256,
    outC: 512,
    receptiveField: '60 × 60 px',
    whatItLearns:
      'High-level semantic object parts (dog faces, car doors, bird wings, keyboard keys) across 60×60 regions.',
    whyUsed:
      'Expands to the maximum VGG channel width (512) while spatial grid drops to 28×28.',
  }),
  makeConvStage({
    id: 'conv4_2',
    stageIndex: 12,
    weightLayerNumber: 9,
    name: 'Conv4_2 (Layer 9/16)',
    shortName: 'Conv4_2',
    block: 'block4',
    blockLabel: 'Block 4 · 512ch',
    h: 28,
    w: 28,
    inC: 512,
    outC: 512,
    receptiveField: '76 × 76 px',
    whatItLearns:
      'Coherent multi-part assemblies and class-discriminative object structures.',
    whyUsed:
      '512→512 deep convolution strengthens semantic discrimination across 76×76 image patches.',
  }),
  makeConvStage({
    id: 'conv4_3',
    stageIndex: 13,
    weightLayerNumber: 10,
    name: 'Conv4_3 (Layer 10/16)',
    shortName: 'Conv4_3',
    block: 'block4',
    blockLabel: 'Block 4 · 512ch',
    h: 28,
    w: 28,
    inC: 512,
    outC: 512,
    receptiveField: '92 × 92 px',
    whatItLearns:
      'Complex object components covering ~40% of the image width per neuron.',
    whyUsed:
      'Completes Block 4’s triple-3×3 stack before reducing spatial size to 14×14.',
  }),
  makePoolStage({
    id: 'pool4',
    stageIndex: 14,
    name: 'MaxPool4',
    shortName: 'Pool4',
    block: 'block4',
    blockLabel: 'Block 4 · Pool',
    inH: 28,
    inW: 28,
    c: 512,
    receptiveField: '100 × 100 px',
  }),

  // BLOCK 5 (512)
  makeConvStage({
    id: 'conv5_1',
    stageIndex: 15,
    weightLayerNumber: 11,
    name: 'Conv5_1 (Layer 11/16)',
    shortName: 'Conv5_1',
    block: 'block5',
    blockLabel: 'Block 5 · 512ch',
    h: 14,
    w: 14,
    inC: 512,
    outC: 512,
    receptiveField: '132 × 132 px',
    whatItLearns:
      'Whole-object concepts, poses, and global spatial arrangements across 132×132 regions.',
    whyUsed:
      'Maintains 512 channels (instead of 1024) at 14×14 to keep parameter count & memory tractable.',
  }),
  makeConvStage({
    id: 'conv5_2',
    stageIndex: 16,
    weightLayerNumber: 12,
    name: 'Conv5_2 (Layer 12/16)',
    shortName: 'Conv5_2',
    block: 'block5',
    blockLabel: 'Block 5 · 512ch',
    h: 14,
    w: 14,
    inC: 512,
    outC: 512,
    receptiveField: '164 × 164 px',
    whatItLearns:
      'High-level semantic signatures robust to pose, scale, and background clutter.',
    whyUsed:
      'Further refines abstract object concepts across the majority of the 224×224 frame.',
  }),
  makeConvStage({
    id: 'conv5_3',
    stageIndex: 17,
    weightLayerNumber: 13,
    name: 'Conv5_3 (Layer 13/16)',
    shortName: 'Conv5_3',
    block: 'block5',
    blockLabel: 'Block 5 · 512ch',
    h: 14,
    w: 14,
    inC: 512,
    outC: 512,
    receptiveField: '196 × 196 px',
    whatItLearns:
      'Final convolutional semantic map (widely used in Grad-CAM, Neural Style Transfer, and Faster R-CNN!).',
    whyUsed:
      'Last convolutional layer of VGG-16 (Conv Layer 13 of 13); encodes rich localized semantic features.',
  }),
  makePoolStage({
    id: 'pool5',
    stageIndex: 18,
    name: 'MaxPool5',
    shortName: 'Pool5',
    block: 'block5',
    blockLabel: 'Block 5 · Pool',
    inH: 14,
    inW: 14,
    c: 512,
    receptiveField: '212 × 212 px',
  }),

  // CLASSIFIER
  {
    id: 'flatten',
    stageIndex: 19,
    weightLayerNumber: null,
    name: 'Flatten Layer',
    shortName: 'Flatten',
    block: 'classifier',
    blockLabel: 'Classifier · Bridge',
    category: 'flatten',
    operationSummary: 'Reshape 7 × 7 × 512 Tensor → 25,088-D Vector · 0 Weights',
    inputShape: '7 × 7 × 512',
    outputShape: '25,088 (1D Vector)',
    neurons: 25088,
    activation: 'None',
    receptiveField: '212 × 212 px',
    weightsCount: 0,
    biasesCount: 0,
    totalParams: 0,
    paramFormula: '7 × 7 × 512 = 25,088 elements (0 learnable weights)',
    macs: 0,
    flops: 0,
    formulaMath: 'z = reshape(X_{7×7×512}, [25088])',
    ingredients: [
      {
        name: '3D-to-1D Tensor Reshape',
        value: '7 × 7 × 512 → 25,088',
        color: '#64ffda',
        detail: 'Unrolls the 512 spatial 7×7 feature grids into a single 25,088-element column vector.',
      },
      {
        name: 'No Computation / No Weights',
        value: '0 parameters',
        color: '#69f0ae',
        detail: 'Pure memory re-indexing step — bridges the Convolutional Backbone to the Fully Connected Classifier.',
      },
    ],
    whatItLearns:
      'No parameters are learned; it preserves all 25,088 final spatial-semantic activations in vector form.',
    whyUsed:
      'Dense (Fully Connected) layers require a 1D feature vector rather than a 3D tensor.',
  },
  {
    id: 'fc1',
    stageIndex: 20,
    weightLayerNumber: 14,
    name: 'FC1 / Dense 4096 (Layer 14/16)',
    shortName: 'FC1 (4096)',
    block: 'classifier',
    blockLabel: 'Classifier · FC1',
    category: 'fc',
    operationSummary: 'Linear (25,088 → 4,096) + Bias + ReLU + Dropout(0.5)',
    inputShape: '25,088',
    outputShape: '4,096',
    neurons: 4096,
    activation: 'ReLU',
    dropout: 0.5,
    receptiveField: 'Full Image (Global)',
    weightsCount: 25088 * 4096,
    biasesCount: 4096,
    totalParams: (25088 + 1) * 4096,
    paramFormula: '(25,088 + 1) × 4,096 = 102,764,544 (74.3% of entire model!)',
    macs: 25088 * 4096,
    flops: 2 * 25088 * 4096,
    formulaMath: 'h_1 = Dropout_{0.5}(ReLU(W_1 · z + b_1))',
    ingredients: [
      {
        name: 'Dense Weight Matrix W₁',
        value: '25,088 × 4,096 = 102.76M weights',
        color: '#b388ff',
        detail: 'Every one of the 4,096 neurons connects to ALL 25,088 flattened features — creating 74.3% of VGG-16’s parameters!',
      },
      {
        name: 'Bias Vector b₁',
        value: '+4,096 biases',
        color: '#ffd740',
        detail: 'One learnable offset per output neuron.',
      },
      {
        name: 'ReLU Activation',
        value: 'f(x) = max(0, x)',
        color: '#69f0ae',
        detail: 'Non-linear gating of global feature combinations.',
      },
      {
        name: 'Dropout Regularization',
        value: 'p = 0.50 (50% drop)',
        color: '#ff6e9c',
        detail: 'Randomly zeroes 50% of neurons during training to prevent massive overfitting in this 102.8M-parameter layer.',
      },
    ],
    whatItLearns:
      'Global holistic object representations combining semantic features from all spatial regions of the image.',
    whyUsed:
      'Compresses the 25,088-D flattened feature map into a 4,096-D semantic embedding (often extracted as image features!).',
  },
  {
    id: 'fc2',
    stageIndex: 21,
    weightLayerNumber: 15,
    name: 'FC2 / Dense 4096 (Layer 15/16)',
    shortName: 'FC2 (4096)',
    block: 'classifier',
    blockLabel: 'Classifier · FC2',
    category: 'fc',
    operationSummary: 'Linear (4,096 → 4,096) + Bias + ReLU + Dropout(0.5)',
    inputShape: '4,096',
    outputShape: '4,096',
    neurons: 4096,
    activation: 'ReLU',
    dropout: 0.5,
    receptiveField: 'Full Image (Global)',
    weightsCount: 4096 * 4096,
    biasesCount: 4096,
    totalParams: (4096 + 1) * 4096,
    paramFormula: '(4,096 + 1) × 4,096 = 16,781,312',
    macs: 4096 * 4096,
    flops: 2 * 4096 * 4096,
    formulaMath: 'h_2 = Dropout_{0.5}(ReLU(W_2 · h_1 + b_2))',
    ingredients: [
      {
        name: 'Dense Weight Matrix W₂',
        value: '4,096 × 4,096 = 16.78M weights',
        color: '#b388ff',
        detail: 'All-to-all projection refining the 4,096-D semantic code before final class scoring.',
      },
      {
        name: 'Bias Vector b₂',
        value: '+4,096 biases',
        color: '#ffd740',
        detail: 'One bias parameter per hidden neuron.',
      },
      {
        name: 'ReLU Activation',
        value: 'f(x) = max(0, x)',
        color: '#69f0ae',
        detail: 'Adds an extra non-linear decision boundary before the final linear classifier.',
      },
      {
        name: 'Dropout Regularization',
        value: 'p = 0.50 (50% drop)',
        color: '#ff6e9c',
        detail: 'Forces redundant distributed representations across the 4,096 units during training.',
      },
    ],
    whatItLearns:
      'High-level class-separating combinations of global visual concepts.',
    whyUsed:
      'Acts as a second non-linear reasoning layer over the 4,096-D embedding before predicting 1,000 classes.',
  },
  {
    id: 'fc3',
    stageIndex: 22,
    weightLayerNumber: 16,
    name: 'FC3 / Output 1000 (Layer 16/16)',
    shortName: 'Output (1000)',
    block: 'classifier',
    blockLabel: 'Classifier · Output',
    category: 'output',
    operationSummary: 'Linear (4,096 → 1,000) + Bias + Softmax Probabilities',
    inputShape: '4,096',
    outputShape: '1,000 Class Probabilities',
    neurons: 1000,
    activation: 'Softmax',
    receptiveField: 'Full Image (Global)',
    weightsCount: 4096 * 1000,
    biasesCount: 1000,
    totalParams: (4096 + 1) * 1000,
    paramFormula: '(4,096 + 1) × 1,000 = 4,097,000',
    macs: 4096 * 1000,
    flops: 2 * 4096 * 1000,
    formulaMath: 'P(y = k | X) = exp(z_k) / Σ_j exp(z_j),  z = W_3 · h_2 + b_3',
    ingredients: [
      {
        name: 'Classifier Matrix W₃',
        value: '4,096 × 1,000 = 4.096M weights',
        color: '#69f0ae',
        detail: 'Computes 1,000 class logits — one score for each ImageNet object category.',
      },
      {
        name: 'Class Bias Vector b₃',
        value: '+1,000 biases',
        color: '#ffd740',
        detail: 'Prior log-odds offset for each of the 1,000 classes.',
      },
      {
        name: 'Softmax Normalization',
        value: 'Σ P(class) = 1.00',
        color: '#00e5ff',
        detail: 'Exponentiates and normalizes the 1,000 logits into calibrated probabilities between 0 and 1.',
      },
    ],
    whatItLearns:
      'Maps the 4,096-D representation onto 1,000 ImageNet class prototypes (e.g., golden retriever, sports car, espresso).',
    whyUsed:
      'Produces the final predicted probability distribution over all 1,000 ImageNet object classes.',
  },
];

export const VGG16_WEIGHT_LAYERS = VGG16_STAGES.filter(
  (s) => s.weightLayerNumber !== null,
);

export type VGGModelVariant = 'vgg16' | 'vgg19';

export const VGG19_BLOCKS: VGGBlockMeta[] = VGG_BLOCKS.map((b) => {
  if (b.id === 'block3') return { ...b, subtitle: '4× Conv (256) + Pool' };
  if (b.id === 'block4') return { ...b, subtitle: '4× Conv (512) + Pool' };
  if (b.id === 'block5') return { ...b, subtitle: '4× Conv (512) + Pool' };
  return b;
});

export const VGG19_TOTAL_PARAMS = 143_667_240;
export const VGG19_CONV_PARAMS = 20_024_384;
export const VGG19_FC_PARAMS = 123_642_856;

const VGG19_RF_OVERRIDES: Record<string, string> = {
  conv3_4: '48 × 48 px',
  pool3: '52 × 52 px',
  conv4_1: '68 × 68 px',
  conv4_2: '84 × 84 px',
  conv4_3: '100 × 100 px',
  conv4_4: '116 × 116 px',
  pool4: '124 × 124 px',
  conv5_1: '156 × 156 px',
  conv5_2: '188 × 188 px',
  conv5_3: '220 × 220 px',
  conv5_4: '252 × 252 px',
  pool5: '268 × 268 px',
};

function buildVGG19Stages(): VGGStage[] {
  const extraAfter: Record<string, VGGStage> = {
    conv3_3: makeConvStage({
      id: 'conv3_4',
      stageIndex: 0,
      weightLayerNumber: 8,
      name: 'Conv3_4 (Layer 8/19)',
      shortName: 'Conv3_4',
      block: 'block3',
      blockLabel: 'Block 3 · 256ch',
      h: 56,
      w: 56,
      inC: 256,
      outC: 256,
      receptiveField: '48 × 48 px',
      whatItLearns:
        'Extra 4th Block-3 convolution refining complex multi-part curves and textures before pooling.',
      whyUsed:
        'VGG-19 adds a 4th 3×3 conv in Block 3 (4 stacked 3×3 convs = 9×9 effective receptive field with 4 ReLUs).',
    }),
    conv4_3: makeConvStage({
      id: 'conv4_4',
      stageIndex: 0,
      weightLayerNumber: 12,
      name: 'Conv4_4 (Layer 12/19)',
      shortName: 'Conv4_4',
      block: 'block4',
      blockLabel: 'Block 4 · 512ch',
      h: 28,
      w: 28,
      inC: 512,
      outC: 512,
      receptiveField: '116 × 116 px',
      whatItLearns:
        'Extra 4th Block-4 convolution capturing richer object-part assemblies across 116×116 regions.',
      whyUsed:
        'VGG-19 deepens Block 4 to four 3×3×512 layers for stronger mid-to-high semantic abstraction.',
    }),
    conv5_3: makeConvStage({
      id: 'conv5_4',
      stageIndex: 0,
      weightLayerNumber: 16,
      name: 'Conv5_4 (Layer 16/19)',
      shortName: 'Conv5_4',
      block: 'block5',
      blockLabel: 'Block 5 · 512ch',
      h: 14,
      w: 14,
      inC: 512,
      outC: 512,
      receptiveField: '252 × 252 px',
      whatItLearns:
        'Final 16th convolutional layer of VGG-19; its 252×252 receptive field covers the entire 224×224 image.',
      whyUsed:
        'VGG-19 adds a 4th 3×3 conv in Block 5 (famous for Style Transfer & deep semantic feature extraction).',
    }),
  };

  const raw: VGGStage[] = [];
  for (const s of VGG16_STAGES) {
    raw.push(s);
    if (extraAfter[s.id]) {
      raw.push(extraAfter[s.id]);
    }
  }

  let weightNum = 0;
  return raw.map((s, idx) => {
    const isWeight = s.weightLayerNumber !== null;
    if (isWeight) weightNum += 1;
    const rf = VGG19_RF_OVERRIDES[s.id] ?? s.receptiveField;
    const updatedName = isWeight
      ? s.name.replace(/Layer \d+\/\d+/, `Layer ${weightNum}/19`)
      : s.name;
    return {
      ...s,
      stageIndex: idx,
      weightLayerNumber: isWeight ? weightNum : null,
      name: updatedName,
      receptiveField: rf,
    };
  });
}

export const VGG19_STAGES: VGGStage[] = buildVGG19Stages();
export const VGG19_WEIGHT_LAYERS = VGG19_STAGES.filter(
  (s) => s.weightLayerNumber !== null,
);

export interface VGGModelConfig {
  variant: VGGModelVariant;
  name: string;
  weightLayerCount: number;
  convLayerCount: number;
  fcLayerCount: number;
  totalStages: number;
  totalParams: number;
  convParams: number;
  fcParams: number;
  blocks: VGGBlockMeta[];
  stages: VGGStage[];
  weightLayers: VGGStage[];
}

const VGG_CONFIGS: Record<VGGModelVariant, VGGModelConfig> = {
  vgg16: {
    variant: 'vgg16',
    name: 'VGG-16',
    weightLayerCount: 16,
    convLayerCount: 13,
    fcLayerCount: 3,
    totalStages: VGG16_STAGES.length,
    totalParams: VGG16_TOTAL_PARAMS,
    convParams: VGG16_CONV_PARAMS,
    fcParams: VGG16_FC_PARAMS,
    blocks: VGG_BLOCKS,
    stages: VGG16_STAGES,
    weightLayers: VGG16_WEIGHT_LAYERS,
  },
  vgg19: {
    variant: 'vgg19',
    name: 'VGG-19',
    weightLayerCount: 19,
    convLayerCount: 16,
    fcLayerCount: 3,
    totalStages: VGG19_STAGES.length,
    totalParams: VGG19_TOTAL_PARAMS,
    convParams: VGG19_CONV_PARAMS,
    fcParams: VGG19_FC_PARAMS,
    blocks: VGG19_BLOCKS,
    stages: VGG19_STAGES,
    weightLayers: VGG19_WEIGHT_LAYERS,
  },
};

export function getVGGModelConfig(variant: VGGModelVariant): VGGModelConfig {
  return VGG_CONFIGS[variant];
}

/** Format a layer's parameter count concisely for 3D labels & badges */
export function formatLayerParams(n: number): string {
  if (n === 0) return '0 params';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M params`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K params`;
  return `${n.toLocaleString()} params`;
}
