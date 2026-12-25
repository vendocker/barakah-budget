/** jsdom has no modal dialogs yet. Closing one gives the focus back, as browsers do. */
export function mockDialogs(): void {
  const before = new WeakMap<HTMLDialogElement, Element | null>();
  HTMLDialogElement.prototype.showModal = function () {
    before.set(this, document.activeElement);
    this.open = true;
    this.querySelector<HTMLElement>('input, button')?.focus();
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    const element = before.get(this);
    if (element instanceof HTMLElement) element.focus();
  };
}
