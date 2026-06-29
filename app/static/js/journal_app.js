function escapeHtml(s) {
  return (s || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function cleanText(s) {
  return (s || '').toUpperCase().replace(/[^A-Z]/g, '');
}

function englishOrdinalValue(ch) {
  const code = ch.charCodeAt(0);
  return code >= 65 && code <= 90 ? (code - 64) : 0;
}

function computeWordValue(word) {
  const cleaned = cleanText(word);
  let sum = 0;
  for (const ch of cleaned) sum += englishOrdinalValue(ch);
  return { cleaned, value: sum };
}

async function addPhrase(text) {
  const res = await fetch('/api/phrases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed to add phrase (${res.status})`);
  return data;
}

async function fetchMatchesByValue(value) {
  const url = `/api/matches?value=${encodeURIComponent(String(value))}&limit=all`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch matches (${res.status})`);
  return res.json();
}

function renderStars(container, current) {
  container.innerHTML = '';
  for (let i = 1; i <= 5; i++) {
    const span = document.createElement('button');
    span.type = 'button';
    span.className = 'm ' + (i <= current ? 'on' : '');
    span.textContent = '★';
    span.setAttribute('aria-label', `Set mood ${i}`);
    span.addEventListener('click', () => {
      renderStars(container, i);
      container.dataset.value = String(i);
    });
    container.appendChild(span);
  }
  if (!container.dataset.value) container.dataset.value = current ? String(current) : '';
}

function tokenize(text) {
  const parts = [];
  const regex = /[A-Za-z]+|[^A-Za-z]+/g;
  let m;
  while ((m = regex.exec(text)) !== null) parts.push(m[0]);
  return parts;
}

function uniqueBy(arr, keyFn) {
  const seen = new Set();
  const out = [];
  for (const x of arr) {
    const k = keyFn(x);
    if (!seen.has(k)) { seen.add(k); out.push(x); }
  }
  return out;
}

function renderPreview(previewEl, text, selectedValue = null) {
  const tokens = tokenize(text || '');
  const html = tokens.map(tok => {
    if (/^[A-Za-z]+$/.test(tok)) {
      const { cleaned, value } = computeWordValue(tok);
      const active = selectedValue && value === selectedValue;
      return `<span class="chip${active ? ' on' : ''}" data-value="${value}">${escapeHtml(tok)}<small>${value}</small></span>`;
    }
    return escapeHtml(tok);
  }).join('');
  previewEl.innerHTML = html;
}

function extractWords(text) {
  const words = (text.match(/[A-Za-z]+/g) || []);
  return words.map(w => {
    const { cleaned, value } = computeWordValue(w);
    return { word: w, cleaned, value };
  }).filter(x => x.cleaned.length > 0);
}

function renderWordValues(el, words, onSelectValue) {
  const uniq = uniqueBy(words, x => x.cleaned);
  if (uniq.length === 0) { el.innerHTML = ''; return; }
  el.innerHTML = uniq.map(x => `<button class="chip" data-value="${x.value}" type="button">${escapeHtml(x.word)}<small>${x.value}</small></button>`).join(' ');
  for (const btn of el.querySelectorAll('button.chip')) {
    btn.addEventListener('click', () => {
      const v = parseInt(btn.getAttribute('data-value') || '0', 10);
      onSelectValue(v);
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const tsLocal = document.getElementById('ts-local');
  const moodStars = document.getElementById('mood-stars');
  const notes = document.getElementById('notes');
  const withAstro = document.getElementById('with-astro');
  const lat = document.getElementById('lat');
  const lon = document.getElementById('lon');
  const astroParams = document.getElementById('astro-params');
  const save = document.getElementById('save');
  const clear = document.getElementById('clear');
  const status = document.getElementById('status');
  const preview = document.getElementById('preview');
  const wordValues = document.getElementById('word-values');
  const addWordsBtn = document.getElementById('add-words');
  const dbStatus = document.getElementById('db-status');
  const matches = document.getElementById('matches');

  // Initialize fields
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const localStr = `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
  tsLocal.value = localStr;
  renderStars(moodStars, 0);
  lat.value = '37.1765';
  lon.value = '-94.3100';

  let selectedValue = null;

  function recompute() {
    const text = notes.value || '';
    const words = extractWords(text);
    renderWordValues(wordValues, words, async (v) => {
      selectedValue = v;
      renderPreview(preview, notes.value || '', selectedValue);
      matches.innerHTML = '<div class="result-row"><div class="result-label">Loading</div><div class="result-value">…</div></div>';
      try {
        const data = await fetchMatchesByValue(v);
        const list = data.matches || [];
        if (list.length === 0) {
          matches.innerHTML = '<div class="result-row"><div class="result-label">Matches</div><div class="result-value">No matches</div></div>';
        } else {
          const items = list.map(m => `<li><span class=\"chip\">${escapeHtml(m.text)}<small>${m.value}</small></span></li>`).join('');
          matches.innerHTML = `<div class=\"result-row\"><div class=\"result-label\">Matches</div><div class=\"result-value\">${list.length}</div></div><ul class=\"matches-list\">${items}</ul>`;
        }
      } catch (err) {
        matches.innerHTML = `<div class=\"result-row\"><div class=\"result-label\">Error</div><div class=\"result-value\">${escapeHtml(String(err.message || err))}</div></div>`;
      }
    });
    renderPreview(preview, text, selectedValue);
  }

  notes.addEventListener('input', recompute);
  recompute();

  withAstro.addEventListener('change', () => {
    astroParams.style.display = withAstro.checked ? 'flex' : 'none';
  });

  addWordsBtn.addEventListener('click', async () => {
    const words = uniqueBy(extractWords(notes.value || ''), x => x.cleaned);
    dbStatus.textContent = 'Saving…';
    try {
      for (const w of words) {
        await addPhrase(w.word);
      }
      dbStatus.textContent = 'Saved';
    } catch (err) {
      dbStatus.textContent = String(err.message || err);
    }
  });

  clear.addEventListener('click', () => {
    notes.value = '';
    status.textContent = '';
    selectedValue = null;
    recompute();
    notes.focus();
  });

  save.addEventListener('click', async () => {
    const text = (notes.value || '').trim();
    if (!text) { status.textContent = 'Enter some notes'; return; }
    status.textContent = 'Saving…';
    try {
      // Convert local datetime to UTC ISO
      const local = tsLocal.value ? new Date(tsLocal.value) : new Date();
      const iso = new Date(local.getTime() - (local.getTimezoneOffset() * 60000)).toISOString();
      const payload = {
        notes: text,
        mood: parseInt(moodStars.dataset.value || '0', 10) || null,
        timestamp: iso,
        with_astro: withAstro.checked,
      };
      if (withAstro.checked) {
        const latVal = parseFloat(lat.value || '');
        const lonVal = parseFloat(lon.value || '');
        if (!Number.isNaN(latVal)) payload.lat = latVal;
        if (!Number.isNaN(lonVal)) payload.lon = lonVal;
      }

      const res = await fetch('/api/journal/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Failed to save (${res.status})`);
      status.innerHTML = 'Saved. <a class="back" href="/calendar">View in Calendar</a>';

      // Optionally add words to DB after save
      try {
        const words = uniqueBy(extractWords(text), x => x.cleaned);
        for (const w of words) { await addPhrase(w.word); }
      } catch (_) { /* ignore */ }

    } catch (err) {
      status.textContent = String(err.message || err);
    }
  });
});

