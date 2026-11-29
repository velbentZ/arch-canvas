import {
  Cloud,
  Cpu,
  FolderTree,
  GitFork,
  Loader2,
  Sparkles,
  Square,
  Type,
  Wand2,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useWorkbench } from '../../core/store';
import { getFocusgroupAttr, useToolbarFocusgroupFallback } from '../../core/toolbar';
import { AiApiConfigPanel } from './AiApiConfigPanel';
import { AiResultPreview } from './AiResultPreview';
import {
  clearAiApiKey,
  generateDiagramWithOpenAi,
  loadAiConfig,
  saveAiConfig,
  validateAiConfig,
} from './client';
import { generateHeuristicDiagram } from './heuristics';
import { AI_SAMPLE_PRESETS } from './prompt';
import type {
  AiApiConfig,
  AiSamplePreset,
  DiagramGenerationResult,
  HeuristicInputKind,
} from './types';

type EngineMode = 'offline' | 'openai';

const HINT_OPTIONS: ReadonlyArray<{ id: HeuristicInputKind; label: string }> = [
  { id: 'auto', label: 'Auto-Detect' },
  { id: 'architecture-flow', label: 'Arch Flow' },
  { id: 'typescript-types', label: 'TypeScript' },
  { id: 'directory-tree', label: 'Dir Tree' },
];

const SAMPLE_ICONS: Record<AiSamplePreset['kind'], typeof GitFork> = {
  'architecture-flow': GitFork,
  'typescript-types': Type,
  'directory-tree': FolderTree,
};

