/**
 * Universal Multi-OEM Part Code Canonical & Length Helper
 * 
 * Truly brand-agnostic & manufacturer-neutral.
 * Works universally for ANY cable type and ANY brand (Delta, Schneider, 
 * Innovance, Mitsubishi, Panasonic, Omron, Siemens, Yaskawa, etc.)
 * based strictly on structural part-code patterns.
 */

/**
 * Derives the canonical base model template from any specific length part code.
 * (e.g. ACS3-CAEN0105 -> ACS3-CAEN01xx, VW3M8B11R05 -> VW3M8B11Rxx, 
 *       MR-EKCBL8M-L -> MR-EKCBLxxM-L, S6-L-B107-20.0 -> S6-L-B107-xx.x,
 *       R88A-CA1A003S -> R88A-CA1AxxxS, R88A-CA1A005SF -> R88A-CA1AxxxSF)
 */
export function getBasePartCodeTemplate(partCode) {
  if (!partCode) return '';
  let str = String(partCode).trim();

  // 1. If partCode already contains explicit wildcard ('xx', 'xxx', 'xxxx', 'xx.x', 'xxM', etc.),
  // it is ALREADY the canonical base model template!
  if (/x{2,}/i.test(str)) {
    return str;
  }

  // 2. Trailing decimal length like "-20.0" or "-05.0" (e.g. S6-L-B107-20.0 -> S6-L-B107-xx.x)
  if (/-\d{1,2}\.\d+$/.test(str)) {
    return str.replace(/-\d{1,2}\.\d+$/, '-xx.x');
  }

  // 3. Trailing dash (e.g. S6-L-B107- -> S6-L-B107-xx.x)
  if (str.endsWith('-')) {
    return `${str}xx.x`;
  }

  // 4. Infix or suffix meter length token like "8M" or "20M"
  // (e.g. MR-EKCBL8M-L -> MR-EKCBLxxM-L, MR-PWCNS4-12M -> MR-PWCNS4-xxM)
  if (/(?:CBL|-|\b)\d+M(?=[A-Za-z0-9/_-]|$)/i.test(str)) {
    return str.replace(/(\d+)M(?=[A-Za-z0-9/_-]|$)/gi, 'xxM');
  }

  // 5. Trailing hyphenated integer length like "-5" or "-20" (e.g. CBL-5 -> CBL-xxM)
  if (/-\d+$/.test(str)) {
    return str.replace(/-\d+$/, '-xxM');
  }

  // 6. Infix length digits before trailing letter suffix (e.g. R88A-CA1A001S -> R88A-CA1AxxxS, R88A-CA1A003SF -> R88A-CA1AxxxSF)
  // Length digits in servo cables start with 0 for <100m (e.g. 001, 003, 005, 010, 020) or are 3-4 digits before letter suffix
  const infixMatch = str.match(/(?<=[A-Za-z0-9_-])(0\d{1,4}|\d{3,4})(?=[A-Za-z]{1,4}$)/);
  if (infixMatch) {
    const padLen = infixMatch[1].length;
    return str.substring(0, infixMatch.index) + 'x'.repeat(padLen) + str.substring(infixMatch.index + padLen);
  }

  // 7. Universal trailing length digits (2 digits at end of alphanumeric code)
  // (e.g. ACS3-CAEN0105 -> ACS3-CAEN01xx, VW3M8B11R05 -> VW3M8B11Rxx,
  //       ASD-CAPW2105 -> ASD-CAPW21xx, ASDBCAEN0120 -> ASDBCAEN01xx)
  if (str.length >= 6 && /[A-Za-z0-9_-]\d{2}$/.test(str)) {
    return str.replace(/\d{2}$/, 'xx');
  }

  return str;
}

/**
 * Formats a canonical base template with a specific length.
 * Inverse of getBasePartCodeTemplate.
 * Supports any number of wildcard 'x' characters (xx, xxx, xxxx, xxxxx, etc.)
 * located anywhere in the part code (infix or suffix).
 */
