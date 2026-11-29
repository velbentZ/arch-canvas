import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('ArchCanvas bootstrap', () => {
  it('renders application title', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'ArchCanvas' })).toBeInTheDocument();
  });
});
