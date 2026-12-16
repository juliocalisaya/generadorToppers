import type { TopperParams } from './types';

export interface SharedDesignPayload {
  v: 1;
  params: TopperParams;
  fontId: string;
  textColor: string;
  fondoColor: string;
}

function utf8ToBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeDesignToUrl(payload: SharedDesignPayload): string {
  const encoded = utf8ToBase64Url(JSON.stringify(payload));
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('d', encoded);
  return url.toString();
}

export function decodeDesignFromUrl(
  search: string,
  defaultParams: TopperParams,
  validFontIds: Set<string>
): {
  params: TopperParams;
  fontId: string;
  textColor: string;
  fondoColor: string;
  customFontMissing: boolean;
} | null {
  try {
    const sp = new URLSearchParams(search);
    const raw = sp.get('d');
    if (!raw) return null;

    const parsed = JSON.parse(base64UrlToUtf8(raw)) as Partial<SharedDesignPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.params) return null;

    const mergedParams: TopperParams = {
      ...defaultParams,
      ...parsed.params,
    };

    const requestedFont = typeof parsed.fontId === 'string' ? parsed.fontId : 'pacifico';
    const fontExists = validFontIds.has(requestedFont);

    return {
      params: mergedParams,
      fontId: fontExists ? requestedFont : 'pacifico',
      textColor:
        typeof parsed.textColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.textColor)
          ? parsed.textColor
          : '#f59e0b',
      fondoColor:
        typeof parsed.fondoColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.fondoColor)
          ? parsed.fondoColor
          : '#27272a',
      customFontMissing: !fontExists,
    };
  } catch {
    return null;
  }
}
