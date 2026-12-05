import { getVGGModelConfig, CATEGORY_COLORS } from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';
import { getPartsForStage } from '../canvas/LayerExplodedView';

export function LayerHeaderBar() {
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const viewMode = useVGGStore((s) => s.viewMode);
  const selectedStageId = useVGGStore((s) => s.selectedStageId);
  const openOverview = useVGGStore((s) => s.openOverview);
  const stepStage = useVGGStore((s) => s.stepStage);

  if (viewMode !== 'layer-detail') return null;

  const modelConfig = getVGGModelConfig(modelVariant);
  const stage = modelConfig.stages.find((s) => s.id === selectedStageId) ?? modelConfig.stages[1];
  const color = CATEGORY_COLORS[stage.category];

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-30 glass-panel-strong rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2.5 max-w-[calc(100vw-1.5rem)]">
      <button
        onClick={openOverview}
        className="btn-interactive px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/35 cursor-pointer shrink-0 whitespace-nowrap"
      >
        ← Back to {modelConfig.weightLayerCount}-Layer Model
      </button>

      <div className="h-5 w-px bg-white/10 hidden sm:block shrink-0" />

      <div className="flex items-center gap-2 min-w-0">
        {stage.weightLayerNumber !== null && (
          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-400/35 shrink-0">
            L{stage.weightLayerNumber}/{modelConfig.weightLayerCount}
          </span>
        )}
        <span className="text-xs sm:text-sm font-bold text-white truncate">{stage.name}</span>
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

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => stepStage(-1, false)}
          className="btn-interactive w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs cursor-pointer"
          title="Previous stage"
        >
          ◀
        </button>
        <button
          onClick={() => stepStage(1, false)}
          className="btn-interactive w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs cursor-pointer"
          title="Next stage"
        >
          ▶
        </button>
      </div>
    </div>
  );
}

export function LayerPartsStrip() {
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const viewMode = useVGGStore((s) => s.viewMode);
  const selectedStageId = useVGGStore((s) => s.selectedStageId);
  const selectedPartId = useVGGStore((s) => s.selectedPartId);
  const selectPart = useVGGStore((s) => s.selectPart);

  if (viewMode !== 'layer-detail') return null;

  const modelConfig = getVGGModelConfig(modelVariant);
  const stage = modelConfig.stages.find((s) => s.id === selectedStageId) ?? modelConfig.stages[1];
  const parts = getPartsForStage(stage);
  const activePart = parts.find((p) => p.id === selectedPartId) ?? parts[0];

  return (
    <div className="pointer-events-auto glass-panel-strong rounded-2xl px-4 py-2.5 w-full max-w-4xl">
      <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 mr-1">
          Parts Inside:
        </span>
        {parts.map((part) => {
          const active = activePart?.id === part.id;
          return (
            <button
              key={part.id}
              onClick={() => selectPart(part.id)}
              className="btn-interactive px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{
                background: active ? `${part.color}28` : 'rgba(255,255,255,0.04)',
                color: active ? '#ffffff' : part.color,
                border: active ? `1px solid ${part.color}` : '1px solid rgba(255,255,255,0.08)',
              }}
            >
              {part.title}
            </button>
          );
        })}
      </div>
      {activePart && (
        <p className="text-xs leading-relaxed text-white/85">
          <span className="font-semibold" style={{ color: activePart.color }}>
            {activePart.title} ({activePart.badge}):
          </span>{' '}
          {activePart.description}
        </p>
      )}
      <div className="mt-1.5 pt-1.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <span className="text-amber-300">
          Params: <span className="text-white">{stage.paramFormula}</span>
        </span>
        <span className="text-green-300">
          Weights: {stage.weightsCount.toLocaleString()} · Biases: {stage.biasesCount.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

export default LayerHeaderBar;
