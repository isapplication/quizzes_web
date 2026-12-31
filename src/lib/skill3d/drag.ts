/* Turning something in the picture with a finger or the mouse. */

/**
 * Tells how many pixels a finger went to the right while it is down on the picture. Only sideways: moving up and down still
 * scrolls the page, so the stage needs no {@code drags}. The listeners go away together with the canvas.
 */
export function followDrag(canvas: HTMLCanvasElement, onDrag: (pixels: number) => void, onEnd: () => void = () => {}): void {
  let lastX: number | null = null;
  canvas.addEventListener("pointerdown", ({ clientX, pointerId }) => {
    lastX = clientX;
    canvas.setPointerCapture(pointerId);
  });
  canvas.addEventListener("pointermove", ({ clientX }) => {
    if (lastX === null || clientX === lastX) return;
    onDrag(clientX - lastX);
    lastX = clientX;
  });
  for (const end of ["pointerup", "pointercancel"]) {
    canvas.addEventListener(end, () => {
      if (lastX === null) return;
      lastX = null;
      onEnd();
    });
  }
}
