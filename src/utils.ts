export function escapeHtml(str: string | undefined): string {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

export function debounce<T extends (...args: Parameters<T>) => void>(fn: T, delay = 300): T {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return ((...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  }) as T;
}

export function formatError(context: string | undefined, err: unknown): string {
  try {
    const errStr = typeof err === 'string' ? err : JSON.stringify(err);
    const parsed = JSON.parse(errStr);
    return `${context ? context + '：' : ''}${parsed.message || errStr}`;
  } catch {
    return `${context ? context + '：' : ''}${typeof err === 'string' ? err : String(err)}`;
  }
}

export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}