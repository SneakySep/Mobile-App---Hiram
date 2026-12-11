/**
 * Thin fetch wrapper around the Hiram API.
 *
 * Responsibilities:
 *  - prefix every call with the resolved API base URL
 *  - attach `Authorization: Bearer <token>` via an injected getter, so this
 *    module never has to import the auth store (which would be a cycle)
 *  - unwrap the `{ data: ... }` envelope into a plain value
 *  - turn `{ error: { code, message, errors } }` into a typed ApiError
 *  - notify the app exactly once when the server says the token is dead
 */

import Constants from 'expo-constants';
import { Platform } from 'react-native';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  /** Per-field validation messages keyed by field name, when the server sent them. */
  readonly fields: Record<string, string>;

  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  /** Convenience for screens that want to show "field: message" inline. */
  get firstFieldMessage(): string | null {
    const values = Object.values(this.fields);
    return values.length > 0 ? values[0]! : null;
  }
}

type TokenGetter = () => string | null;

const DEV_API_PORT = '3000';
const REQUEST_TIMEOUT_MS = 15_000;

function withoutTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '');
}

function hostFromDevServerUrl(hostUri: string | null | undefined): string | null {
  if (!hostUri) return null;

  const authority = hostUri
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .split('/')[0] ?? '';
  if (authority === '') return null;

  const closeBracket = authority.indexOf(']');
  const host = authority.startsWith('[') && closeBracket > 0
    ? authority.slice(1, closeBracket)
    : authority.split(':')[0] ?? '';
  if (host === '') return null;

  // Android emulators reach the host machine through 10.0.2.2, not localhost.
  if (Platform.OS === 'android' && (host === 'localhost' || host === '127.0.0.1')) {
    return '10.0.2.2';
  }

  return host;
}

function bracketed(host: string): string {
  return host.includes(':') ? `[${host}]` : host;
}

/**
 * SDK 58 can expose the dev server through a manifest that no longer carries
 * `expoConfig.hostUri`. Try the known development host sources in order.
 */
function devServerHost(): string | null {
  const expoGoConfig = Constants.expoGoConfig as { debuggerHost?: string } | null;
  const candidates = [
    Constants.expoConfig?.hostUri,
    expoGoConfig?.debuggerHost,
    Constants.experienceUrl,
    Constants.linkingUri,
  ];

  for (const candidate of candidates) {
    const host = hostFromDevServerUrl(candidate);
    if (host) return host;
  }

  return null;
}

/**
 * Resolve the API base URL without forcing phone users to keep editing .env.
 *
 *  - EXPO_PUBLIC_API_URL always wins.
 *  - In development, derive the host from the Expo dev server. Expo Go on a
 *    phone gets the PC's LAN IP, and the browser gets its own hostname.
 *  - Production builds must provide EXPO_PUBLIC_API_URL.
 */
function resolveApiBaseUrl(): string {
  const configured = withoutTrailingSlashes((process.env.EXPO_PUBLIC_API_URL ?? '').trim());
  if (configured !== '') return configured;

  if (!__DEV__) return '';

  if (Platform.OS === 'web') {
    const hostname = (globalThis as { location?: { hostname?: string } }).location?.hostname;
    if (hostname) return `http://${bracketed(hostname)}:${DEV_API_PORT}/api`;
  }

  // In Expo Go, Metro's host is the PC's LAN IP. The Hiram API (Docker proxy
  // or PHP server) runs on the same machine at port 3000.
  const host = devServerHost();
  return host ? `http://${bracketed(host)}:${DEV_API_PORT}/api` : '';
}

let apiBaseUrl = resolveApiBaseUrl();
let getToken: TokenGetter = () => null;
let onUnauthorized: ((error: ApiError) => void) | null = null;
let unauthorizedInFlight = false;

export function configureApi(options: { baseUrl?: string; tokenGetter?: TokenGetter }): void {
  if (options.baseUrl !== undefined) {
    apiBaseUrl = options.baseUrl.replace(/\/+$/, '');
  }
  if (options.tokenGetter !== undefined) {
    getToken = options.tokenGetter;
  }
}

/**
 * Register the handler for a rejected/expired token. Fires once per burst so a
 * screen with four parallel queries does not sign the user out four times.
 */
export function setUnauthorizedHandler(handler: ((error: ApiError) => void) | null): void {
  onUnauthorized = handler;
  unauthorizedInFlight = false;
}

/**
 * Re-arm the forced-sign-out handler for a new session. Without this, a 401
 * after signing back in during the same app run would be ignored.
 */
export function resetUnauthorizedState(): void {
  unauthorizedInFlight = false;
}

export function getApiBaseUrl(): string {
  return apiBaseUrl;
}

function normalizeBaseUrl(): string {
  if (apiBaseUrl === '') {
    throw new ApiError(
      0,
      'not_configured',
      'The API URL is not configured. Set EXPO_PUBLIC_API_URL or run the app through the Expo dev server.',
    );
  }
  return apiBaseUrl;
}

function fieldMessages(errors: unknown): Record<string, string> {
  if (typeof errors !== 'object' || errors === null || Array.isArray(errors)) {
    return {};
  }

  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(errors as Record<string, unknown>)) {
    if (typeof value === 'string') {
      out[key] = value;
    } else if (Array.isArray(value) && typeof value[0] === 'string') {
      out[key] = value[0] as string;
    }
  }
  return out;
}

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export function buildQuery(params: QueryParams = {}): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }
    search.set(key, String(value));
  }

  const qs = search.toString();
  return qs === '' ? '' : `?${qs}`;
}

export type RequestBody = object | undefined;

async function request<T>(method: string, path: string, body?: RequestBody, query?: QueryParams): Promise<T> {
  const url = `${normalizeBaseUrl()}${path}${buildQuery(query)}`;
  const token = getToken();

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  // A fetch with no timeout can hang forever on a half-open connection, which
  // leaves every screen stuck on its skeleton. Abort after 15 seconds.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError(
        0,
        'timeout',
        'The server took too long to respond. Check your connection and try again.',
      );
    }

    throw new ApiError(
      0,
      'network_error',
      'Cannot reach the server. Check that the Hiram API is running (Docker or PHP) and that this device is on the same Wi-Fi as the server.',
    );
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  let payload: unknown = null;

  if (text !== '') {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string; errors?: unknown } } | null)?.error;
    const apiError = new ApiError(
      response.status,
      error?.code ?? 'request_failed',
      error?.message ?? `Request failed (${response.status}).`,
      fieldMessages(error?.errors),
    );

    if (response.status === 401 && !unauthorizedInFlight) {
      unauthorizedInFlight = true;
      onUnauthorized?.(apiError);
    }

    throw apiError;
  }

  const envelope = payload as { data?: T } | null;
  if (envelope === null) {
    throw new ApiError(response.status, 'bad_response', 'The server returned an unreadable response.');
  }

  return envelope.data as T;
}

export const api = {
  get: <T>(path: string, query?: QueryParams) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: RequestBody) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: RequestBody) => request<T>('PUT', path, body ?? {}),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
