import { useCallback, useEffect, useMemo, useState } from 'react';
import { sanitizeFilename } from '../../core/exportUtils';
import { useWorkbench } from '../../core/store';
import { MermaidEditorPane } from './MermaidEditorPane';
import { MermaidPreviewCanvas } from './MermaidPreviewCanvas';
import {
  detectMermaidDiagramType,
  exportMermaidSvgString,
  exportMermaidSvgToPng,
  renderMermaidDiagram,
  type MermaidDiagnostic,
  type MermaidLook,
} from './renderer';
import type { MermaidTemplate } from './templates';

interface RenderedDiagramState {
  svg: string;
  bindFunctions?: (element: Element) => void;
}

export function MermaidWorkspace() {
  const { doc, resolvedTheme, updateMermaidStudio, pushToast } = useWorkbench();
  const { code, look, templateId } = doc.mermaidStudio;

  const [rendered, setRendered] = useState<RenderedDiagramState | null>(null);
  const [error, setError] = useState<MermaidDiagnostic | null>(null);
  const [isRendering, setIsRendering] = useState(false);
  const [liveStatus, setLiveStatus] = useState('');

  const diagramType = useMemo(() => detectMermaidDiagramType(code), [code]);

  useEffect(() => {
    let cancelled = false;
    setIsRendering(true);

    const timer = window.setTimeout(async () => {
      const result = await renderMermaidDiagram(code, {
        theme: resolvedTheme,
        look,
      });
      if (cancelled) return;
      setIsRendering(false);

      if (result.ok) {
        setRendered({ svg: result.svg, bindFunctions: result.bindFunctions });
        setError(null);
      } else {
        setError(result.error);
      }
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [code, look, resolvedTheme]);

  const handleChangeCode = useCallback(
    (nextCode: string) => {
      updateMermaidStudio({ code: nextCode });
    },
    [updateMermaidStudio]
  );

  const handleSelectTemplate = useCallback(
    (template: MermaidTemplate) => {
      updateMermaidStudio({ code: template.code, templateId: template.id });
      setLiveStatus(`Loaded ${template.name} template`);
      pushToast({
        title: `Loaded ${template.name}`,
        description: template.description,
        tone: 'info',
      });
    },
    [updateMermaidStudio, pushToast]
  );

  const handleChangeLook = useCallback(
    (nextLook: MermaidLook) => {
      updateMermaidStudio({ look: nextLook });
      setLiveStatus(`Switched to ${nextLook === 'handDrawn' ? 'hand-drawn' : 'classic'} look`);
    },
    [updateMermaidStudio]
  );

  const handleNotifyCopy = useCallback(
    (copied: boolean) => {
      setLiveStatus(copied ? 'Mermaid code copied' : 'Copy failed');
      pushToast({
        title: copied ? 'Copied Mermaid code' : 'Clipboard unavailable',
        tone: copied ? 'success' : 'warning',
      });
    },
    [pushToast]
  );

  const handleExportSvg = useCallback(() => {
    if (!rendered?.svg) return;
    const filename = `${sanitizeFilename(doc.name)}-mermaid.svg`;
    try {
      exportMermaidSvgString(rendered.svg, filename);
      setLiveStatus(`Exported ${filename}`);
      pushToast({
        title: 'Exported SVG',
        description: filename,
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'SVG export failed',
        description: err instanceof Error ? err.message : 'Unable to export SVG.',
        tone: 'error',
      });
    }
  }, [rendered, doc.name, pushToast]);

  const handleExportPng = useCallback(async () => {
    if (!rendered?.svg) return;
    const filename = `${sanitizeFilename(doc.name)}-mermaid.png`;
    const backgroundColor = resolvedTheme === 'dark' ? '#0c0e14' : '#ffffff';
    try {
      await exportMermaidSvgToPng(rendered.svg, filename, {
        backgroundColor,
        scale: 2,
      });
      setLiveStatus(`Exported ${filename}`);
      pushToast({
        title: 'Exported PNG',
        description: filename,
        tone: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'PNG export failed',
        description: err instanceof Error ? err.message : 'Unable to export PNG.',
        tone: 'error',
      });
    }
  }, [rendered, doc.name, resolvedTheme, pushToast]);

  return (
    <section
      aria-label="Mermaid Live Studio"
      className="flex h-full w-full flex-col overflow-hidden md:flex-row"
    >
      <MermaidEditorPane
        code={code}
        templateId={templateId}
        diagramType={diagramType}
        look={look}
        error={error}
        onChangeCode={handleChangeCode}
        onSelectTemplate={handleSelectTemplate}
        onNotifyCopy={handleNotifyCopy}
      />

      <MermaidPreviewCanvas
        svg={rendered?.svg ?? null}
        bindFunctions={rendered?.bindFunctions}
        look={look}
        isRendering={isRendering}
        hasSyntaxError={error !== null}
        onChangeLook={handleChangeLook}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
      />

      {/* Screen-reader live region outside the toolbar for action feedback */}
      <p role="status" className="sr-only">
        {liveStatus}
      </p>
    </section>
  );
}
