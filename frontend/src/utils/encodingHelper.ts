/**
 * Offline Encoding Detection & Double-Encoded UTF-8 Mojibake Restoration Engine.
 * Recovers UTF-8 Chinese/CJK text that was mistakenly decoded as Windows-1252 (CP1252)
 * or ISO-8859-1 (Latin-1) and re-saved as UTF-8 (e.g. "AIè³‡è½‰æ±‚è ·..." -> "AI資轉求職...").
 */

// Windows-1252 (0x80..0x9F) special printable characters to byte value map
const CP1252_CHAR_TO_BYTE: Record<number, number> = {
  0x20ac: 0x80, // €
  0x201a: 0x82, // ‚
  0x0192: 0x83, // ƒ
  0x201e: 0x84, // „
  0x2026: 0x85, // …
  0x2020: 0x86, // †
  0x2021: 0x87, // ‡
  0x02c6: 0x88, // ˆ
  0x2030: 0x89, // ‰
  0x0160: 0x8a, // Š
  0x2039: 0x8b, // ‹
  0x0152: 0x8c, // Œ
  0x017d: 0x8e, // Ž
  0x2018: 0x91, // ‘
  0x2019: 0x92, // ’
  0x201c: 0x93, // “
  0x201d: 0x94, // ”
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x02dc: 0x98, // ˜
  0x2122: 0x99, // ™
  0x0161: 0x9a, // š
  0x203a: 0x9b, // ›
  0x0153: 0x9c, // œ
  0x017e: 0x9e, // ž
  0x0178: 0x9f, // Ÿ
};

/**
 * Converts a character code point back to its 0x80..0xFF byte value if it belongs to
 * the Windows-1252 or Latin-1 high-byte range, or returns -1 otherwise.
 */
function charToHighByte(codePoint: number): number {
  if (codePoint >= 0x80 && codePoint <= 0xff) {
    return codePoint;
  }
  const mapped = CP1252_CHAR_TO_BYTE[codePoint];
  return mapped !== undefined ? mapped : -1;
}

/**
 * Given a sequence of characters that map to 0x80..0xFF bytes, decodes any valid
 * multi-byte UTF-8 sequences (2-byte, 3-byte, 4-byte) back into proper Unicode characters,
 * while preserving standalone punctuation (like single en-dash – or em-dash —) intact.
 */
function decodeMojibakeRun(chars: string[], bytes: number[]): { out: string; fixed: number } {
  const utf8Decoder = new TextDecoder('utf-8', { fatal: true });
  let out = '';
  let fixed = 0;
  let i = 0;
  const n = bytes.length;

  while (i < n) {
    const b0 = bytes[i];

    // Check for 3-byte UTF-8 sequence (1110xxxx 10xxxxxx 10xxxxxx) — covers all CJK characters
    if (
      b0 >= 0xe0 &&
      b0 <= 0xef &&
      i + 2 < n &&
      (bytes[i + 1] & 0xc0) === 0x80 &&
      (bytes[i + 2] & 0xc0) === 0x80
    ) {
      try {
        const sub = new Uint8Array([b0, bytes[i + 1], bytes[i + 2]]);
        const decoded = utf8Decoder.decode(sub);
        out += decoded;
        fixed += 1;
        i += 3;
        continue;
      } catch {
        // Not a valid 3-byte UTF-8 sequence
      }
    }

    // Check for 4-byte UTF-8 sequence (11110xxx 10xxxxxx 10xxxxxx 10xxxxxx)
    if (
      b0 >= 0xf0 &&
      b0 <= 0xf4 &&
      i + 3 < n &&
      (bytes[i + 1] & 0xc0) === 0x80 &&
      (bytes[i + 2] & 0xc0) === 0x80 &&
      (bytes[i + 3] & 0xc0) === 0x80
    ) {
      try {
        const sub = new Uint8Array([b0, bytes[i + 1], bytes[i + 2], bytes[i + 3]]);
        const decoded = utf8Decoder.decode(sub);
        out += decoded;
        fixed += 1;
        i += 4;
        continue;
      } catch {
        // Not a valid 4-byte UTF-8 sequence
      }
    }

    // Check for 2-byte UTF-8 sequence (110xxxxx 10xxxxxx)
    if (b0 >= 0xc2 && b0 <= 0xdf && i + 1 < n && (bytes[i + 1] & 0xc0) === 0x80) {
      try {
        const sub = new Uint8Array([b0, bytes[i + 1]]);
        const decoded = utf8Decoder.decode(sub);
        out += decoded;
        fixed += 1;
        i += 2;
        continue;
      } catch {
        // Not a valid 2-byte UTF-8 sequence
      }
    }

    // Otherwise keep original character (e.g. standalone en-dash – or copyright ©)
    out += chars[i];
    i += 1;
  }

  return { out, fixed };
}

