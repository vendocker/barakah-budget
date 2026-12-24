// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Sheet } from './sheet';

// jsdom has no modal dialogs yet. The browser does the focus trap and turns Escape into a close.
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
    this.querySelector<HTMLElement>('button')?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(cleanup);

function open(onClose = vi.fn()) {
  const { unmount } = render(
    <Sheet labelledBy="title" onClose={onClose}>
      <h2 id="title">Before you buy</h2>
      <button type="button">Yes</button>
    </Sheet>,
  );
  return { onClose, unmount, dialog: screen.getByRole<HTMLDialogElement>('dialog') };
}
/** What the browser does on Escape. */
function escape(dialog: HTMLDialogElement) {
  dialog.open = false;
  fireEvent(dialog, new Event('close'));
}

test('is a named modal dialog that takes the focus', () => {
  const { dialog } = open();
  expect(screen.getByRole('dialog', { name: 'Before you buy' })).toBe(dialog);
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Yes' }));
});

test('Escape asks to close, and it stays open until its owner takes it away', () => {
  const { dialog, onClose, unmount } = open();
  escape(dialog);
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(dialog.open).toBe(true);
  unmount();
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the page behind does not scroll while it is open', () => {
  const { unmount } = open();
  expect(document.body.style.overflow).toBe('hidden');
  unmount();
  expect(document.body.style.overflow).toBe('');
});
