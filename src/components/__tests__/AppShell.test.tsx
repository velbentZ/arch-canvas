import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../App';

describe('AppShell workbench interactions', () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<meta name="color-scheme" content="light dark">';
  });

  it('switches cleanly between all four workbench modes', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('region', { name: 'JSON / YAML Crack Studio' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Mermaid/i }));
    expect(screen.getByRole('region', { name: 'Mermaid Live Studio' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Flow/i }));
    expect(screen.getByRole('region', { name: 'Visual Architecture Flow Canvas' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /AI Architect/i }));
    expect(screen.getByRole('region', { name: 'AI & Offline Heuristic Architect' })).toBeInTheDocument();
  });

  it('opens the native Project settings dialog, updates theme, and renames project', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Project/i }));
    expect(screen.getByRole('heading', { name: /Project & Workbench Settings/i })).toBeInTheDocument();

    const nameInput = screen.getByLabelText(/Project Name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Distributed Billing Mesh');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByRole('button', { name: 'Distributed Billing Mesh' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Always dark/i }));
    expect(document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')?.content).toBe('dark');
  });
});
