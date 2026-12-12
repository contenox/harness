import i18n from '../i18n';

function resolveApiOrigin(): string {
  const explicit = import.meta.env.VITE_API_BASE_URL;
  if (explicit !== undefined && explicit !== '') {
    return explicit;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:32123';
}

const API_BASE_URL = resolveApiOrigin();
const envTimeout = import.meta.env.VITE_API_TIMEOUT;
const parsedTimeout = envTimeout ? parseInt(envTimeout, 10) : NaN;
const API_TIMEOUT = !isNaN(parsedTimeout) ? parsedTimeout : 100000;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function describeRequestError(error: unknown): string {
  if (error instanceof ApiError && error.status > 0) {
    return error.message ? `HTTP ${error.status} · ${error.message}` : `HTTP ${error.status}`;
  }
  return error instanceof Error ? error.message : String(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export type ApiFetchOptions = RequestInit & {
  timeoutMs?: number | null;
  responseType?: 'json' | 'none';
};

export async function apiFetch<T>(url: string, options?: ApiFetchOptions): Promise<T> {
  const { responseType, timeoutMs = API_TIMEOUT, ...init } = options ?? {};
  const externalSignal = init.signal;
  const controller = new AbortController();

  let timedOut = false;
  const timeoutId =
    timeoutMs !== null
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const headers = new Headers(init.headers);
    const isFormData = init.body instanceof FormData;

    if (!isFormData && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    headers.set('Accept-Language', i18n.language);

    const response = await fetch(new URL(url, API_BASE_URL).toString(), {
      credentials: 'same-origin',
      ...init,
      headers,
      signal: controller.signal,
    });
    if (!response.ok) {
      let errorMessage = response.statusText || i18n.t('errors.unknown');
      let errorDetails = null;
      const contentType = response.headers.get('Content-Type');

      try {
        const text = await response.text();
        errorMessage = text || errorMessage;
        if (text && contentType?.includes('json')) {
          const errorBody: unknown = JSON.parse(text);
          const apiError = isRecord(errorBody) ? errorBody.error : undefined;

          if (isRecord(apiError)) {
            if (typeof apiError.message === 'string') errorMessage = apiError.message;
            errorDetails = {
              type: apiError.type,
              code: apiError.code,
              param: apiError.param,
              raw: errorBody,
            };
          } else {
            if (isRecord(errorBody) && typeof errorBody.message === 'string') {
              errorMessage =
                errorBody.code === 'aws_credentials_expired'
                  ? i18n.t('errors.awsCredentialsExpired')
                  : errorBody.message;
            } else if (typeof apiError === 'string') {
              errorMessage = apiError;
            }
            errorDetails = { raw: errorBody };
          }
        }
      } catch {
        // Keep the HTTP reason or the raw text if reading or decoding the error body failed.
      }

      throw new ApiError(errorMessage, response.status, errorDetails ?? undefined);
    }

    if (responseType === 'none') {
      await response.body?.cancel();
      return undefined as T;
    }
    try {
      return await response.json();
    } catch (error) {
      throw new ApiError(i18n.t('errors.invalidResponse'), response.status, { cause: error });
    }
  } catch (error) {
    if (
      controller.signal.aborted ||
      (error instanceof DOMException && error.name === 'AbortError')
    ) {
      throw new ApiError(timedOut ? i18n.t('errors.timeout') : i18n.t('errors.cancelled'), 0);
    }
    if (error instanceof ApiError) throw error;

    if (error instanceof Error) {
      throw new ApiError(error.message, 0);
    }

    throw new ApiError(i18n.t('errors.unknown'), 0);
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

export async function apiFetchBinary(url: string, init?: RequestInit): Promise<ArrayBuffer> {
  const externalSignal = init?.signal ?? null;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  try {
    const headers = new Headers(init?.headers);
    headers.set('Accept-Language', i18n.language);
    const response = await fetch(new URL(url, API_BASE_URL).toString(), {
      ...init,
      credentials: 'same-origin',
      headers,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!response.ok) {
      let errorMessage = i18n.t('errors.unknown');
      try {
        errorMessage = await response.text();
      } catch {
        errorMessage = response.statusText || errorMessage;
      }
      throw new ApiError(errorMessage, response.status);
    }
    return await response.arrayBuffer();
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(i18n.t('errors.timeout'), 0);
    }
    if (error instanceof Error) {
      throw new ApiError(error.message, 0);
    }
    throw new ApiError(i18n.t('errors.unknown'), 0);
  }
}
