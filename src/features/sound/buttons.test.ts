import { describe, expect, it } from 'vitest';
import { listenForButtonPresses } from './index';

/** A stand-in for the window and the element that was clicked, without a browser. */
function fakeWindow() {
  let handler: ((e: Event) => void) | null = null;
  return {
    target: {
      addEventListener: (_: string, h: (e: Event) => void) => { handler = h; },
      removeEventListener: () => { handler = null; },
    } as unknown as Window,
    click: (button: { main?: boolean } | null) => handler?.({
      target: { closest: () => (button ? { classList: { contains: (c: string) => c === 'button--main' && !!button.main } } : null) },
    } as unknown as Event),
  };
}

describe('APP-10.6 button presses', () => {
  it('APP-10.6 any button taps; APP-10.7 the main button boops; anything else stays silent', () => {
    const played: string[] = [];
    const win = fakeWindow();
    const stop = listenForButtonPresses(win.target, (name) => played.push(name));
    win.click({});
    win.click({ main: true });
    win.click(null);
    expect(played).toEqual(['tap', 'boop']);
    stop();
    win.click({});
    expect(played).toHaveLength(2);
  });
});
