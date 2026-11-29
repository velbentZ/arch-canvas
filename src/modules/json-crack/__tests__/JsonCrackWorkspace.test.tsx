import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../../App';

describe('JsonCrackWorkspace integration', () => {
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

  it('renders the JSON/YAML editor, converts JSON to YAML, and handles syntax errors gracefully', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('region', { name: 'JSON / YAML Crack Studio' })).toBeInTheDocument();
    const editor = screen.getByLabelText('JSON or YAML source') as HTMLTextAreaElement;
    expect(editor.value).toContain('ArchCanvas Cloud');

    // Convert JSON to YAML
    await user.click(screen.getByRole('button', { name: /To YAML/i }));
    expect(editor.value).toContain('platform: ArchCanvas Cloud');
    expect(screen.getByRole('button', { name: /To JSON/i })).toBeInTheDocument();

    // Enter broken JSON syntax and confirm error banner renders
    await user.clear(editor);
    await user.type(editor, '{{"broken": ');
    expect(screen.getByRole('alert')).toHaveTextContent(/Syntax Error/i);
  });

  it('supports search match counting, layout direction toggle, and Kubernetes YAML preset', async () => {
    const user = userEvent.setup();
    render(<App />);

    const searchInput = screen.getByLabelText('Search JSON nodes');
    await user.type(searchInput, 'redis');
    expect(screen.getByText(/1\/\d+/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(searchInput).toHaveValue('');

    // Toggle layout direction LR -> TB
    const directionBtn = screen.getByRole('button', { name: /^LR$/i });
    await user.click(directionBtn);
    expect(screen.getByRole('button', { name: /^TB$/i })).toBeInTheDocument();

    // Load Kubernetes YAML sample
    await user.click(screen.getByRole('button', { name: /Kubernetes YAML/i }));
    const editor = screen.getByLabelText('JSON or YAML source') as HTMLTextAreaElement;
    expect(editor.value).toContain('kind: Deployment');

    // Collapse & Expand toolbar button toggle
    const collapseBtn = screen.getByRole('button', { name: /Collapse/i });
    await user.click(collapseBtn);
    expect(screen.getByRole('button', { name: /Expand/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Expand/i }));
    expect(screen.getByRole('button', { name: /Collapse/i })).toBeInTheDocument();
  });
});