export function formatPartCodeWithLength(basePartCode, length, knownBaseTemplate = null) {
  if (!basePartCode && !knownBaseTemplate) return '';
  let template = String(knownBaseTemplate || basePartCode).trim();
  const lenNum = Number(length) || 5;

  // If no wildcard found in template, attempt to recover base template
  if (!/x{2,}/i.test(template)) {
    template = getBasePartCodeTemplate(template);
  }

  // 1. Explicit decimal wildcard like xx.x or xxx.x (e.g. S6-L-B107-xx.x -> S6-L-B107-20.0)
  const decMatch = template.match(/(x+)\.x+/i);
  if (decMatch) {
    const padLen = decMatch[1].length;
    const dec = lenNum < 10 ? String(lenNum.toFixed(1)).padStart(padLen + 2, '0') : lenNum.toFixed(1);
    return template.replace(/x+\.x+/gi, dec);
  }

  // 2. Explicit meter wildcard like xxM or xxxM (e.g. MR-J3ENSCBLxxM-L -> MR-J3ENSCBL20M-L)
  if (/x+M/i.test(template)) {
    return template.replace(/x+M/gi, `${lenNum}M`);
  }

  // 3. Dynamic wildcard sequence of N x's anywhere (xx, xxx, xxxx, xxxxx, etc.)
  // (e.g. ASD-CAPW22xx -> ASD-CAPW2205, R88A-CA1AxxxS -> R88A-CA1A005S, CBL-xxxx-PWR -> CBL-0005-PWR)
  const xMatch = template.match(/(x{2,})/i);
  if (xMatch) {
    const padLen = xMatch[1].length;
    const padded = String(Math.round(lenNum)).padStart(padLen, '0');
    return template.replace(/x{2,}/i, padded);
  }

  // 4. Trailing decimal like "-05.0"
  if (/-\d{1,2}\.\d+$/.test(template)) {
    const dec = lenNum < 10 ? `0${lenNum.toFixed(1)}` : `${lenNum.toFixed(1)}`;
    return template.replace(/-\d{1,2}\.\d+$/, `-${dec}`);
  }

  // 5. Infix or suffix meter token (e.g. CBL8M-L -> CBL20M-L)
  if (/(?:CBL|-|\b)\d+M(?=[A-Za-z0-9/_-]|$)/i.test(template)) {
    return template.replace(/(\d+)M(?=[A-Za-z0-9/_-]|$)/gi, `${lenNum}M`);
  }

  // 6. Trailing hyphenated integer like "-5"
  if (/-\d+$/.test(template)) {
    return template.replace(/-\d+$/, `-${lenNum}`);
  }

  return `${template}-${lenNum}M`;
}

/**
 * Extracts numerical length from a variant or part code
 */
export function getVariantLength(variant) {
  if (!variant) return 5;
  if (variant.default_length !== undefined && variant.default_length !== null && !isNaN(Number(variant.default_length))) {
    const dLen = Number(variant.default_length);
    if (dLen > 0) return dLen;
  }
  const pc = String(variant.part_code || '');

  // If part code has explicit wildcard 'xx', default to 5
  if (/x{2,}/i.test(pc)) return 5;

  // Decimal suffix: -05.0, -20.0
  const decMatch = pc.match(/-(\d{1,2})\.\d+$/);
  if (decMatch) return Number(decMatch[1]);

  // Meter suffix/infix: 8M, 12M
  const mMatch = pc.match(/(?:CBL|-|\b)(\d+)M(?:[A-Za-z0-9/_-]|$)/i);
  if (mMatch) return Number(mMatch[1]);

  // Infix length digits before letter suffix (e.g. R88A-CA1A003S -> 3, R88A-CA1A015SF -> 15)
  const infixMatch = pc.match(/(?<=[A-Za-z0-9_-])(0\d{1,4}|\d{3,4})(?=[A-Za-z]{1,4}$)/);
  if (infixMatch) return Number(infixMatch[1]);

  // Trailing 2 digits (e.g. ACS3-CAEN0105 -> 5, VW3M8B11R20 -> 20)
  const trailingMatch = pc.match(/[A-Za-z0-9_-](\d{2})$/);
  if (trailingMatch) return Number(trailingMatch[1]);

  return 5;
}

