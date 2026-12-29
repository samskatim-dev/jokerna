export interface ToastItem {
  id: number;
  text: string;
  kind: 'info' | 'good' | 'warn';
}

type Listener = (t: ToastItem) => void;

const listeners = new Set<Listener>();
let seq = 0;

export function onToast(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function toast(text: string, kind: ToastItem['kind'] = 'info'): void {
  seq += 1;
  const item: ToastItem = { id: seq, text, kind };
  listeners.forEach((fn) => fn(item));
}
