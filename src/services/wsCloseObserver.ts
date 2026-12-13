export interface CapturedWsCloseInfo {
  url: string;
  code: number;
  reason: string;
  wasClean: boolean;
  timestamp: number;
}

let lastWsClose: CapturedWsCloseInfo | null = null;
let installed = false;
const closeListeners = new Set<(info: CapturedWsCloseInfo) => void>();

/**
 * Installs a passive diagnostic wrapper around window.WebSocket so that any
 * close codes/reasons from Firebase AI Logic Live API WebSockets can be surfaced
 * on screen and in the console.
 */
export function installWsCloseObserver(): void {
  if (installed || typeof window === 'undefined' || typeof window.WebSocket === 'undefined') {
    return;
  }
  installed = true;

  const NativeWebSocket = window.WebSocket;

  const ObservedWebSocket = function (
    this: WebSocket,
    url: string | URL,
    protocols?: string | string[]
  ) {
    const ws =
      protocols !== undefined
        ? new NativeWebSocket(url, protocols)
        : new NativeWebSocket(url);

    const urlString = String(url);
    ws.addEventListener('close', (event) => {
      const info: CapturedWsCloseInfo = {
        url: urlString,
        code: event.code,
        reason: event.reason || '',
        wasClean: event.wasClean,
        timestamp: Date.now(),
      };
      lastWsClose = info;
      if (!event.wasClean || event.code >= 1002) {
        console.error(
          `[KhetSaathi WS Close] code=${event.code} reason="${info.reason}" wasClean=${event.wasClean}`
        );
      }
      closeListeners.forEach((cb) => cb(info));
    });

    ws.addEventListener('error', () => {
      console.error('[KhetSaathi WS Error] WebSocket error event emitted for', urlString);
    });

    return ws;
  } as unknown as typeof WebSocket;

  ObservedWebSocket.prototype = NativeWebSocket.prototype;
  Object.defineProperties(ObservedWebSocket, {
    CONNECTING: { value: NativeWebSocket.CONNECTING },
    OPEN: { value: NativeWebSocket.OPEN },
    CLOSING: { value: NativeWebSocket.CLOSING },
    CLOSED: { value: NativeWebSocket.CLOSED },
  });

  window.WebSocket = ObservedWebSocket;
}

export function getLastWsClose(): CapturedWsCloseInfo | null {
  return lastWsClose;
}

export function clearLastWsClose(): void {
  lastWsClose = null;
}

export function subscribeWsClose(cb: (info: CapturedWsCloseInfo) => void): () => void {
  closeListeners.add(cb);
  return () => {
    closeListeners.delete(cb);
  };
}
