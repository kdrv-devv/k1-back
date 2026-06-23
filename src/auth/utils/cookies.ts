export const REFRESH_COOKIE_NAME = 'k1_refresh_token';
const THIRTY_DAYS_IN_SECONDS = 60 * 60 * 24 * 30;

function serializeCookie(
  name: string,
  value: string,
  options: {
    maxAge?: number;
    httpOnly?: boolean;
    sameSite?: 'lax' | 'strict' | 'none';
    secure?: boolean;
    path?: string;
  } = {},
) {
  const attributes = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path ?? '/'}`,
  ];

  if (typeof options.maxAge === 'number') {
    attributes.push(`Max-Age=${Math.floor(options.maxAge)}`);
  }

  if (options.httpOnly ?? true) {
    attributes.push('HttpOnly');
  }

  attributes.push(`SameSite=${options.sameSite ?? 'lax'}`);

  if (options.secure) {
    attributes.push('Secure');
  }

  return attributes.join('; ');
}

export function buildRefreshCookie(value: string) {
  return serializeCookie(REFRESH_COOKIE_NAME, value, {
    maxAge: THIRTY_DAYS_IN_SECONDS,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

export function clearRefreshCookie() {
  return serializeCookie(REFRESH_COOKIE_NAME, '', {
    maxAge: 0,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
}

export function readRefreshCookie(cookieHeader?: string) {
  if (!cookieHeader) {
    return '';
  }

  const entry = cookieHeader
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${REFRESH_COOKIE_NAME}=`));

  if (!entry) {
    return '';
  }

  return decodeURIComponent(entry.slice(REFRESH_COOKIE_NAME.length + 1));
}
