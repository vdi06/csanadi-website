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

/** A gyűrű/rács vizuális sorrendjében léptet; az aktiválás Enter/Space marad. */
export function moveGroupFocus(event, controls, active=document.activeElement) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return false;
  const available=[...new Set(controls)].filter(isFocusableControl);
  const i=available.indexOf(active);
  if(i<0) return false;
  const next=event.key==='Home'?0:event.key==='End'?available.length-1:
    (i+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+available.length)%available.length;
  event.preventDefault();available[next].focus();return true;
}
