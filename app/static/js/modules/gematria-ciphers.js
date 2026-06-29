/* Gematria Core Functions */

export const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101];

export function cleanText(s, opts = { ignoreSpaces: true, ignorePunct: true }) {
    let out = s || "";
    if (opts.ignoreSpaces) out = out.replace(/\s+/g, "");
    if (opts.ignorePunct) out = out.replace(/[^A-Za-z]/g, "");
    return out.toUpperCase();
}

const ciphers = {
    englishOrdinal: {
        name: "English Ordinal",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            return (c >= 65 && c <= 90) ? c - 64 : 0;
        }
    },
    reduction: {
        name: "Reduction",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            if (c < 65 || c > 90) return 0;
            return ((c - 64) - 1) % 9 + 1;
        }
    },
    reverseOrdinal: {
        name: "Reverse Ordinal",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            if (c < 65 || c > 90) return 0;
            return 27 - (c - 64);
        }
    },
    reverseReduction: {
        name: "Reverse Reduction",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            if (c < 65 || c > 90) return 0;
            const rev = 27 - (c - 64);
            return (rev - 1) % 9 + 1;
        }
    },
    englishExtended: {
        name: "English Extended",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            if (c < 65 || c > 90) return 0;
            const i = c - 64;
            if (i <= 9) return i;
            if (i <= 18) return (i - 9) * 10;
            return (i - 18) * 100;
        }
    },
    reverseExtended: {
        name: "Reverse Extended",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            if (c < 65 || c > 90) return 0;
            const rev = 27 - (c - 64);
            if (rev <= 9) return rev;
            if (rev <= 18) return (rev - 9) * 10;
            return (rev - 18) * 100;
        }
    },
    primes: {
        name: "Primes",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            if (c < 65 || c > 90) return 0;
            return PRIMES[c - 65] || 0;
        }
    },
    septenary: {
        name: "Septenary",
        func: (ch) => {
            const c = ch.charCodeAt(0);
            if (c < 65 || c > 90) return 0;
            const mod13 = (c - 64 - 1) % 13 + 1;
            if (mod13 <= 7) return mod13;
            return 14 - mod13;
        }
    }
};

export function computeCipher(text, cipherKey) {
    const def = ciphers[cipherKey];
    if (!def) return { sum: 0, parts: [] };

    // Text MUST be cleaned before passing here usually, but we handle it safely
    // Assuming text is already cleaned/upper logic is handled by caller or we loop chars
    // But for safety:
    const safeText = text.toUpperCase();

    let sum = 0;
    const parts = [];
    for (const ch of safeText) {
        // Skip non-alpha if strictly doing gematria on letters
        if (/[A-Z]/.test(ch)) {
            const v = def.func(ch);
            parts.push({ ch, v });
            sum += v;
        }
    }
    return { sum, parts };
}

export const CIPHER_KEYS = Object.keys(ciphers);

export const CIPHER_META = {
    englishOrdinal: { label: 'ORD', color: 'var(--primary)' },
    reduction: { label: 'R', color: '#00d4ff' },
    reverseOrdinal: { label: 'RO', color: '#ffbb00' },
    reverseReduction: { label: 'RR', color: '#ff4400' },
    englishExtended: { label: 'EXT', color: '#00ffaa' },
    reverseExtended: { label: 'RE', color: '#ff00d4' },
    primes: { label: 'PR', color: '#d4ff00' },
    septenary: { label: 'SEP', color: '#00ffd4' }
};
/**
 * Computes values for all ciphers, handling numeric input automatically.
 */
export function getValuesForText(text) {
    const trimmed = (text || "").trim();
    const isNumeric = /^\d+$/.test(trimmed);
    const cleaned = cleanText(trimmed, { ignoreSpaces: true, ignorePunct: true });

    const results = {};
    Object.keys(ciphers).forEach(key => {
        if (isNumeric) {
            results[key] = { sum: parseInt(trimmed, 10), parts: [] };
        } else {
            results[key] = computeCipher(cleaned, key);
        }
    });
    return results;
}
