/* Dragging the photographs sideways moves the film. */
export function createGalleryControls({ viewport, reduced, getState, seek, startPhotoPress }) {
  let drag = null;
  let suppressClick = false;

  function endDrag() {
    if (!drag) return;
    const id = drag.id;
    suppressClick = drag.active;
    drag = null;
    viewport.classList.remove('is-dragging');
    if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
  }
  viewport.addEventListener('dragstart', event => event.preventDefault());
  viewport.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    suppressClick = false;
    if (startPhotoPress(event)) return;
    if (!event.isPrimary) return;
    const state = getState();
    if (event.pointerType === 'touch' && !state.pinned) return;
    drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
      position: state.x, active: false };
    if (event.pointerType === 'mouse') viewport.setPointerCapture(event.pointerId);
  });
  viewport.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      if (event.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) return endDrag();
      drag.active = true;
      viewport.setPointerCapture(event.pointerId);
      viewport.classList.add('is-dragging');
    }
    if (event.cancelable) event.preventDefault();
    seek(drag.position - dx);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => viewport.addEventListener(type, event => {
    if (drag?.id === event.pointerId) endDrag();
  }));
  viewport.addEventListener('click', event => {
    if (!suppressClick) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
  }, true);
  ['blur', 'resize', 'pagehide'].forEach(type => window.addEventListener(type, endDrag));
  window.addEventListener('wheel', endDrag, { passive: true });
  reduced.addEventListener('change', endDrag);
}
