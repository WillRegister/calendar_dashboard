
import { getState } from './state.js';
import { fetchEntries } from './api.js';
import { moodStars, formatDeg } from './ui.js';
import { setActiveArticle } from './panel-active.js';

/* Journal Tab Logic */

export async function renderJournalTab(containerEl, filterConfig = null) {
    containerEl.innerHTML = '<div class="result-panel">Loading...</div>';

    const state = getState();
    const { selectedDate, searchQuery } = state;

    // Filter Config default
    const cfg = filterConfig || getFilterConfigFromDOM();
    const needsAstro = (cfg.moon || cfg.events || cfg.aspects);
    const withAstro = needsAstro || document.getElementById('with-astro')?.checked;

    try {
        const data = await fetchEntries({
            date: selectedDate,
            q: searchQuery,
            withAstro
        });

        let results = data.entries || [];

        if (window.JournalFilter) {
            results = window.JournalFilter.filterEntries(results, cfg);
        }

        renderEntries(containerEl, results);

    } catch (err) {
        containerEl.innerHTML = `<div class="result-row">Error: ${String(err)}</div>`;
    }
}

function renderEntries(listEl, entries) {
    if (!entries || entries.length === 0) {
        listEl.innerHTML = '<div class="result-panel"><div class="result-row"><div class="result-label">Entries</div><div class="result-value">No entries</div></div></div>';
        return;
    }
    listEl.innerHTML = '';
    entries.forEach((e) => {
        const astro = e.astro;
        const astroHtml = astro ? `
            <div class="meta" style="margin-top:6px;">
                <span>Sun λ ${formatDeg(astro.longitudes_deg?.sun || 0)}°</span>
                · <span>Moon λ ${formatDeg(astro.longitudes_deg?.moon || 0)}°</span>
                · <span>Illum ${Math.round((astro.moon?.fraction_illuminated || 0) * 100)}%</span>
                · <span>Dist ${Math.round(astro.moon?.distance_km || 0).toLocaleString()} km</span>
                · <span>${astro.moon?.apsis_status || ''}</span>
            </div>` : '';

        const entryDiv = document.createElement('div');
        entryDiv.className = 'entry';
        entryDiv.style.cursor = 'pointer';
        entryDiv.innerHTML = `
            <div class="meta">
                <span>${e.date}${e.time ? (' · ' + e.time) : ''}</span>
                ${e.mood ? (' · ' + moodStars(e.mood)) : ''}
            </div>
            <div>${e.notes ? e.notes.replaceAll('<', '&lt;').replaceAll('>', '&gt;') : ''}</div>
            ${astroHtml}
        `;
        entryDiv.addEventListener('click', () => {
            setActiveArticle(e.notes || "", "Journal Entry", `${e.date} ${e.time || ''}`, e.date);
        });
        listEl.appendChild(entryDiv);
    });
}

export function getFilterConfigFromDOM() {
    const cfg = {};
    const fMoodMin = document.getElementById('f-mood-min');
    const fMoonPhase = document.getElementById('f-moon-phase');
    const fMoonIllum = document.getElementById('f-moon-illum');
    const fEvtPerigee = document.getElementById('f-evt-perigee');
    const fEvtApogee = document.getElementById('f-evt-apogee');
    const fAspectType = document.getElementById('f-aspect-type');

    if (!fMoodMin) return cfg;

    // Mood
    const minMood = parseInt(fMoodMin.value, 10);
    if (!isNaN(minMood)) {
        cfg.mood = { min: minMood };
    }

    // Moon
    const phase = fMoonPhase ? fMoonPhase.value : '';
    const illum = fMoonIllum ? parseInt(fMoonIllum.value, 10) : NaN;
    const illumOpEl = document.getElementById('f-moon-illum-op');
    const illumOp = illumOpEl ? illumOpEl.value : 'gte';

    if (phase || !isNaN(illum)) {
        cfg.moon = {};
        if (phase) cfg.moon.phase = phase;
        if (!isNaN(illum)) {
            if (illumOp === 'lte') cfg.moon.illumMax = illum;
            else cfg.moon.illumMin = illum;
        }
    }

    // Events
    const evtList = [];
    if (fEvtPerigee?.checked) evtList.push({ type: 'perigee', days: 3 });
    if (fEvtApogee?.checked) evtList.push({ type: 'apogee', days: 3 });
    if (evtList.length > 0) {
        cfg.events = { lunar: evtList };
    }

    // Aspects
    const aspType = fAspectType?.value;
    if (aspType) {
        cfg.aspects = { type: aspType };
    }

    return cfg;
}
