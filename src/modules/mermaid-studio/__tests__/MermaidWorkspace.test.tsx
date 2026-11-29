import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import * as rendererModule from '../renderer';

describe('MermaidWorkspace integration', () => {
  const spies: Array<{ mockRestore: () => void }> = [];

  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    for (const spy of spies) {
      spy.mockRestore();
    }
    spies.length = 0;
  });

  it('switches templates, toggles hand-drawn look, adjusts zoom, and exports SVG', async () => {
    const renderSpy = vi.spyOn(rendererModule, 'renderMermaidDiagram').mockImplementation(async (code, options) => {
      if (code.includes('BROKEN_SYNTAX')) {
        return {
          ok: false,
          error: { message: 'Parse error on line 2: unexpected token', line: 2 },
        };
      }
      return {
        ok: true,
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" data-look="${options.look}"><text>Diagram</text></svg>`,
        diagramType: rendererModule.detectMermaidDiagramType(code),
      };
    });
    const exportSvgSpy = vi.spyOn(rendererModule, 'exportMermaidSvgString').mockImplementation(() => {});
    spies.push(renderSpy, exportSvgSpy);

    const user = userEvent.setup();
    render(<App />);

    // Open Mermaid Live Studio
    await user.click(screen.getByRole('button', { name: /Mermaid/i }));
    expect(screen.getByRole('region', { name: 'Mermaid Live Studio' })).toBeInTheDocument();

    // Wait for initial SVG render
    await waitFor(() => {
      expect(screen.getByTestId('mermaid-svg-frame')).toBeInTheDocument();
    });
    expect(renderSpy).toHaveBeenCalled();

    // Switch to Auth Sequence template
    await user.click(screen.getByRole('button', { name: /Auth Sequence/i }));
    const editor = screen.getByLabelText('Mermaid diagram source') as HTMLTextAreaElement;
    expect(editor.value).toContain('sequenceDiagram');

    // Toggle hand-drawn look
    const handDrawnBtn = screen.getByRole('button', { name: /Hand-drawn/i });
    await user.click(handDrawnBtn);
    expect(handDrawnBtn).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => {
      expect(renderSpy).toHaveBeenLastCalledWith(
        expect.stringContaining('sequenceDiagram'),
        expect.objectContaining({ look: 'handDrawn' })
      );
    });

    // Zoom controls
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('120%')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset view' }));
    expect(screen.getByText('100%')).toBeInTheDocument();

    // Export SVG
    await user.click(screen.getByRole('button', { name: 'SVG' }));
    expect(exportSvgSpy).toHaveBeenCalledTimes(1);

    // Syntax error displays alert while retaining last valid diagram
    await user.clear(editor);
    await user.type(editor, 'BROKEN_SYNTAX');
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Line 2/i);
    });
    expect(screen.getByText(/Showing last valid diagram/i)).toBeInTheDocument();
  });
});
