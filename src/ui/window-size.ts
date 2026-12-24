// The window's size, for what is laid on the picture each frame. Asking the browser (`innerWidth`) makes it bring
// the whole page's styles and layout up to date there and then, in the middle of the frame, whenever anything was
// written before; and it was asked in half a dozen places a frame. Here it is asked when the window changes.

// (in a test there is no page, only what stands in for one: asked each time)
const page = typeof document !== 'undefined' && 'defaultView' in document && typeof addEventListener === 'function';
let w = 0;
let h = 0;
const read = (): void => {
  w = innerWidth;
  h = innerHeight;
};
if (page) {
  read();
  addEventListener('resize', read, { capture: true });
  addEventListener('orientationchange', () => setTimeout(read, 240));
}

export const windowWidth = (): number => (page ? w : innerWidth);
export const windowHeight = (): number => (page ? h : innerHeight);
