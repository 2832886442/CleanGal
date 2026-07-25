export function debounce<T extends (...args: unknown[]) => void>(fn: T, delay = 300): T {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return ((...args: unknown[]) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  }) as T;
}

export function showToast(type: 'success' | 'error' | 'warning' | 'info', message: string, duration = 3500): void {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  const icons: Record<string, string> = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span class="toast-msg">${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

export function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

export function setLoading(operation: string | null): void {
  const loader = document.getElementById('global-loader');
  if (!loader) return;
  if (operation) {
    loader.style.display = 'flex';
    const loaderText = document.getElementById('loader-text');
    if (loaderText) loaderText.textContent = operation;
  } else {
    loader.style.display = 'none';
  }
}

export function formatError(context: string, err: string): string {
  try {
    const parsed = JSON.parse(err);
    return `${context}失败：${parsed.message || err}`;
  } catch {
    return `${context}失败：${err}`;
  }
}