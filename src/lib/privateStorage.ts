// Keep synchronous writes at pagehide. The extension unlocks the device key before creating stores.
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { idbGet, idbKeys, idbSet } from './idb';

const PREFIX = 'perch:v1:';
const KEY = 'perch:device-key';
const utf8 = new TextEncoder();
let device: Uint8Array | undefined;

function encode(bytes: Uint8Array) {
  let result = '';
  for (let i = 0; i < bytes.length; i += 8192)
    result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(result);
}
const decode = (data: string) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0));

function seal(key: Uint8Array, name: string, text: string) {
  const nonce = crypto.getRandomValues(new Uint8Array(24));
  const body = xchacha20poly1305(key, nonce, utf8.encode(name)).encrypt(utf8.encode(text));
  const buf = new Uint8Array(nonce.length + body.length);
  buf.set(nonce);
  buf.set(body, nonce.length);
  return encode(buf);
}
function unseal(key: Uint8Array, name: string, text: string) {
  const buf = decode(text);
  return new TextDecoder().decode(
    xchacha20poly1305(key, buf.subarray(0, 24), utf8.encode(name)).decrypt(buf.subarray(24)),
  );
}

const privateKey = (name: string) =>
  /^(?:lifetab:(?:data$|projects$|cloud-base:|custom:|rss:|hot:custom-)|ics:|snapshot:)/.test(name);
export function protect(name: string, text: string) {
  return device && privateKey(name) ? PREFIX + seal(device, name, text) : text;
}
export function reveal(name: string, text: string) {
  if (!text.startsWith(PREFIX)) return text;
  if (!device) throw new Error('Device storage unavailable');
  return unseal(device, name, text.slice(PREFIX.length));
}

interface KeyRecord {
  wrapping: CryptoKey;
  iv: Uint8Array<ArrayBuffer>;
  encrypted: ArrayBuffer;
}
export async function unlockDevice() {
  await navigator.locks.request('perch:device-key', async () => {
    const record = await idbGet<KeyRecord>(KEY);
    if (record) {
      device = new Uint8Array(
        await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: record.iv },
          record.wrapping,
          record.encrypted,
        ),
      );
    } else {
      // Do not pair old ciphertext with a newly generated key after partial storage loss.
      if (
        ['lifetab:data', 'lifetab:projects'].some((name) =>
          localStorage.getItem(name)?.startsWith(PREFIX),
        )
      )
        throw new Error('Missing device key');
      const wrapping = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapping, bytes);
      await idbSet(KEY, { wrapping, iv, encrypted });
      device = bytes;
    }
    for (const name of Object.keys(localStorage).filter(privateKey)) {
      const raw = localStorage.getItem(name);
      if (!raw) continue;
      if (raw.startsWith(PREFIX)) {
        if (name === 'lifetab:data' || name === 'lifetab:projects') reveal(name, raw);
      } else {
        localStorage.setItem(name, protect(name, raw));
      }
    }
    if (localStorage.getItem('lifetab:sealed-blobs')) return;
    for (const name of (await idbKeys()).filter(privateKey)) {
      const blob = await idbGet(name);
      if (!blob) continue;
      const raw = await blob.text();
      if (!raw.startsWith(PREFIX)) await idbSet(name, new Blob([protect(name, raw)]));
    }
    localStorage.setItem('lifetab:sealed-blobs', '1');
  });
}

// Portable backups use a separate key derived from the user's passphrase.
const format = 'perch-encrypted-v1';
async function portableKey(password: string, salt: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
      material,
      256,
    ),
  );
}
export async function lockBackup(text: string, password: string) {
  if (password.length < 12) throw new Error('Passphrase too short');
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return JSON.stringify({
    format,
    salt: encode(salt),
    payload: seal(await portableKey(password, salt), format, text),
  });
}
export function isLocked(text: string) {
  try {
    return JSON.parse(text)?.format === format;
  } catch {
    return false;
  }
}
export async function unlockBackup(text: string, password: string) {
  const file = JSON.parse(text);
  if (
    file.format !== format ||
    typeof file.salt !== 'string' ||
    file.salt.length !== 24 ||
    typeof file.payload !== 'string'
  )
    throw new Error('Invalid file');
  return unseal(await portableKey(password, decode(file.salt)), format, file.payload);
}
