export function printReceipt(element) {
  if (!element || typeof window === 'undefined') return;
  const root = document.getElementById('print-root');
  if (!root) return;
  const clone = element.cloneNode(true);
  clone.classList.remove('print-only');
  clone.style.setProperty('display', 'block', 'important');
  root.innerHTML = '';
  root.append(clone);
  window.print();
  setTimeout(() => {
    root.innerHTML = '';
  }, 800);
}
