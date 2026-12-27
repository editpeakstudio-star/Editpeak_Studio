/**
 * Client-side browser lock helper.
 *
 * IMPORTANT: This is NOT server-side authentication and contains NO hardcoded password.
 * It stores only a salted SHA-256 digest in browser LocalStorage when the owner chooses
 * to set a local convenience lock on this device.
 */

const LOCAL_LOCK_KEY = 'editpeak_admin_local_lock_v1';

interface StoredLock {
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeHash(passphrase: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const payload = encoder.encode(`${saltHex}:${passphrase}`);
  const digest = await window.crypto.subtle.digest('SHA-256', payload);
  return bytesToHex(new Uint8Array(digest));
}

export function hasLocalLock(): boolean {
  try {
    const raw = window.localStorage.getItem(LOCAL_LOCK_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredLock>;
    return typeof parsed.saltHex === 'string' && typeof parsed.hashHex === 'string';
  } catch {
    return false;
  }
}

export async function setLocalLock(passphrase: string): Promise<void> {
  const saltBytes = new Uint8Array(16);
  window.crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const hashHex = await computeHash(passphrase, saltHex);

  const record: StoredLock = {
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  };

  window.localStorage.setItem(LOCAL_LOCK_KEY, JSON.stringify(record));
}

export async function verifyLocalLock(passphrase: string): Promise<boolean> {
  try {
    const raw = window.localStorage.getItem(LOCAL_LOCK_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StoredLock>;
    if (typeof parsed.saltHex !== 'string' || typeof parsed.hashHex !== 'string') {
      return false;
    }
    const candidate = await computeHash(passphrase, parsed.saltHex);
    return candidate === parsed.hashHex;
  } catch {
    return false;
  }
}

export function clearLocalLock(): void {
  try {
    window.localStorage.removeItem(LOCAL_LOCK_KEY);
  } catch {
    // Ignore storage errors
  }
}
