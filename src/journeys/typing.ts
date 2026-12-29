const NOT_TYPED = ['radio', 'checkbox', 'range', 'button', 'color', 'file'];

/** Whether the keys belong to a box being typed in. Options, switches and sliders are inputs too, but nothing is typed in them. */
export const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && !NOT_TYPED.includes(target.type));
