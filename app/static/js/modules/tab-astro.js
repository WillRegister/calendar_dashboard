
import { getState } from './state.js';

/* Astro Tab Logic */

let astroInterval = null;

export async function renderAstroTab(statusEl, resultsEl) {
    if (!resultsEl) return;

    // Check if live toggle is on
    const liveToggle = document.getElementById('astro-live-toggle');

    // Clear existing interval if any
    if (astroInterval) {
        clearInterval(astroInterval);
        astroInterval = null;
    }

    const updateAstro = async (isAuto = false) => {
        const state = getState();
        let dateStr = state.selectedDate;
        let isLive = liveToggle && liveToggle.checked;

        if (!dateStr || isLive) {
            const d = new Date();
            const pad = n => n.toString().padStart(2, '0');
            dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        }

        try {
            if (window.loadFor && window.renderAstro) {
                let data;
                if (isLive) {
                    data = await window.loadNow({ lat: '37.1765', lon: '-94.3100' });
                } else {
                    const [y, m, d] = dateStr.split('-').map(Number);
                    const dt = new Date(y, m - 1, d, 12, 0, 0); // Noon local
                    const iso = dt.toISOString();
                    data = await window.loadFor(iso, { lat: '37.1765', lon: '-94.3100' });
                }
                window.renderAstro(resultsEl, data);
            } else {
                resultsEl.innerHTML = '<div style="color:var(--danger); padding:20px;">Astronomy modules not loaded.</div>';
            }
            if (statusEl) statusEl.textContent = '';
        } catch (err) {
            if (statusEl) statusEl.textContent = 'Error: ' + err.message;
            if (!isAuto) resultsEl.innerHTML = `<div style="color:var(--danger); padding:20px;">Failed to load data: ${err.message}</div>`;
        }
    };

    // Initial load
    if (statusEl) statusEl.textContent = 'Loading astronomy data...';
    await updateAstro();

    // Setup listener for toggle
    if (liveToggle && !liveToggle.dataset.listenerBound) {
        liveToggle.addEventListener('change', () => {
            renderAstroTab(statusEl, resultsEl);
        });
        liveToggle.dataset.listenerBound = "true";
    }

    // Set interval if live is enabled
    if (liveToggle && liveToggle.checked) {
        astroInterval = setInterval(() => updateAstro(true), 2000);
    }
}
