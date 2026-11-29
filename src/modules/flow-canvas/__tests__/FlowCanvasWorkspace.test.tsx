import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import * as exportUtils from '../../../core/exportUtils';
import * as mermaidRenderer from '../../mermaid-studio/renderer';

describe('FlowCanvasWorkspace integration', () => {
  const spies: Array<{ mockRestore: () => void }> = [];

  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
  });

  afterEach(() => {
    for (const spy of spies) {
      spy.mockRestore();
    }
    spies.length = 0;
  });

  it('adds components from palette, edits properties in inspector, auto-aligns, and opens in Mermaid Studio', async () => {
    const renderSpy = vi.spyOn(mermaidRenderer, 'renderMermaidDiagram').mockResolvedValue({
      ok: true,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><text>Flow</text></svg>',
      diagramType: 'flowchart',
    });
    const copySpy = vi.spyOn(exportUtils, 'copyTextToClipboard').mockResolvedValue(true);
    spies.push(renderSpy, copySpy);

    const user = userEvent.setup();
    render(<App />);

    // Navigate to Flow Canvas
    await user.click(screen.getByRole('button', { name: /Flow/i }));
    expect(screen.getByRole('region', { name: 'Visual Architecture Flow Canvas' })).toBeInTheDocument();

    // Add an External API node from the left palette
    await user.click(screen.getByRole('button', { name: /External API/i }));
    const labelInput = screen.getByLabelText('Node Label') as HTMLInputElement;
    expect(labelInput.value).toContain('External API');

    // Rename node and change subtitle in inspector
    await user.clear(labelInput);
    await user.type(labelInput, 'Stripe Billing');
    const subtitleInput = screen.getByLabelText('Subtitle / Tech Stack') as HTMLInputElement;
    await user.clear(subtitleInput);
    await user.type(subtitleInput, 'Webhook API');

    // Toggle direction LR -> TB (triggers Dagre auto-layout)
    await user.click(screen.getByRole('button', { name: /^LR$/i }));
    expect(screen.getByRole('button', { name: /^TB$/i })).toBeInTheDocument();

    // Copy Mermaid code to clipboard
    await user.click(screen.getByRole('button', { name: /Copy Mermaid/i }));
    expect(copySpy).toHaveBeenCalledWith(expect.stringContaining('flowchart TB'));
    expect(copySpy).toHaveBeenCalledWith(expect.stringContaining('Stripe Billing'));

    // Open directly in Mermaid Studio via cross-module bridge
    await user.click(screen.getByRole('button', { name: /Open in Mermaid/i }));
    expect(screen.getByRole('region', { name: 'Mermaid Live Studio' })).toBeInTheDocument();
    const mermaidEditor = screen.getByLabelText('Mermaid diagram source') as HTMLTextAreaElement;
    expect(mermaidEditor.value).toContain('Stripe Billing');
    await waitFor(() => {
      expect(screen.getByTestId('mermaid-svg-frame')).toBeInTheDocument();
    });
  });
});
