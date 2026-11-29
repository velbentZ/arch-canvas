import {
  ArrowDownUp,
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  ChevronsDownUp,
  ChevronsUpDown,
  Download,
  Image as ImageIcon,
  Maximize2,
  Search,
  X,
} from 'lucide-react';
import type { LayoutDirection } from '../../core/types';

interface JsonToolbarProps {
  query: string;
  matchCount: number;
  activeMatchIndex: number;
  direction: LayoutDirection;
  hasCollapsed: boolean;
  onQueryChange: (value: string) => void;
  onPrevMatch: () => void;
  onNextMatch: () => void;
  onToggleDirection: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onFitView: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
}

export function JsonToolbar({
  query,
  matchCount,
  activeMatchIndex,
  direction,
  hasCollapsed,
  onQueryChange,
  onPrevMatch,
  onNextMatch,
  onToggleDirection,
  onExpandAll,
  onCollapseAll,
  onFitView,
  onExportPng,
  onExportSvg,
}: JsonToolbarProps) {
  return (
    <div
      data-export-ignore="true"
      className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border p-1.5"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--shadow-md)',
      }}
    >
      {/* Search Box */}
      <div
        className="flex items-center gap-1 rounded-lg border px-2 py-1"
        style={{
          background: 'var(--bg-code)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
        <input
          type="search"
          aria-label="Search JSON nodes"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search key, value, or $..."
          className="w-40 bg-transparent text-xs outline-none sm:w-48"
          style={{ color: 'var(--text-primary)' }}
        />
        {query && (
          <>
            <span className="text-[10px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {matchCount > 0 ? `${activeMatchIndex + 1}/${matchCount}` : '0'}
            </span>
            <button
              type="button"
              onClick={onPrevMatch}
              disabled={matchCount === 0}
              aria-label="Previous match"
              className="rounded p-0.5 disabled:opacity-30"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ChevronUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onNextMatch}
              disabled={matchCount === 0}
              aria-label="Next match"
              className="rounded p-0.5 disabled:opacity-30"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="rounded p-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="h-3 w-3" />
            </button>
          </>
        )}
      </div>

      {/* Layout Controls */}
      <button
        type="button"
        onClick={onToggleDirection}
        title={`Switch layout direction (currently ${direction})`}
        className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors hover:opacity-90"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {direction === 'LR' ? (
          <ArrowLeftRight className="h-3.5 w-3.5" />
        ) : (
          <ArrowDownUp className="h-3.5 w-3.5" />
        )}
        <span>{direction}</span>
      </button>

      <button
        type="button"
        onClick={hasCollapsed ? onExpandAll : onCollapseAll}
        title={hasCollapsed ? 'Expand all nodes' : 'Collapse child nodes'}
        className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors hover:opacity-90"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {hasCollapsed ? (
          <>
            <ChevronsUpDown className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Expand</span>
          </>
        ) : (
          <>
            <ChevronsDownUp className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Collapse</span>
          </>
        )}
      </button>

      <button
        type="button"
        onClick={onFitView}
        aria-label="Fit graph to view"
        title="Fit graph to view"
        className="flex items-center justify-center rounded-lg border p-1.5 transition-colors hover:opacity-90"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>

      {/* Export Actions */}
      <div className="flex items-center gap-1 border-l pl-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={onExportPng}
          className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors hover:opacity-90"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <ImageIcon className="h-3.5 w-3.5" style={{ color: 'var(--accent-cyan)' }} />
          <span>PNG</span>
        </button>

        <button
          type="button"
          onClick={onExportSvg}
          className="flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors hover:opacity-90"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <Download className="h-3.5 w-3.5" style={{ color: 'var(--accent-emerald)' }} />
          <span>SVG</span>
        </button>
      </div>
    </div>
  );
}
