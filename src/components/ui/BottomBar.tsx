import { getVGGModelConfig, CATEGORY_COLORS } from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';

export default function BottomBar() {
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const setModelVariant = useVGGStore((s) => s.setModelVariant);
  const viewMode = useVGGStore((s) => s.viewMode);
  const selectedStageId = useVGGStore((s) => s.selectedStageId);
  const selectWeightLayer = useVGGStore((s) => s.selectWeightLayer);
  const stepStage = useVGGStore((s) => s.stepStage);
  const isPlaying = useVGGStore((s) => s.isPlaying);
  const togglePlaying = useVGGStore((s) => s.togglePlaying);
  const triggerCameraReset = useVGGStore((s) => s.triggerCameraReset);
  const openCatExample = useVGGStore((s) => s.openCatExample);
  const openCatFull = useVGGStore((s) => s.openCatFull);

  const modelConfig = getVGGModelConfig(modelVariant);
  const currentStage = modelConfig.stages.find((s) => s.id === selectedStageId);
  const activeWeightNum = currentStage?.weightLayerNumber ?? null;

  return (
    <div className="pointer-events-auto glass-panel-strong rounded-2xl px-3.5 py-2 flex flex-col items-center gap-2 w-full max-w-[1040px]">
      {/* Row 1: Single crisp horizontal control row */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        {/* Model Switcher: VGG-16 vs VGG-19 */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/10 shrink-0">
          {(['vgg16', 'vgg19'] as const).map((variant) => {
            const active = modelVariant === variant;
            return (
              <button
                key={variant}
                onClick={() => setModelVariant(variant)}
                className="btn-interactive px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{
                  background: active
                    ? variant === 'vgg19'
                      ? 'linear-gradient(135deg, #ec407a, #b388ff)'
                      : 'linear-gradient(135deg, #00e5ff, #4fc3f7)'
                    : 'rgba(255, 255, 255, 0.04)',
                  color: active ? '#07080f' : '#d8dff5',
                  boxShadow: active ? '0 0 12px rgba(0, 229, 255, 0.35)' : 'none',
                }}
                title={
                  variant === 'vgg16'
                    ? 'Switch to VGG-16 (16 weight layers)'
                    : 'Switch to VGG-19 (19 weight layers)'
                }
              >
                {variant === 'vgg16' ? 'VGG-16' : 'VGG-19'}
              </button>
            );
          })}
        </div>

        <div className="h-5 w-px bg-white/10 hidden md:block" />

        {/* Transport Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={togglePlaying}
            className="btn-interactive px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            style={{
              background: isPlaying ? 'rgba(105, 240, 174, 0.16)' : 'rgba(255, 255, 255, 0.07)',
              color: isPlaying ? '#69f0ae' : '#ffffff',
              border: isPlaying
                ? '1px solid rgba(105, 240, 174, 0.45)'
                : '1px solid rgba(255, 255, 255, 0.14)',
            }}
            title="Play/Pause animation (Space)"
          >
            <span>{isPlaying ? '⏸' : '▶'}</span>
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            onClick={() => stepStage(-1, true)}
            className="btn-interactive px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/12 border border-white/15 cursor-pointer whitespace-nowrap"
            title={`Previous of ${modelConfig.weightLayerCount} layers (Left Arrow)`}
          >
            ◀ Prev
          </button>
          <button
            onClick={() => stepStage(1, true)}
            className="btn-interactive px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/12 border border-white/15 cursor-pointer whitespace-nowrap"
            title={`Next of ${modelConfig.weightLayerCount} layers (Right Arrow)`}
          >
            Next ▶
          </button>
        </div>

        <div className="h-5 w-px bg-white/10 hidden md:block" />

        {/* Example + Full Example + Architecture Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={openCatExample}
            className="btn-interactive px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{
              background:
                viewMode === 'cat-example'
                  ? 'rgba(255, 171, 64, 0.92)'
                  : 'rgba(255, 171, 64, 0.16)',
              color: viewMode === 'cat-example' ? '#07080f' : '#ffd740',
              border: '1px solid rgba(255, 171, 64, 0.5)',
              boxShadow: viewMode === 'cat-example' ? '0 0 14px rgba(255, 171, 64, 0.5)' : 'none',
            }}
            title="Watch a Cat image step-by-step per layer"
          >
            Example (Cat)
          </button>

          <button
            onClick={openCatFull}
            className="btn-interactive px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{
              background:
                viewMode === 'cat-full'
                  ? 'rgba(105, 240, 174, 0.92)'
                  : 'rgba(105, 240, 174, 0.16)',
              color: viewMode === 'cat-full' ? '#07080f' : '#69f0ae',
              border: '1px solid rgba(105, 240, 174, 0.5)',
              boxShadow: viewMode === 'cat-full' ? '0 0 14px rgba(105, 240, 174, 0.5)' : 'none',
            }}
            title={`Show the ENTIRE ${modelConfig.weightLayerCount}-layer ${modelConfig.name} model working live on your Cat image`}
          >
            Full Example
          </button>

          <button
            onClick={triggerCameraReset}
            className="btn-interactive px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{
              background:
                viewMode === 'overview'
                  ? 'rgba(0, 229, 255, 0.28)'
                  : 'rgba(0, 229, 255, 0.12)',
              color: '#4fc3f7',
              border: '1px solid rgba(0, 229, 255, 0.45)',
            }}
            title={`Open Full 3D ${modelConfig.name} Architecture (R / Esc)`}
          >
            Architecture
          </button>
        </div>
      </div>

      {/* Row 2: Quick 1..16 / 1..19 Layer Strip (hidden in cat-example since CatFilmstrip already shows L1..L19) */}
      {viewMode !== 'cat-example' && (
        <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-0.5">
          <span className="text-[11px] font-bold uppercase tracking-wider mr-1 text-amber-300 shrink-0">
            {modelConfig.weightLayerCount} Layers:
          </span>
          {modelConfig.weightLayers.map((layer) => {
            const num = layer.weightLayerNumber!;
            const active = activeWeightNum === num && viewMode !== 'overview';
            const color = CATEGORY_COLORS[layer.category];
            return (
              <button
                key={layer.id}
                onClick={() => selectWeightLayer(num)}
                title={`${layer.name} — ${layer.outputShape}`}
                className="btn-interactive w-7 h-7 rounded-lg text-xs font-mono font-bold cursor-pointer flex items-center justify-center shrink-0"
                style={{
                  background: active ? color : 'rgba(255, 255, 255, 0.06)',
                  color: active ? '#07080f' : '#d5dcf0',
                  border: active ? `1px solid ${color}` : '1px solid rgba(255, 255, 255, 0.12)',
                  boxShadow: active ? `0 0 12px ${color}99` : 'none',
                }}
              >
                {num}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
