import {
  getVGGModelConfig,
  CATEGORY_COLORS,
} from '../../data/vgg16';
import { useVGGStore } from '../../stores/vggStore';

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

export default function LeftSidebar() {
  const modelVariant = useVGGStore((s) => s.modelVariant);
  const setModelVariant = useVGGStore((s) => s.setModelVariant);
  const sidebarOpen = useVGGStore((s) => s.sidebarOpen);
  const setSidebarOpen = useVGGStore((s) => s.setSidebarOpen);
  const activeTab = useVGGStore((s) => s.activeTab);
  const setActiveTab = useVGGStore((s) => s.setActiveTab);
  const listMode = useVGGStore((s) => s.listMode);
  const setListMode = useVGGStore((s) => s.setListMode);
  const selectedStageId = useVGGStore((s) => s.selectedStageId);
  const selectStage = useVGGStore((s) => s.selectStage);

  const showLabels = useVGGStore((s) => s.showLabels);
  const showKernels = useVGGStore((s) => s.showKernels);
  const showDataFlow = useVGGStore((s) => s.showDataFlow);
  const showBlockPlates = useVGGStore((s) => s.showBlockPlates);
  const autoRotate = useVGGStore((s) => s.autoRotate);
  const toggleOption = useVGGStore((s) => s.toggleOption);

  const modelConfig = getVGGModelConfig(modelVariant);

  if (!sidebarOpen) {
    return (
      <button
        onClick={() => setSidebarOpen(true)}
        className="btn-interactive fixed top-4 left-4 z-30 glass-panel px-4 py-3 rounded-xl flex items-center gap-2.5 text-sm font-semibold cursor-pointer hover:border-cyan-400/50"
        style={{ color: 'var(--text-primary)' }}
      >
        <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#00e5ff]" />
        {modelConfig.name} Explorer
      </button>
    );
  }

  const displayedStages =
    listMode === '16-layers' ? modelConfig.weightLayers : modelConfig.stages;

  return (
    <aside className="fixed top-4 left-4 z-30 w-64 max-h-[calc(100vh-12.5rem)] glass-panel-strong rounded-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div
        className="px-4 py-3.5 shrink-0"
        style={{ borderBottom: '1px solid var(--border)' }}
      >
        <div className="flex items-center justify-between mb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#00e5ff]" />
              <h1 className="text-sm font-bold tracking-wide text-white">
                {modelConfig.name} Architecture
              </h1>
            </div>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {modelConfig.weightLayerCount} Weight Layers · {(modelConfig.totalParams / 1_000_000).toFixed(1)}M Params
            </p>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="btn-interactive w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer hover:bg-white/10 text-sm"
            style={{ color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
            title="Collapse sidebar"
          >
            ◀
          </button>
        </div>

        {/* VGG-16 / VGG-19 Model Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/35 border border-white/10">
          {(['vgg16', 'vgg19'] as const).map((variant) => {
            const active = modelVariant === variant;
            return (
              <button
                key={variant}
                onClick={() => setModelVariant(variant)}
                className="btn-interactive py-2 rounded-lg text-xs font-bold cursor-pointer"
                style={{
                  background: active
                    ? variant === 'vgg19'
                      ? 'rgba(236, 64, 122, 0.28)'
                      : 'rgba(0, 229, 255, 0.22)'
                    : 'transparent',
                  color: active ? '#ffffff' : 'var(--text-muted)',
                  border: active
                    ? variant === 'vgg19'
                      ? '1px solid rgba(236, 64, 122, 0.6)'
                      : '1px solid rgba(0, 229, 255, 0.5)'
                    : '1px solid transparent',
                }}
              >
                {variant === 'vgg16' ? 'VGG-16' : 'VGG-19'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabs */}
      <div
        className="grid grid-cols-3 gap-1.5 p-2 shrink-0"
        style={{ borderBottom: '1px solid var(--border)', background: 'rgba(0,0,0,0.2)' }}
      >
        {(
          [
            { id: 'layers', label: `${modelConfig.weightLayerCount} Layers` },
            { id: 'overview', label: 'Summary' },
            { id: 'controls', label: 'Visuals' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="py-2 rounded-lg text-xs font-semibold cursor-pointer transition"
              style={{
                background: active ? 'rgba(0, 229, 255, 0.14)' : 'transparent',
                color: active ? '#00e5ff' : 'var(--text-muted)',
                border: active ? '1px solid rgba(0, 229, 255, 0.3)' : '1px solid transparent',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'layers' && (
          <div className="flex flex-col gap-3">
            {/* Filter toggle */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/30 border border-white/5">
              <button
                onClick={() => setListMode('16-layers')}
                className="py-2 rounded-lg text-xs font-semibold cursor-pointer transition"
                style={{
                  background: listMode === '16-layers' ? 'rgba(255, 171, 64, 0.18)' : 'transparent',
                  color: listMode === '16-layers' ? '#ffd740' : 'var(--text-muted)',
                }}
              >
                {modelConfig.weightLayerCount} Weight Layers
              </button>
              <button
                onClick={() => setListMode('all-stages')}
                className="py-2 rounded-lg text-xs font-semibold cursor-pointer transition"
                style={{
                  background: listMode === 'all-stages' ? 'rgba(79, 195, 247, 0.18)' : 'transparent',
                  color: listMode === 'all-stages' ? '#4fc3f7' : 'var(--text-muted)',
                }}
              >
                All {modelConfig.totalStages} Stages
              </button>
            </div>

            {/* Grouped by Block */}
            {modelConfig.blocks.map((block) => {
              const items = displayedStages.filter((s) => s.block === block.id);
              if (items.length === 0) return null;
              return (
                <div key={block.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between px-1 mt-1">
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: block.color }}
                    >
                      {block.title}
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {block.subtitle}
                    </span>
                  </div>
                  {items.map((stage) => {
                    const isSelected = stage.id === selectedStageId;
                    const catColor = CATEGORY_COLORS[stage.category];
                    return (
                      <button
                        key={stage.id}
                        onClick={() => selectStage(stage.id)}
                        className="btn-interactive w-full text-left px-3 py-2.5 rounded-xl cursor-pointer flex items-center gap-2.5"
                        style={{
                          background: isSelected
                            ? 'rgba(0, 229, 255, 0.12)'
                            : 'rgba(255, 255, 255, 0.025)',
                          border: isSelected
                            ? '1px solid rgba(0, 229, 255, 0.45)'
                            : '1px solid rgba(255, 255, 255, 0.05)',
                        }}
                      >
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold font-mono shrink-0"
                          style={{
                            background: `${catColor}22`,
                            color: catColor,
                            border: `1px solid ${catColor}55`,
                          }}
                        >
                          {stage.weightLayerNumber !== null ? stage.weightLayerNumber : '·'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate text-white">
                              {stage.shortName}
                            </span>
                            <span className="text-[10px] font-mono shrink-0" style={{ color: catColor }}>
                              {stage.totalParams > 0 ? formatCompact(stage.totalParams) : '0 params'}
                            </span>
                          </div>
                          <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {stage.outputShape}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="flex flex-col gap-3 text-xs">
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
                Why is it called {modelConfig.name}?
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {modelConfig.name} has{' '}
                <strong className="text-white">{modelConfig.weightLayerCount} trainable weight layers</strong>:
                {' '}<strong className="text-orange-300">{modelConfig.convLayerCount} Conv2D (3×3)</strong> layers +{' '}
                <strong className="text-purple-300">{modelConfig.fcLayerCount} Fully Connected</strong> layers.
                The 5 MaxPool layers and Flatten reshape have 0 weights, so they aren’t counted in “{modelConfig.weightLayerCount}”.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-2">
                Core Design Rules
              </div>
              <ul className="space-y-1.5 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                <li>• Every Conv uses <strong className="text-white">3×3 kernel, stride 1, pad 1</strong>.</li>
                <li>• Every MaxPool uses <strong className="text-white">2×2 window, stride 2</strong>.</li>
                <li>• Spatial size halves each block: <span className="font-mono text-cyan-300">224→112→56→28→14→7</span>.</li>
                <li>• Channels double each block: <span className="font-mono text-orange-300">64→128→256→512→512</span>.</li>
                {modelVariant === 'vgg19' && (
                  <li>• Adds <strong className="text-pink-300">Conv3_4, Conv4_4, Conv5_4</strong> over VGG-16.</li>
                )}
              </ul>
            </div>

            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
              <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300 mb-2">
                Parameter Distribution ({(modelConfig.totalParams / 1_000_000).toFixed(2)}M)
              </div>
              <div className="space-y-2 text-[11px]">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-orange-300">{modelConfig.convLayerCount} Conv Layers</span>
                    <span className="font-mono text-white">
                      {formatCompact(modelConfig.convParams)} ({((modelConfig.convParams / modelConfig.totalParams) * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-orange-400"
                      style={{ width: `${(modelConfig.convParams / modelConfig.totalParams) * 100}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-purple-300">{modelConfig.fcLayerCount} FC Layers</span>
                    <span className="font-mono text-white">
                      {formatCompact(modelConfig.fcParams)} ({((modelConfig.fcParams / modelConfig.totalParams) * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-purple-400"
                      style={{ width: `${(modelConfig.fcParams / modelConfig.totalParams) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'controls' && (
          <div className="flex flex-col gap-2">
            {(
              [
                { key: 'showLabels', label: `3D Layer Labels (L1..L${modelConfig.weightLayerCount})`, val: showLabels },
                { key: 'showKernels', label: 'Sliding 3×3 Kernels & 2×2 Pool', val: showKernels },
                { key: 'showDataFlow', label: 'Forward Pass Data Particles', val: showDataFlow },
                { key: 'showBlockPlates', label: 'Block Floor Platforms', val: showBlockPlates },
                { key: 'autoRotate', label: 'Auto-Orbit Scene', val: autoRotate },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                onClick={() => toggleOption(item.key)}
                className="w-full px-3.5 py-3 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between cursor-pointer hover:bg-white/[0.06] transition"
              >
                <span className="text-xs text-white/90">{item.label}</span>
                <span
                  className="w-9 h-5 rounded-full relative transition"
                  style={{
                    background: item.val ? 'rgba(0, 229, 255, 0.35)' : 'rgba(255,255,255,0.1)',
                    border: item.val ? '1px solid #00e5ff' : '1px solid rgba(255,255,255,0.15)',
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full absolute top-0.5 transition-all"
                    style={{
                      left: item.val ? '18px' : '2px',
                      background: item.val ? '#00e5ff' : '#767d99',
                    }}
                  />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
