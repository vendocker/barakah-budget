// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Switch } from './switch';

afterEach(cleanup);

test('is a switch that says whether it is on, and asks for the opposite when pressed', () => {
  const onCheckedChange = vi.fn();
  const { rerender } = render(
    <Switch aria-label="Every day" checked={false} onCheckedChange={onCheckedChange} />,
  );
  const control = () => screen.getByRole('switch', { name: 'Every day' });
  expect(control().getAttribute('aria-checked')).toBe('false');
  expect(control().getAttribute('type')).toBe('button');
  fireEvent.click(control());
  expect(onCheckedChange).toHaveBeenLastCalledWith(true);
  // Its owner decides: it does not switch by itself.
  expect(control().getAttribute('aria-checked')).toBe('false');

  rerender(<Switch aria-label="Every day" checked onCheckedChange={onCheckedChange} />);
  expect(control().getAttribute('aria-checked')).toBe('true');
  fireEvent.click(control());
  expect(onCheckedChange).toHaveBeenLastCalledWith(false);
});

test('does nothing while disabled', () => {
  const onCheckedChange = vi.fn();
  render(<Switch aria-label="Push" checked disabled onCheckedChange={onCheckedChange} />);
  fireEvent.click(screen.getByRole('switch'));
  expect(onCheckedChange).not.toHaveBeenCalled();
});

test('has the canvas size, 52 by 32, with the primary colour when on', () => {
  render(<Switch aria-label="On" checked onCheckedChange={() => {}} />);
  expect(screen.getByRole('switch').className.split(' ')).toEqual(
    expect.arrayContaining(['h-8', 'w-13', 'bg-primary', 'justify-end']),
  );
});
