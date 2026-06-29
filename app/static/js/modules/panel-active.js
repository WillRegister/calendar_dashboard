
import { analyzeText, fetchAstroForDate } from './api.js';
import { unescapeHtml, formatDeg } from './ui.js';

/* Active Panel Logic */

export async function setActiveArticle(text, title = "Active Article", meta = "", dateStr = "") {
    if (!text) {
        resetActivePanel();
        return;
    }
    text = unescapeHtml(text);

    const panel = document.getElementById('active-item-panel');
    const content = document.getElementById('left-panel-content');
    if (!panel || !content) return;

    panel.classList.add('open');

    content.innerHTML = '<div style="color:var(--muted); padding:10px; font-style:italic;">Analyzing text...</div>';

    try {
        const tokens = await analyzeText(text);
        window.activeTokens = tokens; // For side panel consistency

        // Gematria
        const ciphers = ['ordinal', 'extended', 'reverse_ordinal', 'reverse_extended', 'reverse_reduction', 'primes', 'reduction'];
        const cleaned = window.cleanText ? window.cleanText(text, { ignoreSpaces: false, ignorePunct: true }) : text.toUpperCase();

        let gemHtml = '';
        if (window.computeCipher) {
            const results = {};
            ciphers.forEach(c => { results[c] = window.computeCipher(cleaned, c); });

            const gridConfig = [
                { k: 'ordinal', l: 'ORD' },
                { k: 'extended', l: 'EXT' },
                { k: 'reverse_ordinal', l: 'RO' },
                { k: 'reverse_extended', l: 'RE' },
                { k: 'reverse_reduction', l: 'RR' },
                { k: 'primes', l: 'PR' },
                { k: 'reduction', l: 'RED' }
            ];

            gemHtml = `
                <div class="gematria-grid" style="grid-template-columns: repeat(3, 1fr); gap: 4px; margin-top: 10px;">
                ${gridConfig.map(c => `
                    <div class="cipher-card" style="padding: 4px; background: rgba(255,255,255,0.05); border-radius: 4px; text-align: center;">
                    <span class="cipher-name" style="font-size: 9px; display: block; color: var(--muted);">${c.l}</span>
                    <span class="cipher-value" style="font-size: 13px; font-weight: bold; color: var(--text);">${results[c.k].sum}</span>
                    </div>
                `).join('')}
                </div>
            `;
        }

        content.innerHTML = `
            <div style="margin-bottom: 12px; border-bottom: 1px solid var(--border); padding-bottom: 10px; display:flex; justify-content:space-between; align-items:flex-start;">
                <div style="flex:1;">
                    <div style="font-weight:700; color:var(--primary); margin-bottom:4px; font-size: 1.1em;">${title}</div>
                    <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-top:5px;">
                        <div style="font-size:0.75em; color:var(--muted); text-transform: uppercase; letter-spacing:0.5px;">${meta}</div>
                        ${dateStr ? `<button id="btn-show-astro" class="btn-xs-outline" style="font-size:0.7rem; padding:2px 8px; border-color:var(--accent); color:var(--accent);">✨ Astro Chart</button>` : ''}
                    </div>
                </div>
                <button onclick="window.resetActivePanel()" class="btn small ghost" title="Close Analysis" style="padding: 2px 8px; font-size: 1.2em; color:var(--muted);">&times;</button>
            </div>
            <div id="left-analyzer-container" class="analyzed-content" style="font-size: 0.9em; line-height: 1.6; margin-bottom: 20px; max-height: 250px; overflow-y: auto;">
                <!-- WordAnalyzer renders here -->
            </div>

            <div style="border-top: 1px solid var(--border); padding-top: 10px; margin-bottom: 20px;">
                <div style="font-size: 0.7em; text-transform: uppercase; color: var(--muted); margin-bottom: 8px; letter-spacing: 0.5px;">Gematria Analysis</div>
                ${gemHtml}
            </div>

            <!-- Common Values Section -->
            ${renderCommonValues(tokens, text)}

            <!-- Active Session Section -->
            <div id="active-session-section" style="flex:1; display:flex; flex-direction:column; min-height:0; border-top: 1px solid var(--border); padding-top: 15px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                    <div style="font-size:0.75em; text-transform:uppercase; color:var(--primary); font-weight:600;">Active Session</div>
                    <button class="btn-xs-outline" onclick="window.ActiveSession.clear()" style="font-size:0.65rem;">Clear All</button>
                </div>
                <div id="session-words" style="flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:8px;">
                    <!-- Managed by ActiveSessionPanel instance -->
                </div>
            </div>

            <!-- Astro Modal Placeholder -->
            <div id="astro-modal-overlay" style="display:none; position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.7); z-index:9999; align-items:center; justify-content:center;">
                <div style="background:var(--surface-1); padding:20px; border-radius:8px; width:90%; max-width:500px; position:relative;">
                    <button id="close-astro-modal" style="position:absolute; top:10px; right:10px; border:none; background:none; color:var(--text); cursor:pointer;">✕</button>
                    <h4 style="margin-top:0;">Astrology Chart</h4>
                    <div style="margin-bottom:10px; font-size:0.8em; color:var(--muted);">Date: ${dateStr}</div>
                    <div id="active-astro-wheel-container" style="width:100%; aspect-ratio:1; display:flex; align-items:center; justify-content:center;">
                        Loading...
                    </div>
                    <div id="astro-planet-details" style="margin-top:10px; font-size:0.85em; min-height:50px; padding:10px; background:var(--bg); border-radius:4px;">
                        Click a planet to see details.
                    </div>
                </div>
            </div>
        `;

        if (window.WordAnalyzer) {
            window.WordAnalyzer.clearSelection();
            window.WordAnalyzer.render(tokens, 'left-analyzer-container');
        }

        // Re-trigger session panel render because the container was likely replaced
        if (window.UIManager && window.UIManager.renderSession) {
            window.UIManager.renderSession();
        }

        // Bind Astro Modal
        if (dateStr) bindAstroModal(dateStr);

    } catch (e) {
        content.innerHTML = `
            <div style="padding:20px; text-align:center;">
                <div style="color:var(--danger); margin-bottom:15px;">Analysis Error: ${e.message}</div>
                <button onclick="window.resetActivePanel()" class="btn small primary">Return to Session</button>
            </div>
        `;
        console.error(e);
    }
}

