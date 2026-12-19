import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import SafeBoundary from '../src/components/SafeBoundary';

function Boom(): never {
  throw new Error('boom');
}

describe('SafeBoundary', () => {
  it('shows nothing (or the fallback) when a child throws, and leaves siblings alone', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(createElement('div', null, createElement(SafeBoundary, null, createElement(Boom)), createElement('p', null, 'still here')));
    expect(screen.getByText('still here')).toBeTruthy();
    expect(container.querySelectorAll('p').length).toBe(1);
    render(createElement(SafeBoundary, { fallback: createElement('span', null, 'Sorry'), children: createElement(Boom) }));
    expect(screen.getByText('Sorry')).toBeTruthy();
  });

  it('renders children when nothing throws', () => {
    render(createElement(SafeBoundary, null, createElement('b', null, 'fine')));
    expect(screen.getByText('fine')).toBeTruthy();
  });
});
