import { useEffect, useMemo } from 'react';
import {
  getVGGModelConfig,
  CATEGORY_COLORS,
  formatLayerParams,
} from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';
import { getCatStageVisuals, useCatVisualsRevision } from '../../utils/catFeatures';

export default function CatExampleOverlay() {
  const catRev = useCatVisualsRevision();
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const viewMode = useVGGStore((s) => s.viewMode);
  const selectedStageId = useVGGStore((s) => s.selectedStageId);
  const selectStage = useVGGStore((s) => s.selectStage);
  const openOverview = useVGGStore((s) => s.openOverview);
  const openLayerDetail = useVGGStore((s) => s.openLayerDetail);
  const openCatFull = useVGGStore((s) => s.openCatFull);
  const stepStage = useVGGStore((s) => s.stepStage);
  const catAutoWalk = useVGGStore((s) => s.catAutoWalk);
  const toggleCatAutoWalk = useVGGStore((s) => s.toggleCatAutoWalk);

  useEffect(() => {
    if (viewMode !== 'cat-example' || !catAutoWalk) return;
    const id = window.setInterval(() => {
      stepStage(1, false);
    }, 2800);
    return () => window.clearInterval(id);
  }, [viewMode, catAutoWalk, stepStage]);

  const modelConfig = getVGGModelConfig(modelVariant);
  const stage = modelConfig.stages.find((s) => s.id === selectedStageId) ?? modelConfig.stages[1];
  const visuals = useMemo(() => getCatStageVisuals(stage.id), [stage.id, catRev]);
  const color = CATEGORY_COLORS[stage.category];

  const filmstripThumbs = useMemo(
    () =>
      modelConfig.weightLayers.map((layer) => ({
        layer,
        thumb: getCatStageVisuals(layer.id).channels[0].dataUrl,
      })),
    [modelConfig, catRev],
  );

  if (viewMode !== 'cat-example') return null;

  return (
    <>
      {/* Top-Center Cat Example Header */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 glass-panel-strong rounded-2xl px-4 py-2.5 flex items-center gap-3 max-w-[calc(100vw-2rem)]">
        <button
          onClick={openOverview}
          className="btn-interactive px-4 py-2 rounded-xl text-sm font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/35 cursor-pointer shrink-0 whitespace-nowrap"
          title={`Open Full 3D ${modelConfig.name} Architecture`}
        >
          ← Architecture
        </button>

        <button
          onClick={openLayerDetail}
          className="btn-interactive px-4 py-2 rounded-xl text-sm font-semibold bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-400/35 cursor-pointer shrink-0 whitespace-nowrap"
          title="Inspect this layer's 3D architecture parts (Kernel, Padding, ReLU)"
        >
          Layer Parts
        </button>

        <button
          onClick={openCatFull}
          className="btn-interactive px-4 py-2 rounded-xl text-sm font-semibold bg-green-500/15 hover:bg-green-500/25 text-green-300 border border-green-400/35 cursor-pointer shrink-0 whitespace-nowrap"
        >
          Full Example
        </button>

        <div className="h-5 w-px bg-white/10 shrink-0" />

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-amber-300 shrink-0">
            {modelConfig.name} Cat
          </span>
          {stage.weightLayerNumber !== null && (
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-400/35 shrink-0">
              L{stage.weightLayerNumber}/{modelConfig.weightLayerCount}
            </span>
          )}
          <span className="text-sm font-bold text-white truncate">{stage.shortName}</span>
          <span
            className="text-[11px] font-mono px-2 py-0.5 rounded-md hidden md:inline-block shrink-0"
            style={{ background: `${color}1f`, color, border: `1px solid ${color}44` }}
          >
            {stage.inputShape} → {stage.outputShape}
          </span>
          <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-green-400/15 text-green-300 border border-green-400/35 shrink-0">
            {stage.totalParams.toLocaleString()} params
          </span>
        </div>

        <button
          onClick={toggleCatAutoWalk}
          className="btn-interactive px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer shrink-0 whitespace-nowrap"
          style={{
            background: catAutoWalk ? 'rgba(105, 240, 174, 0.2)' : 'rgba(255, 255, 255, 0.06)',
            color: catAutoWalk ? '#69f0ae' : '#e0e6f8',
            border: catAutoWalk
              ? '1px solid rgba(105, 240, 174, 0.5)'
              : '1px solid rgba(255, 255, 255, 0.14)',
          }}
        >
          {catAutoWalk ? '⏸ Auto-Walk On' : `▶ Auto-Walk 1→${modelConfig.weightLayerCount}`}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => stepStage(-1, false)}
            className="btn-interactive w-9 h-9 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm cursor-pointer"
            title="Previous stage"
          >
            ◀
          </button>
          <button
            onClick={() => stepStage(1, false)}
            className="btn-interactive w-9 h-9 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm cursor-pointer"
            title="Next stage"
          >
            ▶
          </button>
        </div>
      </div>

      {/* Bottom-Center Cat Progression Filmstrip & Next-Layer Transfer Caption */}
      <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-30 glass-panel-strong rounded-2xl px-4 py-3 max-w-4xl w-[calc(100vw-2rem)]">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-xs font-semibold text-green-300 truncate">
            Passed to Next Layer →{' '}
            <span className="text-white/90 font-normal">{visuals.nextLayerSummary}</span>
          </span>
          <span className="text-[11px] font-mono text-white/50 shrink-0">
            All {modelConfig.weightLayerCount} Layers on Cat Image
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {filmstripThumbs.map(({ layer, thumb }) => {
            const active = layer.id === stage.id;
            const c = CATEGORY_COLORS[layer.category];
            return (
              <button
                key={layer.id}
                onClick={() => selectStage(layer.id)}
                title={`${layer.name} (${layer.outputShape})`}
                className="flex flex-col items-center gap-1 p-1.5 rounded-lg cursor-pointer transition shrink-0"
                style={{
                  background: active ? `${c}28` : 'rgba(255,255,255,0.03)',
                  border: active ? `1px solid ${c}` : '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <img
                  src={thumb}
                  alt={layer.shortName}
                  className="w-9 h-9 rounded object-cover"
                />
                <span
                  className="text-[10px] font-mono font-bold"
                  style={{ color: active ? '#ffffff' : c }}
                >
                  L{layer.weightLayerNumber}
                </span>
                <span className="text-[9px] font-mono text-green-300/90">
                  {formatLayerParams(layer.totalParams).replace(' params', '')}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
