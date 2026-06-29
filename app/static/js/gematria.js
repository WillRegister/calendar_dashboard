
/* Legacy Gematria Helpers (Shim) */
/* Core math functions moved to modular gematria-ciphers.js, 
   but preserved here for non-modular legacy scripts. */

function cleanText(s, opts) {
  let out = s || "";
  if (opts.ignoreSpaces) out = out.replace(/\s+/g, "");
  if (opts.ignorePunct) out = out.replace(/[^A-Za-z]/g, "");
  return out.toUpperCase();
}

function standardReductionValue(ch) {
  const code = ch.charCodeAt(0);
  if (code < 65 || code > 90) return 0;
  return ((code - 64) - 1) % 9 + 1;
}

function englishOrdinalValue(ch) {
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) ? code - 64 : 0;
}

function englishExtendedValue(ch) {
  const code = ch.charCodeAt(0);
  if (code < 65 || code > 90) return 0;
  const i = code - 64;
  if (i <= 9) return i;
  if (i <= 18) return (i - 9) * 10;
  return (i - 18) * 100;
}

function reverseEnglishExtendedValue(ch) {
  const code = ch.charCodeAt(0);
  if (code < 65 || code > 90) return 0;
  const rev = 27 - (code - 64);
  if (rev <= 9) return rev;
  if (rev <= 18) return (rev - 9) * 10;
  return (rev - 18) * 100;
}

function reverseOrdinalValue(ch) {
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) ? 27 - (code - 64) : 0;
}

function reverseReductionValue(ch) {
  const code = ch.charCodeAt(0);
  if (code < 65 || code > 90) return 0;
  const rev = 27 - (code - 64);
  return (rev - 1) % 9 + 1;
}

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101];
function primesValue(ch) {
  const code = ch.charCodeAt(0);
  return (code >= 65 && code <= 90) ? PRIMES[code - 65] : 0;
}

const cipherDefs = {
  ordinal: { name: "English Ordinal", func: englishOrdinalValue },
  englishOrdinal: { name: "English Ordinal", func: englishOrdinalValue },
  extended: { name: "English Extended", func: englishExtendedValue },
  englishExtended: { name: "English Extended", func: englishExtendedValue },
  reverse_extended: { name: "Reverse Extended", func: reverseEnglishExtendedValue },
  reverseExtended: { name: "Reverse Extended", func: reverseEnglishExtendedValue },
  reverse_ordinal: { name: "Reverse Ordinal", func: reverseOrdinalValue },
  reverseOrdinal: { name: "Reverse Ordinal", func: reverseOrdinalValue },
  reverse_reduction: { name: "Reverse Reduction", func: reverseReductionValue },
  reverseReduction: { name: "Reverse Reduction", func: reverseReductionValue },
  primes: { name: "Primes", func: primesValue },
  reduction: { name: "Reduction", func: standardReductionValue }
};

function computeCipher(text, cipherKey) {
  const def = cipherDefs[cipherKey];
  if (!def) return { sum: 0, parts: [] };

  const letters = (text || "").toUpperCase().split("");
  const parts = [];
  let sum = 0;
  for (const ch of letters) {
    if (/[A-Z]/.test(ch)) {
      const v = def.func(ch);
      if (v > 0) {
        parts.push({ ch, v });
        sum += v;
      }
    }
  }
  return { sum, parts };
}

