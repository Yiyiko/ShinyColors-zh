export interface DragHandleOptions {
  host: HTMLElement;
  handle: HTMLElement;
  /** Optional shared position box so re-renders preserve the dragged location. */
  positionRef?: { left: number; top: number } | null;
  onPositionChange?: (pos: { left: number; top: number }) => void;
}

/**
 * Makes a fixed-position Shadow DOM host element smoothly draggable via pointer events
 * (supports desktop mouse and mobile touch) while clamping inside the current viewport.
 */
export function attachPanelDrag({
  host,
  handle,
  positionRef,
  onPositionChange,
}: DragHandleOptions): () => void {
  if (positionRef) {
    host.style.left = `${positionRef.left}px`;
    host.style.top = `${positionRef.top}px`;
    host.style.right = 'auto';
    host.style.bottom = 'auto';
    host.style.transform = 'none';
  }

  let dragging = false;
  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let originLeft = 0;
  let originTop = 0;

  const clampPos = (left: number, top: number): { left: number; top: number } => {
    const rect = host.getBoundingClientRect();
    const w = rect.width || 360;
    const h = rect.height || 200;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const minLeft = Math.min(8, vw - 80);
    const maxLeft = Math.max(minLeft, vw - Math.min(w, vw - 16) - 8);
    const maxTop = Math.max(8, vh - Math.min(h, 80) - 8);
    return {
      left: Math.round(Math.max(8, Math.min(maxLeft, left))),
      top: Math.round(Math.max(8, Math.min(maxTop, top))),
    };
  };

  const onPointerDown = (ev: PointerEvent) => {
    const target = ev.target as HTMLElement | null;
    if (target?.closest('button, input, select, textarea, a')) return;
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;

    const rect = host.getBoundingClientRect();
    originLeft = rect.left;
    originTop = rect.top;
    startX = ev.clientX;
    startY = ev.clientY;
    dragging = true;
    pointerId = ev.pointerId;

    host.style.left = `${originLeft}px`;
    host.style.top = `${originTop}px`;
    host.style.right = 'auto';
    host.style.bottom = 'auto';
    host.style.transform = 'none';
    handle.style.cursor = 'grabbing';

    try {
      handle.setPointerCapture(ev.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable
    }
    ev.preventDefault();
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (!dragging || (pointerId !== null && ev.pointerId !== pointerId)) return;
    const next = clampPos(originLeft + (ev.clientX - startX), originTop + (ev.clientY - startY));
    host.style.left = `${next.left}px`;
    host.style.top = `${next.top}px`;
    onPositionChange?.(next);
  };

  const finishDrag = (ev: PointerEvent) => {
    if (!dragging || (pointerId !== null && ev.pointerId !== pointerId)) return;
    dragging = false;
    pointerId = null;
    handle.style.cursor = 'grab';
    try {
      handle.releasePointerCapture(ev.pointerId);
    } catch {
      // Ignore
    }
  };

  handle.style.cursor = 'grab';
  handle.style.touchAction = 'none';
  handle.style.userSelect = 'none';

  handle.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', finishDrag);
  window.addEventListener('pointercancel', finishDrag);

  return () => {
    handle.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', finishDrag);
    window.removeEventListener('pointercancel', finishDrag);
  };
}