/**
 * Uniquely identifies a Cable Model by its base part code template and motor/power spec.
 * Differentiates models that share the same part code pattern but differ by motor rating
 * (e.g. 100W-750W vs 1KW & Above).
 */
export function getModelGroupKey(partCode, motorType = '') {
  const base = getBasePartCodeTemplate(partCode).toLowerCase();
  const motor = (motorType || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return motor ? `${base}__${motor}` : base;
}

/**
 * Decomposes any part code or canonical template into editable prefix, locked length token, and optional suffix.
 * Examples:
 * - ASD-CAEN1005   -> { baseTemplate: 'ASD-CAEN10xx',    prefix: 'ASD-CAEN10',  lengthToken: 'xx',   suffix: '' }
 * - S6-L-B107-20.0 -> { baseTemplate: 'S6-L-B107-xx.x',  prefix: 'S6-L-B107-',  lengthToken: 'xx.x', suffix: '' }
 * - MR-EKCBL8M-L   -> { baseTemplate: 'MR-EKCBLxxM-L',   prefix: 'MR-EKCBL',    lengthToken: 'xxM',  suffix: '-L' }
 * - R88A-CA1A003SF -> { baseTemplate: 'R88A-CA1AxxxSF',  prefix: 'R88A-CA1A',   lengthToken: 'xxx',  suffix: 'SF' }
 */
export function splitPartCodeTemplate(partCode) {
  const baseTemplate = getBasePartCodeTemplate(partCode);
  if (!baseTemplate) {
    return { baseTemplate: '', prefix: '', lengthToken: '', suffix: '' };
  }

  // 1. Decimal wildcard: xx.x, xxx.x
  const decMatch = baseTemplate.match(/(x+\.x+)/i);
  if (decMatch) {
    return {
      baseTemplate,
      prefix: baseTemplate.slice(0, decMatch.index),
      lengthToken: decMatch[1],
      suffix: baseTemplate.slice(decMatch.index + decMatch[1].length),
    };
  }

  // 2. Meter wildcard: xxM, xxxM
  const meterMatch = baseTemplate.match(/(x{2,}M)/i);
  if (meterMatch) {
    return {
      baseTemplate,
      prefix: baseTemplate.slice(0, meterMatch.index),
      lengthToken: meterMatch[1],
      suffix: baseTemplate.slice(meterMatch.index + meterMatch[1].length),
    };
  }

  // 3. Generic wildcard sequence: xx, xxx, xxxx
  const xMatch = baseTemplate.match(/(x{2,})/i);
  if (xMatch) {
    return {
      baseTemplate,
      prefix: baseTemplate.slice(0, xMatch.index),
      lengthToken: xMatch[1],
      suffix: baseTemplate.slice(xMatch.index + xMatch[1].length),
    };
  }

  // 4. Standalone code without a length token
  return {
    baseTemplate,
    prefix: baseTemplate,
    lengthToken: '',
    suffix: '',
  };
}

/**
 * Computes the renamed concrete part code for a variant while preserving its length segment.
 */
export function buildRenamedPartCode(variant, newPrefix, newSuffix = null) {
  const rawPartCode = typeof variant === 'string' ? variant : String(variant?.part_code || '').trim();
  const { lengthToken, suffix: currentSuffix } = splitPartCodeTemplate(rawPartCode);
  const cleanPrefix = String(newPrefix ?? '').trim();
  const cleanSuffix = newSuffix !== null && newSuffix !== undefined ? String(newSuffix).trim() : currentSuffix;

  if (!lengthToken) {
    return `${cleanPrefix}${cleanSuffix}`;
  }

  const newTemplate = `${cleanPrefix}${lengthToken}${cleanSuffix}`;

  // If the stored part code itself was a wildcard template, keep it as a wildcard template
  if (/x{2,}/i.test(rawPartCode)) {
    return newTemplate;
  }

  const length = typeof variant === 'string' ? getVariantLength({ part_code: variant }) : getVariantLength(variant);
  return formatPartCodeWithLength(newTemplate, length, newTemplate);
}
