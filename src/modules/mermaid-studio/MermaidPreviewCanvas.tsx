import {
  Download,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  PenTool,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { getFocusgroupAttr, useToolbarFocusgroupFallback } from '../../core/toolbar';
import type { MermaidLook } from './renderer';

interface MermaidPreviewCanvasProps {
  svg: string | null;
  bindFunctions?: (element: Element) => void;
  look: MermaidLook;
  isRendering: boolean;
  hasSyntaxError: boolean;
  onChangeLook: (look: MermaidLook) => void;
  onExportSvg: () => void;
  onExportPng: () => void;
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.2;

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(value.toFixed(2))));
}

function mountSanitizedSvg(container: HTMLElement, svgMarkup: string | null): void {
  if (!svgMarkup) {
    container.replaceChildren();
    return;
  }

  try {
    const parser = new DOMParser();
    const parsedDoc = parser.parseFromString(svgMarkup, 'image/svg+xml');
    const svgEl = parsedDoc.documentElement;
    if (svgEl && svgEl.tagName.toLowerCase() === 'svg' && !parsedDoc.querySelector('parsererror')) {
      const imported = document.importNode(svgEl, true);
      container.replaceChildren(imported);
      return;
    }
  } catch {
    // Fallback below if XML parsing rejects an HTML entity inside foreignObject
  }

  const template = document.createElement('template');
  template.innerHTML = svgMarkup;
  const fallbackSvg = template.content.querySelector('svg');
  if (fallbackSvg) {
    container.replaceChildren(fallbackSvg);
  } else {
    container.replaceChildren();
  }
}

export function MermaidPreviewCanvas({
  svg,
  bindFunctions,
  look,
  isRendering,
  hasSyntaxError,
  onChangeLook,
  onExportSvg,
  onExportPng,
}: MermaidPreviewCanvasProps) {
  const viewportId = useId();
  const toolbarRef = useRef<HTMLDivElement>(null);
  const svgHostRef = useRef<HTMLDivElement>(null);

  useToolbarFocusgroupFallback(toolbarRef);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const dragOriginRef = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number } | null>(
    null
  );

  // Mount rendered SVG cleanly into the DOM host
  useEffect(() => {
    const host = svgHostRef.current;
    if (!host) return;
    mountSanitizedSvg(host, svg);
    if (svg && bindFunctions) {
      try {
        bindFunctions(host);
      } catch {
        // Ignore non-fatal Mermaid bind callback errors in headless environments
      }
    }
  }, [svg, bindFunctions]);

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleZoomIn = useCallback(() => {
    setZoom((z) => clampZoom(z + ZOOM_STEP));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((z) => clampZoom(z - ZOOM_STEP));
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('[role="toolbar"], button, a')) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragOriginRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    setIsPanning(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPan({
      x: drag.panX + (event.clientX - drag.startX),
      y: drag.panY + (event.clientY - drag.startY),
    });
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragOriginRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragOriginRef.current = null;
    setIsPanning(false);
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    const delta = event.deltaY < 0 ? 0.12 : -0.12;
    setZoom((z) => clampZoom(z + delta));
  };

  const exportDisabled = !svg;

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden select-none"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        backgroundImage: 'radial-gradient(var(--canvas-dot) 1px, transparent 1px)',
        backgroundSize: '18px 18px',
      }}
    >
      {/* Floating Accessible Toolbar */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-label="Mermaid preview controls"
          aria-controls={viewportId}
          {...getFocusgroupAttr('horizontal')}
          className="ac-toolbar pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border p-1.5"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {/* Look Switch */}
          <div role="group" aria-label="Diagram look" className="flex items-center gap-1">
            <button
              type="button"
              aria-pressed={look === 'classic'}
              title="Classic clean vector look"
              onClick={() => onChangeLook('classic')}
              className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Classic</span>
            </button>
            <button
              type="button"
              aria-pressed={look === 'handDrawn'}
              title="Hand-drawn sketch look"
              onClick={() => onChangeLook('handDrawn')}
              className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
            >
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hand-drawn</span>
            </button>
          </div>

          <span role="separator" aria-orientation="vertical" className="ac-toolbar-sep" />

          {/* Zoom Controls */}
          <div role="group" aria-label="Viewport zoom" className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={handleZoomOut}
              className="ac-toolbar-btn flex items-center justify-center rounded-lg border p-1.5"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span
              className="min-w-[3.2rem] text-center text-[11px] font-medium tabular-nums"
              style={{ color: 'var(--text-secondary)' }}
            >
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={handleZoomIn}
              className="ac-toolbar-btn flex items-center justify-center rounded-lg border p-1.5"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Reset view"
              title="Reset zoom and position"
              onClick={handleResetView}
              className="ac-toolbar-btn flex items-center justify-center rounded-lg border p-1.5"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <span role="separator" aria-orientation="vertical" className="ac-toolbar-sep" />

          {/* Export Controls */}
          <div role="group" aria-label="Export diagram" className="flex items-center gap-1">
            <button
              type="button"
              aria-disabled={exportDisabled}
              title="Export high-resolution PNG"
              onClick={() => {
                if (!exportDisabled) onExportPng();
              }}
              className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
            >
              <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-cyan)' }} />
              <span>PNG</span>
            </button>
            <button
              type="button"
              aria-disabled={exportDisabled}
              title="Export vector SVG"
              onClick={() => {
                if (!exportDisabled) onExportSvg();
              }}
              className="ac-toolbar-btn flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" style={{ color: 'var(--accent-emerald)' }} />
              <span>SVG</span>
            </button>
          </div>
        </div>

        {/* Status Pills */}
        <div className="pointer-events-none flex items-center gap-1.5">
          {isRendering && (
            <span
              className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium"
              style={{
                background: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>Rendering…</span>
            </span>
          )}
          {hasSyntaxError && svg && (
            <span
              className="rounded-lg border px-2.5 py-1 text-[11px] font-medium"
              style={{
                background: 'color-mix(in srgb, var(--accent-amber) 14%, var(--bg-surface))',
                borderColor: 'var(--accent-amber)',
                color: 'var(--accent-amber)',
              }}
            >
              Showing last valid diagram
            </span>
          )}
        </div>
      </div>

      {/* Interactive Pan/Zoom Stage */}
      <div
        id={viewportId}
        data-testid="mermaid-preview-stage"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onDoubleClick={handleResetView}
        onWheel={handleWheel}
        className="flex h-full w-full items-center justify-center overflow-hidden p-8"
        style={{ cursor: isPanning ? 'grabbing' : 'grab', touchAction: 'none' }}
      >
        {svg ? (
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-sm)',
            }}
            className="rounded-2xl border p-6"
            data-testid="mermaid-svg-frame"
          >
            <div
              ref={svgHostRef}
              className="mermaid-svg-host flex items-center justify-center [&_svg]:h-auto [&_svg]:max-w-none"
            />
          </div>
        ) : (
          <div
            className="max-w-sm rounded-2xl border p-6 text-center"
            style={{
              background: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {hasSyntaxError ? 'Fix Mermaid syntax to preview' : 'Waiting for Mermaid diagram'}
            </p>
            <p className="mt-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
              Choose a built-in engineering template on the left or write Mermaid syntax directly.
            </p>
          </div>
        )}
      </div>

      {/* Subtle Canvas Hint */}
      <div
        className="pointer-events-none absolute right-3 bottom-3 rounded-lg border px-2.5 py-1 text-[11px]"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        Drag to pan · Scroll to zoom · Double-click to reset
      </div>
    </div>
  );
}
