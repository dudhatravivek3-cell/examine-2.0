const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'blockquote',
  'code',
  'pre',
  'a',
  'img',
  'hr',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const DANGEROUS_BLOCK_REGEX =
  /<\s*(script|style|iframe|object|embed|svg|math|form|textarea|select|button)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const DANGEROUS_SELF_CLOSING_REGEX =
  /<\s*(script|style|iframe|object|embed|svg|math|form|input|meta|link|base)\b[^>]*\/?>/gi;
const HTML_COMMENT_REGEX = /<!--[\s\S]*?-->/g;
const TAG_REGEX = /<\/?([a-zA-Z0-9]+)(\s[^>]*)?>/g;
const ATTR_REGEX = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

function isSafeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  if (trimmed.startsWith('#')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeAttributes(tagName: string, rawAttrs: string): string {
  if (tagName !== 'a' && tagName !== 'img') {
    return '';
  }

  const kept: string[] = [];
  let hasExternalHref = false;

  ATTR_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_REGEX.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';

    if (tagName === 'a' && name === 'href' && isSafeUrl(value)) {
      kept.push(`href="${escapeAttr(value.trim())}"`);
      if (/^https?:\/\//i.test(value.trim())) {
        hasExternalHref = true;
      }
    } else if (tagName === 'a' && name === 'title') {
      kept.push(`title="${escapeAttr(value.trim().slice(0, 120))}"`);
    } else if (tagName === 'img' && name === 'src' && isSafeUrl(value)) {
      kept.push(`src="${escapeAttr(value.trim())}"`);
    } else if (tagName === 'img' && name === 'alt') {
      kept.push(`alt="${escapeAttr(value.trim().slice(0, 160))}"`);
    }
  }

  if (tagName === 'a' && hasExternalHref) {
    kept.push('target="_blank"', 'rel="noopener noreferrer"');
  }

  return kept.length > 0 ? ` ${kept.join(' ')}` : '';
}

export function sanitizeContentHtml(raw: string): string {
  if (!raw || typeof raw !== 'string') {
    return '';
  }

  let output = raw
    .replace(HTML_COMMENT_REGEX, '')
    .replace(DANGEROUS_BLOCK_REGEX, '')
    .replace(DANGEROUS_SELF_CLOSING_REGEX, '');

  output = output.replace(TAG_REGEX, (fullMatch, rawTag: string, rawAttrs = '') => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) {
      return '';
    }

    const isClosing = fullMatch.startsWith('</');
    if (isClosing) {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    }

    const attrs = sanitizeAttributes(tag, rawAttrs);
    if (tag === 'img' && !attrs.includes('src="')) {
      return '';
    }
    return VOID_TAGS.has(tag) ? `<${tag}${attrs} />` : `<${tag}${attrs}>`;
  });

  return output.trim();
}
