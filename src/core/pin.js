import { checksum } from './save.js';

export class PinError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PinError';
    this.code = code;
  }
}

export function isValidPin(pin) {
  return typeof pin === 'string' && /^\d{4,8}$/.test(pin);
}

export function newSalt() {
  return checksum(String(Math.random()) + Date.now()).slice(0, 12);
}

export function hashPin(pin, salt) {
  if (!isValidPin(pin)) throw new PinError('FORMAT', 'Le code doit contenir 4 à 8 chiffres');
  if (typeof salt !== 'string' || salt.length < 8) throw new PinError('SEL', 'Sel invalide');
  return checksum(`${salt}::${pin}::v1`) + checksum(`v1::${pin}::${salt}`);
}

export function verifyPin(pin, salt, hash) {
  if (!hash) return true;
  try {
    return hashPin(pin, salt) === hash;
  } catch {
    return false;
  }
}
