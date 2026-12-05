import { create } from 'zustand';
import { getVGGModelConfig, type VGGModelVariant } from '../data/vgg16';

export type SidebarTab = 'layers' | 'overview' | 'controls';
export type LayerListMode = '16-layers' | 'all-stages';
export type ViewMode = 'overview' | 'layer-detail' | 'cat-example' | 'cat-full';

interface VGGStoreState {
  modelVariant: VGGModelVariant;
  selectedStageId: string;
  viewMode: ViewMode;
  selectedPartId: string | null;
  listMode: LayerListMode;
  activeTab: SidebarTab;
  sidebarOpen: boolean;
  catAutoWalk: boolean;

  // Playback & Visual Toggles
  isPlaying: boolean;
  speed: number;
  showLabels: boolean;
  showKernels: boolean;
  showDataFlow: boolean;
  showBlockPlates: boolean;
  autoRotate: boolean;
  cameraResetTrigger: number;

  // Actions
  setModelVariant: (variant: VGGModelVariant) => void;
  selectStage: (id: string, openDetail?: boolean) => void;
  selectWeightLayer: (num: number, openDetail?: boolean) => void;
  openOverview: () => void;
  openLayerDetail: () => void;
  openCatExample: () => void;
  openCatFull: () => void;
  toggleCatAutoWalk: () => void;
  selectPart: (partId: string | null) => void;
  stepStage: (delta: -1 | 1, weightLayersOnly?: boolean) => void;
  setListMode: (mode: LayerListMode) => void;
  setActiveTab: (tab: SidebarTab) => void;
  setSidebarOpen: (open: boolean) => void;
  togglePlaying: () => void;
  setSpeed: (speed: number) => void;
  toggleOption: (
    key:
      | 'showLabels'
      | 'showKernels'
      | 'showDataFlow'
      | 'showBlockPlates'
      | 'autoRotate',
  ) => void;
  triggerCameraReset: () => void;
}

export const useVGGStore = create<VGGStoreState>((set, get) => ({
  modelVariant: 'vgg16',
  selectedStageId: 'conv1_1',
  viewMode: 'overview',
  selectedPartId: null,
  listMode: '16-layers',
  activeTab: 'layers',
  sidebarOpen: true,
  catAutoWalk: false,

  isPlaying: true,
  speed: 1.0,
  showLabels: true,
  showKernels: true,
  showDataFlow: true,
  showBlockPlates: true,
  autoRotate: false,
  cameraResetTrigger: 0,

  setModelVariant: (variant) => {
    const cfg = getVGGModelConfig(variant);
    const currentId = get().selectedStageId;
    const exists = cfg.stages.some((s) => s.id === currentId);
    const fallbackId =
      currentId === 'conv3_4'
        ? 'conv3_3'
        : currentId === 'conv4_4'
          ? 'conv4_3'
          : currentId === 'conv5_4'
            ? 'conv5_3'
            : 'conv1_1';
    set((s) => ({
      modelVariant: variant,
      selectedStageId: exists ? currentId : fallbackId,
      selectedPartId: null,
      cameraResetTrigger: s.cameraResetTrigger + 1,
    }));
  },

  selectStage: (id, openDetail = true) => {
    const currentMode = get().viewMode;
    set({
      selectedStageId: id,
      viewMode:
        currentMode === 'cat-example' || currentMode === 'cat-full'
          ? 'cat-example'
          : openDetail
            ? 'layer-detail'
            : currentMode,
      selectedPartId: null,
    });
  },

  selectWeightLayer: (num, openDetail = true) => {
    const cfg = getVGGModelConfig(get().modelVariant);
    const found = cfg.weightLayers.find((s) => s.weightLayerNumber === num);
    if (found) {
      const currentMode = get().viewMode;
      set({
        selectedStageId: found.id,
        viewMode:
          currentMode === 'cat-example' || currentMode === 'cat-full'
            ? 'cat-example'
            : openDetail
              ? 'layer-detail'
              : currentMode,
        selectedPartId: null,
      });
    }
  },

  openOverview: () =>
    set((s) => ({
      viewMode: 'overview',
      selectedPartId: null,
      catAutoWalk: false,
      cameraResetTrigger: s.cameraResetTrigger + 1,
    })),

  openLayerDetail: () =>
    set({
      viewMode: 'layer-detail',
      selectedPartId: null,
      catAutoWalk: false,
    }),

  openCatExample: () =>
    set((s) => ({
      viewMode: 'cat-example',
      selectedStageId: 'conv1_1',
      selectedPartId: null,
      isPlaying: true,
      cameraResetTrigger: s.cameraResetTrigger + 1,
    })),

  openCatFull: () =>
    set((s) => ({
      viewMode: 'cat-full',
      selectedPartId: null,
      catAutoWalk: false,
      isPlaying: true,
      cameraResetTrigger: s.cameraResetTrigger + 1,
    })),

  toggleCatAutoWalk: () => set((s) => ({ catAutoWalk: !s.catAutoWalk })),

  selectPart: (partId) => set({ selectedPartId: partId }),

  stepStage: (delta, weightLayersOnly = false) => {
    const { selectedStageId, viewMode, modelVariant } = get();
    const cfg = getVGGModelConfig(modelVariant);
    const list = weightLayersOnly ? cfg.weightLayers : cfg.stages;
    const idx = list.findIndex((s) => s.id === selectedStageId);
    const nextMode = viewMode === 'cat-example' ? 'cat-example' : 'layer-detail';
    if (idx === -1) {
      set({ selectedStageId: list[0].id, viewMode: nextMode, selectedPartId: null });
      return;
    }
    const nextIdx = (idx + delta + list.length) % list.length;
    set({
      selectedStageId: list[nextIdx].id,
      viewMode: nextMode,
      selectedPartId: null,
    });
  },

  setListMode: (mode) => set({ listMode: mode }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  togglePlaying: () => set((s) => ({ isPlaying: !s.isPlaying })),
  setSpeed: (speed) => set({ speed }),

  toggleOption: (key) => set((s) => ({ [key]: !s[key] })),
  triggerCameraReset: () =>
    set((s) => ({
      viewMode: 'overview',
      selectedPartId: null,
      catAutoWalk: false,
      cameraResetTrigger: s.cameraResetTrigger + 1,
    })),
}));
