import {
  Braces,
  FolderCog,
  GitBranch,
  Moon,
  Network,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { useWorkbench } from '../core/store';
import type { WorkspaceMode } from '../core/types';

interface TopBarProps {
  onOpenProjectModal: () => void;
}

const MODE_TABS: Array<{
  id: WorkspaceMode;
  label: string;
  shortLabel: string;
  icon: typeof Braces;
}> = [
  { id: 'json-crack', label: 'JSON Crack', shortLabel: 'JSON', icon: Braces },
  { id: 'mermaid-studio', label: 'Mermaid Studio', shortLabel: 'Mermaid', icon: GitBranch },
  { id: 'flow-canvas', label: 'Flow Canvas', shortLabel: 'Flow', icon: Network },
  { id: 'ai-diagram', label: 'AI Architect', shortLabel: 'AI', icon: Sparkles },
];

export function TopBar({ onOpenProjectModal }: TopBarProps) {
  const { doc, resolvedTheme, setActiveMode, setProjectName, toggleTheme } = useWorkbench();
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftName, setDraftName] = useState(doc.name);

  const commitName = () => {
    setEditingTitle(false);
    if (draftName.trim() && draftName.trim() !== doc.name) {
      setProjectName(draftName.trim());
    } else {
      setDraftName(doc.name);
    }
  };

  const handleTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      commitName();
    } else if (event.key === 'Escape') {
      setDraftName(doc.name);
      setEditingTitle(false);
    }
  };

  return (
    <header
      className="flex h-13 shrink-0 items-center justify-between gap-3 border-b px-3.5 select-none"
      style={{
        background: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Brand + Project Title */}
      <div className="flex min-w-0 items-center gap-2.5">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow-xs"
          style={{
            background: 'linear-gradient(135deg, var(--accent-primary), var(--accent-cyan))',
          }}
          aria-hidden="true"
        >
          <Network className="h-4 w-4" />
        </div>

        <div className="flex min-w-0 flex-col">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold tracking-wider uppercase" style={{ color: 'var(--accent-primary)' }}>
              ArchCanvas
            </span>
            <span className="text-xs" style={{ color: 'var(--border-strong)' }}>
              /
            </span>
            {editingTitle ? (
              <input
                type="text"
                aria-label="Project name"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitName}
                onKeyDown={handleTitleKeyDown}
                autoFocus
                className="w-44 rounded border px-1.5 py-0.5 text-xs font-medium outline-none"
                style={{
                  background: 'var(--bg-elevated)',
                  borderColor: 'var(--ring-accent)',
                  color: 'var(--text-primary)',
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setDraftName(doc.name);
                  setEditingTitle(true);
                }}
                title="Click to rename project"
                className="max-w-44 truncate rounded px-1 py-0.5 text-left text-xs font-medium transition-colors hover:opacity-80"
                style={{ color: 'var(--text-primary)' }}
              >
                {doc.name}
              </button>
            )}
          </div>
          <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
            Offline-First Diagram &amp; Data Workbench
          </span>
        </div>
      </div>

      {/* Mode Switcher */}
      <nav
        aria-label="Workbench modes"
        className="flex items-center gap-1 rounded-xl border p-1"
        style={{
          background: 'var(--bg-elevated)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {MODE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = doc.activeMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveMode(tab.id)}
              aria-current={active ? 'page' : undefined}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all"
              style={
                active
                  ? {
                      background: 'var(--bg-surface)',
                      color: 'var(--accent-primary)',
                      boxShadow: 'var(--shadow-sm)',
                    }
                  : {
                      color: 'var(--text-secondary)',
                    }
              }
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">{tab.label}</span>
              <span className="md:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Utilities */}
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:opacity-90"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {resolvedTheme === 'dark' ? (
            <Sun className="h-4 w-4" style={{ color: 'var(--accent-amber)' }} />
          ) : (
            <Moon className="h-4 w-4" style={{ color: 'var(--accent-primary)' }} />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenProjectModal}
          className="flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors hover:opacity-90"
          style={{
            background: 'var(--bg-elevated)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <FolderCog className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Project</span>
        </button>
      </div>
    </header>
  );
}
