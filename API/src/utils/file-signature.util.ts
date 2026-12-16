export interface DetectedFileType {
  readonly mimeType: string;
  readonly extension: string;
}

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
};

function isJpeg(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function isPng(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function isWebp(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function isPdf(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

function isPlainText(buf: Buffer): boolean {
  if (buf.length === 0) {
    return false;
  }
  const sample = buf.subarray(0, Math.min(buf.length, 4096));
  for (const byte of sample) {
    // Reject NUL and non-whitespace ASCII control bytes (binary payloads)
    if (byte === 0 || (byte < 0x20 && byte !== 0x09 && byte !== 0x0a && byte !== 0x0d)) {
      return false;
    }
  }
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(sample);
    return true;
  } catch {
    return false;
  }
}

export function detectFileSignature(
  buffer: Buffer,
  declaredMimeType?: string,
): DetectedFileType | null {
  if (isJpeg(buffer)) {
    return { mimeType: 'image/jpeg', extension: EXTENSION_BY_MIME['image/jpeg'] };
  }
  if (isPng(buffer)) {
    return { mimeType: 'image/png', extension: EXTENSION_BY_MIME['image/png'] };
  }
  if (isWebp(buffer)) {
    return { mimeType: 'image/webp', extension: EXTENSION_BY_MIME['image/webp'] };
  }
  if (isPdf(buffer)) {
    return { mimeType: 'application/pdf', extension: EXTENSION_BY_MIME['application/pdf'] };
  }
  if (declaredMimeType === 'text/plain' && isPlainText(buffer)) {
    return { mimeType: 'text/plain', extension: EXTENSION_BY_MIME['text/plain'] };
  }
  return null;
}

export function getCanonicalExtension(mimeType: string): string | null {
  return EXTENSION_BY_MIME[mimeType] ?? null;
}
