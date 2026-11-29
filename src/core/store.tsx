import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createDefaultDocument } from './defaults';
import { loadDocument, saveDocument } from './storage';
import {
  applyThemeMeta,
  getThemePreference,
  resolveTheme,
  setThemePreference,
  subscribeThemeChanges,
  toggleThemePreference,
} from './theme';
import type {
  ArchCanvasDocument,
  FlowArchEdge,
  FlowArchNode,
  FlowCanvasState,
  JsonCrackState,
  MermaidStudioState,
  ResolvedTheme,
  ThemePreference,
  ToastItem,
  WorkspaceMode,
} from './types';

interface WorkbenchContextValue {
  doc: ArchCanvasDocument;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  toasts: ToastItem[];
  setActiveMode: (mode: WorkspaceMode) => void;
  setProjectName: (name: string) => void;
  updateJsonCrack: (patch: Partial<JsonCrackState>) => void;
  updateMermaidStudio: (patch: Partial<MermaidStudioState>) => void;
  updateFlowCanvas: (patch: Partial<FlowCanvasState>) => void;
  openInMermaidStudio: (code: string, templateId?: string) => void;
  openInFlowCanvas: (nodes: FlowArchNode[], edges: FlowArchEdge[]) => void;
  replaceDocument: (nextDoc: ArchCanvasDocument) => void;
  resetDocument: () => void;
  setTheme: (preference: ThemePreference) => void;
  toggleTheme: () => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const WorkbenchContext = createContext<WorkbenchContextValue | null>(null);

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const [doc, setDoc] = useState<ArchCanvasDocument>(() => loadDocument());
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => {
    const pref = getThemePreference();
    applyThemeMeta(pref);
    return pref;
  });
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(getThemePreference())
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);

  // Debounced local persistence
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveDocument(doc);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [doc]);

  // Cross-tab & OS color-scheme sync
  useEffect(() => {
    return subscribeThemeChanges((pref, resolved) => {
      setThemePreferenceState(pref);
      setResolvedTheme(resolved);
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${++toastCounter.current}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3400);
    },
    []
  );

  const setActiveMode = useCallback((mode: WorkspaceMode) => {
    setDoc((prev) => ({
      ...prev,
      activeMode: mode,
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const setProjectName = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setDoc((prev) => ({
      ...prev,
      name: trimmed,
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const updateJsonCrack = useCallback((patch: Partial<JsonCrackState>) => {
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      jsonCrack: { ...prev.jsonCrack, ...patch },
    }));
  }, []);

  const updateMermaidStudio = useCallback((patch: Partial<MermaidStudioState>) => {
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      mermaidStudio: { ...prev.mermaidStudio, ...patch },
    }));
  }, []);

  const updateFlowCanvas = useCallback((patch: Partial<FlowCanvasState>) => {
    setDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      flowCanvas: { ...prev.flowCanvas, ...patch },
    }));
  }, []);

  const openInMermaidStudio = useCallback((code: string, templateId = 'custom') => {
    setDoc((prev) => ({
      ...prev,
      activeMode: 'mermaid-studio',
      updatedAt: new Date().toISOString(),
      mermaidStudio: { ...prev.mermaidStudio, code, templateId },
    }));
  }, []);

  const openInFlowCanvas = useCallback((nodes: FlowArchNode[], edges: FlowArchEdge[]) => {
    setDoc((prev) => ({
      ...prev,
      activeMode: 'flow-canvas',
      updatedAt: new Date().toISOString(),
      flowCanvas: { ...prev.flowCanvas, nodes, edges },
    }));
  }, []);

  const replaceDocument = useCallback((nextDoc: ArchCanvasDocument) => {
    setDoc({ ...nextDoc, updatedAt: new Date().toISOString() });
  }, []);

  const resetDocument = useCallback(() => {
    const fresh = createDefaultDocument();
    setDoc(fresh);
    saveDocument(fresh);
  }, []);

  const setTheme = useCallback((preference: ThemePreference) => {
    const next = setThemePreference(preference);
    setThemePreferenceState(next);
    setResolvedTheme(resolveTheme(next));
  }, []);

  const toggleTheme = useCallback(() => {
    const next = toggleThemePreference();
    setThemePreferenceState(next);
    setResolvedTheme(resolveTheme(next));
  }, []);

  const value = useMemo<WorkbenchContextValue>(
    () => ({
      doc,
      themePreference,
      resolvedTheme,
      toasts,
      setActiveMode,
      setProjectName,
      updateJsonCrack,
      updateMermaidStudio,
      updateFlowCanvas,
      openInMermaidStudio,
      openInFlowCanvas,
      replaceDocument,
      resetDocument,
      setTheme,
      toggleTheme,
      pushToast,
      dismissToast,
    }),
    [
      doc,
      themePreference,
      resolvedTheme,
      toasts,
      setActiveMode,
      setProjectName,
      updateJsonCrack,
      updateMermaidStudio,
      updateFlowCanvas,
      openInMermaidStudio,
      openInFlowCanvas,
      replaceDocument,
      resetDocument,
      setTheme,
      toggleTheme,
      pushToast,
      dismissToast,
    ]
  );

  return <WorkbenchContext.Provider value={value}>{children}</WorkbenchContext.Provider>;
}

export function useWorkbench(): WorkbenchContextValue {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) {
    throw new Error('useWorkbench must be used inside WorkbenchProvider');
  }
  return ctx;
}
