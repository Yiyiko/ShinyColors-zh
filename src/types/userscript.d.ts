export {};

declare global {
  function GM_registerMenuCommand(
    name: string,
    onClick: () => void,
    accessKey?: string,
  ): string | number | void;

  interface GMXmlHttpRequestDetails {
    method: 'GET' | 'POST' | 'PUT' | 'HEAD';
    url: string;
    headers?: Record<string, string>;
    data?: string | Blob | ArrayBuffer;
    anonymous?: boolean;
    timeout?: number;
    responseType?: 'text' | 'json' | 'arraybuffer' | 'blob';
    onload?: (response: {
      status: number;
      statusText: string;
      responseText: string;
      response: unknown;
      responseHeaders?: string;
    }) => void;
    onerror?: (error: unknown) => void;
    ontimeout?: () => void;
    onabort?: () => void;
  }

  function GM_xmlhttpRequest(details: GMXmlHttpRequestDetails): { abort?: () => void } | void;

  function GM_getValue<T = unknown>(key: string, defaultValue?: T): T;
  function GM_setValue(key: string, value: unknown): void;
  function GM_deleteValue(key: string): void;
  function GM_addValueChangeListener(
    key: string,
    callback: (name: string, oldValue: unknown, newValue: unknown, remote: boolean) => void,
  ): string | number;
  function GM_removeValueChangeListener(listenerId: string | number): void;

  const unsafeWindow: Window & typeof globalThis;
}
