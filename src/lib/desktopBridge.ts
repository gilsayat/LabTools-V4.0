interface WebView2BridgeApi {
  postMessage: (msg: string) => void;
  postMessageWithAdditionalObjects?: (msg: unknown, additionalObjects: unknown[]) => void;
  addEventListener: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
  removeEventListener: (type: 'message', listener: (ev: { data: unknown }) => void) => void;
}

function getWebView(): WebView2BridgeApi | null {
  const w = window as unknown as { chrome?: { webview?: WebView2BridgeApi } };
  return w.chrome?.webview ?? null;
}

export function isWebView2Host(): boolean {
  return Boolean(getWebView());
}

export function sendWindowCommand(cmd: 'drag' | 'minimize' | 'close'): void {
  const wv = getWebView();
  if (!wv) return;
  wv.postMessage(JSON.stringify({ type: 'window', cmd }));
}

export function sendAppReady(): void {
  const wv = getWebView();
  if (!wv) return;
  wv.postMessage(JSON.stringify({ type: 'appReady' }));
}

export function sendDroppedFiles(files: FileList | File[]): boolean {
  const wv = getWebView();
  if (!wv?.postMessageWithAdditionalObjects) return false;
  const arr = Array.from(files);
  if (arr.length === 0) return false;
  wv.postMessageWithAdditionalObjects({ type: 'droppedFiles' }, arr);
  return true;
}

type PendingCall = {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: number;
};

type EventHandler = (eventName: string, data: unknown) => void;

let nextRpcId = 1;
const pendingCalls = new Map<string, PendingCall>();
const eventListeners = new Set<EventHandler>();
let listenerAttached = false;

function ensureListener(): void {
  if (listenerAttached) return;
  const wv = getWebView();
  if (!wv) return;
  listenerAttached = true;

  wv.addEventListener('message', (ev) => {
    let msg: Record<string, unknown>;
    try {
      msg =
        typeof ev.data === 'string'
          ? (JSON.parse(ev.data) as Record<string, unknown>)
          : ((ev.data as Record<string, unknown>) ?? {});
    } catch {
      return;
    }

    if (msg.type === 'response' && typeof msg.id === 'string') {
      const entry = pendingCalls.get(msg.id);
      if (!entry) return;
      pendingCalls.delete(msg.id);
      window.clearTimeout(entry.timer);
      if (msg.ok === false) {
        entry.reject(new Error(String(msg.error || 'Native operation failed')));
      } else {
        entry.resolve(msg.data);
      }
      return;
    }

    if (msg.type === 'event' && typeof msg.event === 'string') {
      for (const fn of eventListeners) {
        try {
          fn(msg.event, msg.data);
        } catch {
          // ignore listener errors
        }
      }
    }
  });
}

export function invokeNative<T = unknown>(
  action: string,
  payload?: unknown,
  timeoutMs = 120000
): Promise<T> {
  const wv = getWebView();
  if (!wv) {
    return Promise.reject(new Error('Not running inside WebView2 desktop host'));
  }
  ensureListener();

  const id = `rpc_${Date.now()}_${nextRpcId++}`;
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      pendingCalls.delete(id);
      reject(new Error(`Native call timed out: ${action}`));
    }, timeoutMs);

    pendingCalls.set(id, {
      resolve: resolve as (value: unknown) => void,
      reject,
      timer,
    });

    try {
      wv.postMessage(
        JSON.stringify({
          type: 'rpc',
          id,
          action,
          payload: payload ?? null,
        })
      );
    } catch (err) {
      pendingCalls.delete(id);
      window.clearTimeout(timer);
      reject(
        err instanceof Error
          ? err
          : new Error(`Failed to send native message for action: ${action}`)
      );
    }
  });
}

export function onNativeEvent(handler: EventHandler): () => void {
  ensureListener();
  eventListeners.add(handler);
  return () => {
    eventListeners.delete(handler);
  };
}
