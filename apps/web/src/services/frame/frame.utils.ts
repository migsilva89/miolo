import { FRAME_MIN_MS } from './frame.constants';

export function frameLoop(draw: () => void): () => void {
  let frame = 0;
  let last = performance.now();

  const frameTick = (now: number) => {
    if (now - last >= FRAME_MIN_MS) {
      last = now;
      draw();
    }

    frame = requestAnimationFrame(frameTick);
  };

  draw();
  frame = requestAnimationFrame(frameTick);

  return () => cancelAnimationFrame(frame);
}