export function resetActivePanel() {
    const content = document.getElementById('left-panel-content');
    if (!content) return;

    // Reset to the default structure defined in calendar.html
    content.innerHTML = `
        <div id="active-session-section" style="flex:1; display:flex; flex-direction:column; min-height:0;">
            <div style="display:flex; justify-content:flex-end; align-items:center; margin-bottom:15px;">
                <button class="btn-xs-outline" onclick="window.ActiveSession.clear()" style="font-size:0.65rem;">Clear All</button>
            </div>
            <div id="session-words" style="flex:1; overflow-y:auto; display:flex; flex-direction:column; gap:8px;">
                <!-- Re-rendered by ActiveSessionPanel -->
            </div>
        </div>
    `;

    // Re-trigger the panel rendering
    if (window.UIManager && window.UIManager.renderSession) {
        window.UIManager.renderSession();
    }
}

window.resetActivePanel = resetActivePanel;

function renderCommonValues(tokens, text) {
    if (!window.computeCipher) return '';

    const valueCounts = {};
    const words = tokens && tokens.length > 0 ? tokens : (text ? text.split(/\s+/) : []);
    const ciphers = ['ordinal', 'extended', 'reverse_ordinal', 'reverse_extended', 'reverse_reduction', 'primes', 'reduction'];

    words.forEach(t => {
        const w = t.text || t;
        if (!w || w.length < 3) return;
        const stop = new Set(['the', 'and', 'for', 'that', 'this', 'with', 'from', 'have', 'was', 'were', 'are', 'but', 'not']);
        if (stop.has(w.toLowerCase())) return;

        const cl = window.cleanText(w, { ignoreSpaces: true, ignorePunct: true });
        if (!cl) return;

        ciphers.forEach(c => {
            const res = window.computeCipher(cl, c);
            if (res.sum > 0) valueCounts[res.sum] = (valueCounts[res.sum] || 0) + 1;
        });
    });

    const sorted = Object.entries(valueCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);
    if (sorted.length === 0) return '';

    return `
        <div style="border-top: 1px solid var(--border); padding-top: 15px; margin-bottom: 20px;">
            <div style="font-size:0.75em; text-transform:uppercase; color:var(--primary); font-weight:600; margin-bottom:8px;">Common Values</div>
            <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${sorted.map(([val, count]) => `
                    <div class="chip" style="font-size:0.8em; padding:2px 6px; background:rgba(255,255,255,0.05); border:1px solid var(--border); border-radius:4px; cursor:pointer;"
                            onclick="window.UIManager.showAnalysis('${val}')" title="Find matches for ${val}">
                        <span style="font-weight:bold; color:var(--text);">${val}</span>
                        <span style="font-size:0.8em; color:var(--muted); margin-left:4px;">x${count}</span>
                    </div>
                `).join('')}
            </div>
        </div>
     `;
}

function bindAstroModal(dateStr) {
    const btnShow = document.getElementById('btn-show-astro');
    const modal = document.getElementById('astro-modal-overlay');
    const close = document.getElementById('close-astro-modal');

    if (btnShow && modal) {
        btnShow.addEventListener('click', async () => {
            modal.style.display = 'flex';
            const container = document.getElementById('active-astro-wheel-container');
            const details = document.getElementById('astro-planet-details');

            try {
                const d = await fetchAstroForDate(dateStr);
                if (d.error) throw new Error(d.error);

                const longs = d.longitudes_deg || {};
                const houses = d.houses || null;

                if (window.AstroWheel) {
                    window.AstroWheel.render(container, {
                        size: 400,
                        longitudes: longs,
                        houses: houses,
                        aspects: d.aspects || [],
                        onClickPlanet: (bodyName) => {
                            const lon = longs[bodyName.toLowerCase()];
                            if (lon !== undefined) {
                                details.innerHTML = `
                                    <strong>${bodyName.toUpperCase()}</strong>: 
                                    ${window.formatZodiac ? window.formatZodiac(lon) : formatDeg(lon) + '°'} <br>
                                    <span style="opacity:0.7;">Longitude: ${formatDeg(lon)}°</span>
                                `;
                            }
                        }
                    });
                }
            } catch (err) {
                container.innerHTML = `<div style="color:red">Failed to load chart: ${err.message}</div>`;
            }
        });

        close.addEventListener('click', () => { modal.style.display = 'none'; });
        modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    }
}