/**
 * Scans a string for Windows-1252 / Latin-1 double-encoded UTF-8 mojibake sequences
 * and restores them to readable UTF-8 text.
 */
export function restoreUtf8Mojibake(text: string): {
  text: string;
  fixedCount: number;
} {
  if (!text) return { text, fixedCount: 0 };

  let result = '';
  let totalFixed = 0;
  let runChars: string[] = [];
  let runBytes: number[] = [];

  const flushRun = () => {
    if (runChars.length === 0) return;
    if (runChars.length === 1) {
      result += runChars[0];
    } else {
      const { out, fixed } = decodeMojibakeRun(runChars, runBytes);
      result += out;
      totalFixed += fixed;
    }
    runChars = [];
    runBytes = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const cp = ch.charCodeAt(0);
    const hb = charToHighByte(cp);

    if (hb !== -1) {
      runChars.push(ch);
      runBytes.push(hb);
    } else {
      flushRun();
      result += ch;
    }
  }
  flushRun();

  // Only apply restoration if at least one CJK or multi-byte sequence was genuinely recovered
  if (totalFixed === 0) {
    return { text, fixedCount: 0 };
  }

  return { text: result, fixedCount: totalFixed };
}

/**
 * Decodes an ArrayBuffer (e.g. from Drag-and-Drop file) using smart encoding detection
 * and automatic Mojibake recovery.
 */
export function decodeFileArrayBuffer(buffer: ArrayBuffer): {
  content: string;
  encoding: string;
  mojibakeFixed: boolean;
} {
  const bytes = new Uint8Array(buffer);

  // 1. Check UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    const rawText = new TextDecoder('utf-8').decode(bytes.subarray(3));
    const { text, fixedCount } = restoreUtf8Mojibake(rawText);
    return {
      content: text,
      encoding: fixedCount > 0 ? 'UTF-8 (Fixed)' : 'UTF-8-BOM',
      mojibakeFixed: fixedCount > 0,
    };
  }

  // 2. Check UTF-16 LE / BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return {
      content: new TextDecoder('utf-16le').decode(bytes.subarray(2)),
      encoding: 'UTF-16LE',
      mojibakeFixed: false,
    };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return {
      content: new TextDecoder('utf-16be').decode(bytes.subarray(2)),
      encoding: 'UTF-16BE',
      mojibakeFixed: false,
    };
  }

  // 3. Try strict UTF-8
  try {
    const utf8Text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const { text, fixedCount } = restoreUtf8Mojibake(utf8Text);
    return {
      content: text,
      encoding: fixedCount > 0 ? 'UTF-8 (Fixed)' : 'UTF-8',
      mojibakeFixed: fixedCount > 0,
    };
  } catch {
    // Fallback check: is it mostly valid UTF-8 with a few damaged bytes?
    const lossyUtf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const replacementCount = (lossyUtf8.match(/\uFFFD/g) || []).length;
    const cjkCount = (lossyUtf8.match(/[\u4e00-\u9fa5]/g) || []).length;

    if (cjkCount > replacementCount * 2 || replacementCount <= 3) {
      const { text, fixedCount } = restoreUtf8Mojibake(lossyUtf8);
      return {
        content: text,
        encoding: 'UTF-8',
        mojibakeFixed: fixedCount > 0,
      };
    }

    // Try Big5 (CP950) then GB18030
    for (const enc of ['big5', 'gb18030', 'windows-1252']) {
      try {
        const decoded = new TextDecoder(enc, { fatal: true }).decode(bytes);
        return {
          content: decoded,
          encoding: enc.toUpperCase() === 'BIG5' ? 'BIG5 (CP950)' : enc.toUpperCase(),
          mojibakeFixed: false,
        };
      } catch {
        continue;
      }
    }

    return {
      content: lossyUtf8,
      encoding: 'UTF-8',
      mojibakeFixed: false,
    };
  }
}
