import type { Device } from '../input';

// A mouse-compatible event on a phone can change the last input source.
// The words follow the visible controls. A paired pad keeps its own prompts.
export function hintDevice(device: Device, root: HTMLElement): Device {
  return device === 'kbm' && (root.classList.contains('portrait') || root.classList.contains('landscape')) ? 'touch' : device;
}
