/** A megadott vezérlők közötti fókuszléptetés, rejtett elemek kihagyásával. */
export function isFocusableControl(node) {
  if (!node || node.disabled || node.hidden || node.tabIndex < 0 ||
      node.closest?.('[hidden],[inert],[aria-hidden="true"]') ||
      node.getAttribute?.('aria-disabled') === 'true') return false;
  if (typeof node.getClientRects === 'function' && !node.getClientRects().length) return false;
  if (typeof getComputedStyle === 'function' && node.nodeType === 1 && getComputedStyle(node).visibility !== 'visible') return false;
  return true;
}
export function trapTab(event, controls) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  const available = [...new Set(controls)].filter(isFocusableControl);
  if (!available.length) { event.preventDefault(); return; }
  event.preventDefault();
  const current = available.indexOf(document.activeElement);
  const next = current < 0 ? (event.shiftKey ? available.length - 1 : 0)
    : (current + (event.shiftKey ? -1 : 1) + available.length) % available.length;
  available[next].focus();
}
