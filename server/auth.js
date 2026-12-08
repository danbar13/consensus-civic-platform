import crypto from 'crypto';
import { db } from './db.js';

const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'eilat-admin-2025';
const BASE_JWT_SECRET = process.env.ADMIN_JWT_SECRET || crypto.createHash('sha256').update(DEFAULT_ADMIN_PASSWORD).digest('hex');

function getStoredPasswordHash() {
  try {
    const row = db.prepare("SELECT value FROM app_settings WHERE key = 'admin_password_hash'").get();
    return row?.value || null;
  } catch {
    return null;
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptHash(password, storedHash) {
  const parts = String(storedHash).split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function getEffectiveJwtSecret() {
  const storedHash = getStoredPasswordHash();
  if (storedHash) {
    return crypto.createHash('sha256').update(`${BASE_JWT_SECRET}:${storedHash}`).digest('hex');
  }
  return BASE_JWT_SECRET;
}

/**
 * Verify a candidate admin password against persisted hash (if changed) or env/default password
 */
export function verifyAdminPassword(candidate) {
  if (!candidate || typeof candidate !== 'string') return false;
  const storedHash = getStoredPasswordHash();
  if (storedHash) {
    return verifyScryptHash(candidate, storedHash);
  }
  const candBuf = Buffer.from(candidate);
  const targetBuf = Buffer.from(DEFAULT_ADMIN_PASSWORD);
  if (candBuf.length !== targetBuf.length) return false;
  return crypto.timingSafeEqual(candBuf, targetBuf);
}

/**
 * Persist a new admin password (hashed with scrypt) in app_settings
 */
export function updateAdminPassword(newPassword) {
  const hashed = hashPassword(newPassword);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO app_settings (key, value, updated_at)
    VALUES ('admin_password_hash', ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(hashed, now);
  return true;
}

function base64UrlEncode(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) {
    str += '=';
  }
  return Buffer.from(str, 'base64').toString('utf8');
}

/**
 * Generate a cryptographically signed HMAC token for admin session (valid for 24 hours)
 */
export function generateAdminToken() {
  const secret = getEffectiveJwtSecret();
  const header = JSON.stringify({ alg: 'HS256', typ: 'JWT' });
  const payload = JSON.stringify({
    role: 'admin',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 24 * 60 * 60
  });

  const encodedHeader = base64UrlEncode(header);
  const encodedPayload = base64UrlEncode(payload);
  const signature = crypto
    .createHmac('sha256', secret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

/**
 * Validate incoming token or direct password
 */
export function verifyAdminToken(token) {
  if (!token) return false;

  // 1. Direct password match (backward compatibility)
  if (verifyAdminPassword(token)) {
    return true;
  }

  // 2. Validate signed JWT-like token
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const secret = getEffectiveJwtSecret();
  const [encodedHeader, encodedPayload, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (payload.role !== 'admin') return false;
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
