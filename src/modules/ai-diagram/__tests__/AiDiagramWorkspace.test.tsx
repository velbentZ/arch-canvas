import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';
import * as exportUtils from '../../../core/exportUtils';
import * as mermaidRenderer from '../../mermaid-studio/renderer';
import * as aiClient from '../client';

describe('AiDiagramWorkspace integration', () => {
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

  it('parses engineering samples offline, copies Mermaid, and bridges to Mermaid Studio and Flow Canvas', async () => {
    const renderSpy = vi.spyOn(mermaidRenderer, 'renderMermaidDiagram').mockResolvedValue({
      ok: true,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 80"><text>AI Preview</text></svg>',
      diagramType: 'flowchart',
    });
    const copySpy = vi.spyOn(exportUtils, 'copyTextToClipboard').mockResolvedValue(true);
    spies.push(renderSpy, copySpy);

    const user = userEvent.setup();
    render(<App />);

    // Open AI Architect mode
    await user.click(screen.getByRole('button', { name: /AI Architect/i }));
    expect(screen.getByRole('region', { name: 'AI & Offline Heuristic Architect' })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('ai-mermaid-svg-frame')).toBeInTheDocument();
    });

    // Switch to TypeScript order domain sample
    await user.click(screen.getByRole('button', { name: /TypeScript order domain/i }));
    await user.click(screen.getByRole('tab', { name: /Mermaid Code/i }));
    expect(screen.getByTestId('ai-mermaid-code')).toHaveTextContent('classDiagram');
    expect(screen.getByTestId('ai-mermaid-code')).toHaveTextContent('class Order');

    // Inspect Components tab
    await user.click(screen.getByRole('tab', { name: /Components/i }));
    expect(screen.getByText(/Inferred Nodes/i)).toBeInTheDocument();

    // Copy Mermaid code
    await user.click(screen.getByRole('button', { name: /Copy Mermaid/i }));
    expect(copySpy).toHaveBeenCalledWith(expect.stringContaining('classDiagram'));

    // Bridge to Mermaid Studio
    await user.click(screen.getByRole('button', { name: /Open in Mermaid Studio/i }));
    expect(screen.getByRole('region', { name: 'Mermaid Live Studio' })).toBeInTheDocument();
    const mermaidEditor = screen.getByLabelText('Mermaid diagram source') as HTMLTextAreaElement;
    expect(mermaidEditor.value).toContain('classDiagram');

    // Return to AI Architect, parse custom arrow flow, and bridge to Flow Canvas
    await user.click(screen.getByRole('button', { name: /AI Architect/i }));
    const input = screen.getByLabelText(/Architecture Spec, TS Types, or Dir Tree/i);
    await user.clear(input);
    await user.type(input, 'Mobile Client -> Edge Gateway -> Billing Service -> Postgres DB');
    await user.click(screen.getByRole('button', { name: /Parse Offline Diagram/i }));

    await user.click(screen.getByRole('button', { name: /Open in Flow Canvas/i }));
    expect(screen.getByRole('region', { name: 'Visual Architecture Flow Canvas' })).toBeInTheDocument();
    expect(screen.getByText('Billing Service')).toBeInTheDocument();
  });

  it('configures local OpenAI API in localStorage, handles errors, and supports offline fallback', async () => {
    const renderSpy = vi.spyOn(mermaidRenderer, 'renderMermaidDiagram').mockResolvedValue({
      ok: true,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 80"><text>OpenAI Preview</text></svg>',
      diagramType: 'flowchart',
    });
    const openAiSpy = vi
      .spyOn(aiClient, 'generateDiagramWithOpenAi')
      .mockRejectedValueOnce(new Error('AI endpoint returned HTTP 401: Invalid API key'))
      .mockResolvedValueOnce({
        source: 'openai',
        detectedKind: 'ai-generated',
        title: 'Zero-Trust Mesh',
        summary: '2 components and 1 connection.',
        mermaidCode: 'flowchart LR\n    A["Edge Proxy"] --> B["Core API"]',
        nodes: [
          {
            id: 'a',
            type: 'archNode',
            position: { x: 40, y: 40 },
            data: { label: 'Edge Proxy', kind: 'gateway' },
          },
          {
            id: 'b',
            type: 'archNode',
            position: { x: 320, y: 40 },
            data: { label: 'Core API', kind: 'service' },
          },
        ],
        edges: [{ id: 'e1', source: 'a', target: 'b', label: 'mTLS' }],
        warnings: [],
      });
    spies.push(renderSpy, openAiSpy);

    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /AI Architect/i }));
    await user.click(screen.getByRole('button', { name: /Local OpenAI API/i }));

    // Config details auto-opens when key is missing; apply Ollama preset then switch back to OpenAI + key
    await user.click(screen.getByRole('button', { name: 'Ollama Local' }));
    const baseUrlInput = screen.getByLabelText('API Base URL') as HTMLInputElement;
    expect(baseUrlInput.value).toBe('http://localhost:11434/v1');

    await user.click(screen.getByRole('button', { name: 'OpenAI' }));
    const apiKeyInput = screen.getByLabelText(/^API Key/i) as HTMLInputElement;
    await user.type(apiKeyInput, 'sk-test-local-only');
    expect(apiKeyInput.type).toBe('password');

    // Toggle API key visibility
    const showKeyBtn = screen.getByRole('button', { name: 'Show API key' });
    await user.click(showKeyBtn);
    expect(apiKeyInput.type).toBe('text');
    expect(localStorage.getItem(aiClient.AI_CONFIG_STORAGE_KEY)).toContain('sk-test-local-only');

    // First API call fails -> shows alert & offline fallback button
    await user.click(screen.getByRole('button', { name: /Generate with AI/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/HTTP 401/i);
    });

    // Click offline fallback
    await user.click(screen.getByRole('button', { name: /Fallback to Offline Heuristic/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    // Second API call succeeds
    await user.click(screen.getByRole('button', { name: /Generate with AI/i }));
    await waitFor(() => {
      expect(screen.getByText('Zero-Trust Mesh')).toBeInTheDocument();
    });
    expect(screen.getByText('OpenAI API')).toBeInTheDocument();

    // Clear saved API key
    await user.click(screen.getByRole('button', { name: /Clear key/i }));
    expect(apiKeyInput.value).toBe('');
    expect(localStorage.getItem(aiClient.AI_CONFIG_STORAGE_KEY)).not.toContain('sk-test-local-only');
  });
});
