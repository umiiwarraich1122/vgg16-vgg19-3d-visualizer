import './styles/globals.css';
import { useEffect } from 'react';
import VGGScene from './components/canvas/VGGScene';
import LeftSidebar from './components/ui/LeftSidebar';
import LayerCaptionBar from './components/ui/LayerCaptionBar';
import CatExampleOverlay from './components/ui/CatExampleOverlay';
import BottomBar from './components/ui/BottomBar';
import { useVGGStore } from './stores/vggStore';
import { getVGGModelConfig } from './data/vgg16';

export function App() {
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const viewMode = useVGGStore((s) => s.viewMode);
  const stepStage = useVGGStore((s) => s.stepStage);
  const togglePlaying = useVGGStore((s) => s.togglePlaying);
  const triggerCameraReset = useVGGStore((s) => s.triggerCameraReset);
  const openOverview = useVGGStore((s) => s.openOverview);
  const openCatExample = useVGGStore((s) => s.openCatExample);

  const modelConfig = getVGGModelConfig(modelVariant);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepStage(1, true);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepStage(-1, true);
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlaying();
      } else if (e.key === 'r' || e.key === 'R' || e.key === 'Escape') {
        triggerCameraReset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepStage, togglePlaying, triggerCameraReset]);

  return (
    <div className="relative w-screen h-screen overflow-hidden select-none">
      {/* Overview or Full Cat Example Title Pill */}
      {viewMode === 'overview' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none hidden md:flex items-center gap-3 glass-panel px-4 py-2 rounded-full">
          <span className="text-xs font-bold tracking-wider uppercase text-cyan-300">
            {modelConfig.name}
          </span>
          <span className="text-xs text-white/75">
            {modelConfig.weightLayerCount} Weight Layers · Click any 3D layer to explode its parts, or switch VGG-16 / VGG-19 below
          </span>
        </div>
      )}
      {viewMode === 'cat-full' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 glass-panel-strong px-4 py-2.5 rounded-2xl max-w-[calc(100vw-2rem)]">
          <button
            onClick={openOverview}
            className="btn-interactive px-4 py-2 rounded-xl text-sm font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/35 cursor-pointer shrink-0 whitespace-nowrap"
          >
            ← Architecture
          </button>
          <button
            onClick={openCatExample}
            className="btn-interactive px-4 py-2 rounded-xl text-sm font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/35 cursor-pointer shrink-0 whitespace-nowrap"
          >
            Step-by-Step (Cat)
          </button>
          <span className="text-xs font-bold tracking-wider uppercase text-green-300 hidden md:inline shrink-0">
            {modelConfig.name} Full Cat Example
          </span>
          <span className="text-xs text-white/80 hidden lg:inline truncate">
            Your Cat → All {modelConfig.weightLayerCount} Layers → Tabby Cat (94.2%) · Click any layer to zoom in
          </span>
        </div>
      )}

      {/* 3D Canvas */}
      <VGGScene />

      {/* Left Navigation Sidebar + Compact Overlays & Bottom Bar */}
      <LeftSidebar />
      <LayerCaptionBar />
      <CatExampleOverlay />
      <BottomBar />
    </div>
  );
}

export default App;
