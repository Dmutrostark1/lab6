const crypto = require('crypto');
const { ValidationError } = require('../errors');

const ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;
const RESERVED_CODES = new Set(['api', 'docs', 'health', 'openapi.json']);

function validateUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new ValidationError('Поле originalUrl є обов’язковим і має бути непорожнім рядком');
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new ValidationError('Некоректний формат URL-адреси');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ValidationError('Дозволені лише URL із протоколом http:// або https://');
  }

  if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
    throw new ValidationError('URL повинен містити коректне доменне ім’я');
  }

  return parsed.toString();
}

function validateAlias(alias) {
  if (typeof alias !== 'string' || !ALIAS_REGEX.test(alias)) {
    throw new ValidationError(
      'Alias має містити від 3 до 32 символів: латинські літери, цифри, _ або -'
    );
  }

  if (RESERVED_CODES.has(alias.toLowerCase())) {
    throw new ValidationError(`Alias "${alias}" зарезервований системою`);
  }

  return alias;
}

function generateShortCode(length = 7) {
  let code = '';
  while (code.length < length || RESERVED_CODES.has(code.toLowerCase())) {
    code = crypto.randomBytes(6).toString('base64url').slice(0, length);
  }
  return code;
}

module.exports = {
  validateUrl,
  validateAlias,
  generateShortCode,
};