function escapeHtml(s) {
  if (s === null || s === undefined) return '';
  return s.toString()
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

async function fetchMatches(text, opts = {}) {
  const { valueMode = false, value = null } = opts;
  const ciphersParam = opts.ciphers || 'ordinal,extended,reverse_ordinal,reverse_extended,reverse_reduction,primes,reduction';
  const url = valueMode
    ? `/api/matches?value=${encodeURIComponent(value)}&ciphers=${ciphersParam}&limit=all`
    : `/api/matches?text=${encodeURIComponent(text)}&ciphers=${ciphersParam}&limit=all`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch matches (${res.status})`);
  return res.json();
}

window.cleanText = cleanText;
window.computeCipher = computeCipher;
window.fetchMatches = fetchMatches;

// --- Active Session Manager ---
window.ActiveSession = (function () {
  let sessionWords = JSON.parse(localStorage.getItem('gematria_session') || '[]');
  let selectedIndices = new Set();

  function save() {
    localStorage.setItem('gematria_session', JSON.stringify(sessionWords));
  }

  function add(text) {
    if (!text.trim()) return;
    const cleaned = cleanText(text, { ignoreSpaces: true, ignorePunct: true });
    const entry = {
      id: Date.now() + Math.random(),
      text: text,
      cleaned: cleaned,
      value: computeCipher(cleaned, 'ordinal').sum,
      val_extended: computeCipher(cleaned, 'extended').sum,
      val_reverse_ordinal: computeCipher(cleaned, 'reverse_ordinal').sum,
      val_reverse_extended: computeCipher(cleaned, 'reverse_extended').sum,
      val_reverse_reduction: computeCipher(cleaned, 'reverse_reduction').sum,
      val_primes: computeCipher(cleaned, 'primes').sum,
      val_reduction: computeCipher(cleaned, 'reduction').sum
    };
    sessionWords.push(entry);
    save();
    render();

    // Open left panel if on calendar page
    const panel = document.getElementById('active-item-panel');
    if (panel) panel.classList.add('active');
  }

  function remove(index) {
    sessionWords.splice(index, 1);
    selectedIndices.delete(index);
    save();
    render();
  }

  function clear() {
    sessionWords = [];
    selectedIndices.clear();
    save();
    render();
  }

  function toggleSelect(index, isMulti) {
    if (!isMulti) selectedIndices.clear();
    if (selectedIndices.has(index)) selectedIndices.delete(index);
    else selectedIndices.add(index);
    render();
    updateAnalysis();
  }

  function render() {
    const listEl = document.getElementById('session-words');
    if (!listEl) return;

    if (sessionWords.length === 0) {
      listEl.innerHTML = '<div style="color:var(--muted); font-style:italic; padding:10px;">Session empty.</div>';
      return;
    }

    listEl.innerHTML = sessionWords.map((w, i) => `
            <div class="session-item ${selectedIndices.has(i) ? 'selected' : ''}" data-index="${i}" 
                 style="padding:10px; border-bottom:1px solid var(--border); cursor:pointer; background:${selectedIndices.has(i) ? 'rgba(124, 249, 255, 0.1)' : 'transparent'};">
                <div style="font-weight:bold; color:var(--text);">${escapeHtml(w.text)}</div>
                <div style="font-size:0.7em; color:var(--primary); margin-top:2px;">Value: ${w.value}</div>
            </div>
        `).join('');

    listEl.querySelectorAll('.session-item').forEach(el => {
      el.onclick = (e) => toggleSelect(parseInt(el.dataset.index), e.ctrlKey || e.metaKey);
    });
  }

  function updateAnalysis() {
    if (!window.UIManager || !window.UIManager.showAnalysis) return;
    const selected = Array.from(selectedIndices).map(i => sessionWords[i]);
    if (selected.length === 0) return;

    const combinedText = selected.map(s => s.text).join(' ');
    window.UIManager.showAnalysis(combinedText);
  }

  return {
    add, remove, clear, render,
    getSelected: () => Array.from(selectedIndices).map(i => sessionWords[i]),
    getItems: () => [...sessionWords]
  };
})();

// --- Calculator Logic ---
window.GematriaCalculator = (function () {
  function init() {
    const calcBtn = document.getElementById('calc');
    const addBtn = document.getElementById('add-to-session');
    const clearBtn = document.getElementById('clear-input');
    const textInput = document.getElementById('text');

    if (calcBtn) calcBtn.onclick = run;
    if (addBtn) addBtn.onclick = () => {
      window.ActiveSession.add(textInput.value);
    };
    if (clearBtn) clearBtn.onclick = () => {
      if (textInput) textInput.value = '';
      const matches = document.getElementById('matches');
      if (matches) matches.innerHTML = '';
    };

    if (textInput) {
      textInput.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); run(); } };
    }
  }

  async function run() {
    const textInput = document.getElementById('text');
    const matchesEl = document.getElementById('matches');
    const countEl = document.getElementById('match-count');

    const raw = textInput ? textInput.value.trim() : '';
    if (!raw) return;

    if (matchesEl) matchesEl.innerHTML = '<div style="padding:20px; color:var(--muted); font-style:italic;">Finding matches...</div>';

    const isNumeric = /^\d+$/.test(raw);
    const value = isNumeric ? parseInt(raw, 10) : null;

    if (!isNumeric && window.UIManager) {
      if (window.UIManager.showAnalysis) window.UIManager.showAnalysis(raw);
    }

    try {
      const data = await fetchMatches(raw, { valueMode: isNumeric, value: value });
      const list = data.matches || [];

      if (countEl) countEl.textContent = list.length;

      if (list.length === 0) {
        if (matchesEl) matchesEl.innerHTML = '<div style="padding:20px; color:var(--muted); text-align:center;">No matches found.</div>';
      } else {
        if (matchesEl) matchesEl.innerHTML = list.map(m => `
                    <div class="match-item" style="padding:10px; border-bottom:1px solid var(--border); cursor:pointer;" onclick="window.UIManager.showAnalysis('${m.text.replace(/'/g, "\\'")}')">
                        <div style="font-weight:bold;">${escapeHtml(m.text)}</div>
                        <div style="font-size:0.7em; color:var(--muted); display:flex; gap:8px; margin-top:4px;">
                            <span>ORD: ${m.value}</span>
                            <span>RED: ${m.val_reduction}</span>
                            <span>PRM: ${m.val_primes}</span>
                        </div>
                    </div>
                `).join('');
      }
    } catch (e) {
      if (matchesEl) matchesEl.innerHTML = `<div class="error">${e.message}</div>`;
    }
  }

  return { init, run };
})();

window.addEventListener('DOMContentLoaded', () => {
  if (window.ActiveSession) window.ActiveSession.render();
  if (window.GematriaCalculator) window.GematriaCalculator.init();

  const clrSess = document.getElementById('clear-session');
  if (clrSess) clrSess.onclick = () => window.ActiveSession.clear();
});
