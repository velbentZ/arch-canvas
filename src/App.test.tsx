import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('ArchCanvas App', () => {
  it('renders the ArchCanvas workbench shell', () => {
    render(<App />);
    expect(screen.getByText('ArchCanvas')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Workbench modes' })).toBeInTheDocument();
  });
});