export function AiDiagramWorkspace() {
  const { resolvedTheme, openInMermaidStudio, openInFlowCanvas, pushToast } = useWorkbench();

  const promptId = useId();
  const modeBarRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  useToolbarFocusgroupFallback(modeBarRef);

  const [engineMode, setEngineMode] = useState<EngineMode>('offline');
  const [heuristicHint, setHeuristicHint] = useState<HeuristicInputKind>('auto');
  const [inputText, setInputText] = useState<string>(AI_SAMPLE_PRESETS[0].input);
  const [config, setConfig] = useState<AiApiConfig>(() => loadAiConfig());
  const [configOpen, setConfigOpen] = useState(false);
  const [showConfigValidation, setShowConfigValidation] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveStatus, setLiveStatus] = useState('');
  const [result, setResult] = useState<DiagramGenerationResult | null>(() => {
    try {
      return generateHeuristicDiagram(AI_SAMPLE_PRESETS[0].input, 'auto');
    } catch {
      return null;
    }
  });

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleChangeConfig = useCallback((next: AiApiConfig) => {
    setConfig(next);
    saveAiConfig(next);
  }, []);

  const handleClearApiKey = useCallback(() => {
    const cleared = clearAiApiKey();
    setConfig(cleared);
    setLiveStatus('Cleared stored API key');
    pushToast({
      title: 'API key cleared',
      description: 'Removed API key from localStorage.',
      tone: 'info',
    });
  }, [pushToast]);

  const handleSwitchMode = useCallback(
    (mode: EngineMode) => {
      setEngineMode(mode);
      setErrorMessage(null);
      if (mode === 'openai' && !validateAiConfig(config).valid) {
        setConfigOpen(true);
      }
    },
    [config]
  );

  const runOfflineHeuristic = useCallback(
    (sourceText: string, hint: HeuristicInputKind) => {
      setErrorMessage(null);
      try {
        const next = generateHeuristicDiagram(sourceText, hint);
        setResult(next);
        setLiveStatus(`Generated ${next.title}: ${next.summary}`);
        pushToast({
          title: 'Generated offline diagram',
          description: next.summary,
          tone: 'success',
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to parse input.';
        setErrorMessage(message);
        setLiveStatus(message);
      }
    },
    [pushToast]
  );

  const handleGenerate = useCallback(async () => {
    if (engineMode === 'offline') {
      runOfflineHeuristic(inputText, heuristicHint);
      return;
    }

    const validation = validateAiConfig(config);
    if (!validation.valid) {
      setShowConfigValidation(true);
      setConfigOpen(true);
      const message = Object.values(validation.errors).join(' ');
      setErrorMessage(message);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const generated = await generateDiagramWithOpenAi(inputText, config, {
        signal: controller.signal,
      });
      setResult(generated);
      setLiveStatus(`AI generated ${generated.title}: ${generated.summary}`);
      pushToast({
        title: 'AI diagram ready',
        description: generated.summary,
        tone: 'success',
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setLiveStatus('Generation cancelled');
        return;
      }
      const message = err instanceof Error ? err.message : 'AI request failed.';
      setErrorMessage(message);
      setLiveStatus(message);
      pushToast({
        title: 'AI request failed',
        description: 'You can switch to or trigger Offline Heuristic fallback.',
        tone: 'warning',
      });
    } finally {
      setIsGenerating(false);
    }
  }, [engineMode, inputText, heuristicHint, config, runOfflineHeuristic, pushToast]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleGenerate();
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return;
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void handleGenerate();
    }
  };

  const handleSelectSample = (sample: AiSamplePreset) => {
    setInputText(sample.input);
    setHeuristicHint(sample.kind);
    if (engineMode === 'offline') {
      runOfflineHeuristic(sample.input, sample.kind);
    }
  };

  const handleOpenInMermaid = useCallback(() => {
    if (!result) return;
    openInMermaidStudio(result.mermaidCode, 'ai-generated');
    pushToast({
      title: 'Opened in Mermaid Studio',
      description: result.title,
      tone: 'success',
    });
  }, [result, openInMermaidStudio, pushToast]);

  const handleOpenInFlow = useCallback(() => {
    if (!result || result.nodes.length === 0) return;
    openInFlowCanvas(result.nodes, result.edges);
    pushToast({
      title: 'Opened in Flow Canvas',
      description: `Loaded ${result.nodes.length} nodes and ${result.edges.length} edges.`,
      tone: 'success',
    });
  }, [result, openInFlowCanvas, pushToast]);

  const handleNotifyCopy = useCallback(
    (copied: boolean) => {
      setLiveStatus(copied ? 'Mermaid code copied' : 'Clipboard unavailable');
      pushToast({
        title: copied ? 'Copied Mermaid code' : 'Clipboard unavailable',
        tone: copied ? 'success' : 'warning',
      });
    },
    [pushToast]
  );

  return (
    <section
      aria-label="AI & Offline Heuristic Architect"
      className="flex h-full w-full flex-col overflow-hidden md:flex-row"
    >
      {/* Left Input & Controls Pane */}
      <aside
        className="ac-scroll flex w-full shrink-0 flex-col gap-3.5 overflow-y-auto border-b p-4 md:w-[400px] md:border-r md:border-b-0 lg:w-[430px]"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Engine Mode Switcher */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
              <span>Diagram Engine</span>
            </span>
            <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {engineMode === 'offline' ? 'Zero-network local parser' : 'Browser-direct API'}
            </span>
          </div>

          <div
            ref={modeBarRef}
            role="toolbar"
            aria-label="Generation engine mode"
            {...getFocusgroupAttr('horizontal')}
            className="grid grid-cols-2 gap-1.5 rounded-xl border p-1"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <button
              type="button"
              aria-pressed={engineMode === 'offline'}
              onClick={() => handleSwitchMode('offline')}
              className="ac-toolbar-btn flex items-center justify-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-semibold"
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Offline Heuristic</span>
            </button>
            <button
              type="button"
              aria-pressed={engineMode === 'openai'}
              onClick={() => handleSwitchMode('openai')}
              className="ac-toolbar-btn flex items-center justify-center gap-1.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-semibold"
            >
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Local OpenAI API</span>
            </button>
          </div>
        </div>

        {/* Sample Presets */}
        <div className="flex flex-col gap-1.5">
          <span
            className="text-[11px] font-semibold tracking-wide uppercase"
            style={{ color: 'var(--text-secondary)' }}
          >
            Engineering Samples
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {AI_SAMPLE_PRESETS.map((sample) => {
              const Icon = SAMPLE_ICONS[sample.kind];
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectSample(sample)}
                  title={sample.description}
                  className="ac-toolbar-btn flex flex-col items-start gap-1 rounded-xl border p-2 text-left"
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: 'var(--accent-cyan)' }} aria-hidden="true" />
                  <span className="line-clamp-2 text-[11px] leading-tight font-medium">
                    {sample.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Offline Parser Mode Hint */}
        {engineMode === 'offline' && (
          <div className="flex flex-col gap-1.5">
            <span
              className="text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--text-secondary)' }}
            >
              Parser Mode
            </span>
            <div className="flex flex-wrap gap-1.5">
              {HINT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={heuristicHint === opt.id}
                  onClick={() => setHeuristicHint(opt.id)}
                  className="ac-toolbar-btn rounded-lg border px-2 py-1 text-[11px] font-medium"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Prompt / Engineering Source Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-2.5" aria-label="Diagram input form">
          <div className="flex items-center justify-between">
            <label
              htmlFor={promptId}
              className="text-[11px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--text-secondary)' }}
            >
              Architecture Spec, TS Types, or Dir Tree
            </label>
            <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
              ⌘/Ctrl + Enter
            </span>
          </div>

          <textarea
            id={promptId}
            name="diagramInput"
            rows={10}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            spellCheck={false}
            placeholder="Client -> API Gateway -> Auth Service -> Redis"
            className="ac-field-input ac-scroll min-h-[180px] w-full resize-y rounded-xl p-3 font-mono text-xs leading-relaxed"
          />

          {errorMessage && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl border p-2.5 text-xs"
              style={{
                background: 'var(--bg-code)',
                borderColor: 'var(--accent-rose)',
                color: 'var(--accent-rose)',
              }}
            >
              <span>{errorMessage}</span>
              {engineMode === 'openai' && inputText.trim() && (
                <button
                  type="button"
                  onClick={() => runOfflineHeuristic(inputText, 'auto')}
                  className="self-start rounded-lg border px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    borderColor: 'var(--accent-primary)',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  Fallback to Offline Heuristic
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ background: 'var(--accent-primary)' }}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Generating…</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {engineMode === 'offline' ? 'Parse Offline Diagram' : 'Generate with AI'}
                  </span>
                </>
              )}
            </button>

            {isGenerating && (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="ac-toolbar-btn inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold"
              >
                <Square className="h-3 w-3" aria-hidden="true" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </form>

        {/* Native <details> Local API Config Drawer */}
        <AiApiConfigPanel
          config={config}
          open={configOpen}
          showValidation={showConfigValidation}
          onToggleOpen={setConfigOpen}
          onChangeConfig={handleChangeConfig}
          onClearApiKey={handleClearApiKey}
        />
      </aside>

      {/* Right Result Preview Pane */}
      <AiResultPreview
        result={result}
        resolvedTheme={resolvedTheme}
        isGenerating={isGenerating}
        onOpenInMermaid={handleOpenInMermaid}
        onOpenInFlow={handleOpenInFlow}
        onNotifyCopy={handleNotifyCopy}
      />

      <p role="status" className="sr-only">
        {liveStatus}
      </p>
    </section>
  );
}
