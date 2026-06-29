import { cleanText, computeCipher, CIPHER_KEYS, CIPHER_META, getValuesForText } from './gematria-ciphers.js';
import { ActiveSession } from './active-session.js';
import { GematriaMatches } from './gematria-matches.js';
import { subscribe, getState } from './state.js';

export class GematriaCalculator {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        if (!this.container) return;

        this.activePhraseEl = this.container.querySelector('#calc-active-phrase');
        this.chipContainer = this.container.querySelector('#calculator-chip-container');
        this.addBtn = this.container.querySelector('#btn-add-calc');
        this.analyzeBtn = this.container.querySelector('#btn-analyze-calc');
        this.saveBtn = this.container.querySelector('#btn-save-calc');
        this.statusEl = this.container.querySelector('#calc-save-status');

        this.debounceTimer = null;

        // Initialize Matches Component
        this.matchesComponent = new GematriaMatches('gematria-matches-component', {
            onSelectionChange: (selectedItems) => {
                if (window.UIManager && window.UIManager.showAnalysis) {
                    if (selectedItems.length > 1) {
                        window.UIManager.showAnalysis(selectedItems.map(i => i.text).join(' '));
                    } else if (selectedItems.length === 1) {
                        window.UIManager.showAnalysis(selectedItems[0].text);
                    }
                }
            }
        });

        // Set all ciphers active by default for matches
        this.matchesComponent.setActiveCiphers(CIPHER_KEYS);

        this.init();
    }

    init() {
        // Subscribe to global search query
        subscribe((state) => {
            this.update(state.searchQuery);
        });

        if (this.addBtn) this.addBtn.onclick = () => this.addToSession();
        if (this.analyzeBtn) this.analyzeBtn.onclick = () => this.analyze();
        if (this.saveBtn) this.saveBtn.onclick = () => this.saveToDB();

        // Initial update with current state
        this.update(getState().searchQuery);
    }

    async saveToDB() {
        const query = getState().searchQuery;
        if (!query) return;

        const btn = this.saveBtn;
        const status = this.statusEl;
        if (btn) btn.disabled = true;
        if (status) status.textContent = 'Saving...';

        try {
            const res = await fetch('/api/phrases', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: query })
            });
            if (res.ok) {
                if (status) status.textContent = 'Saved!';
                this.update(query, true);
            } else {
                if (status) status.textContent = 'Error';
            }
        } catch (e) {
            if (status) status.textContent = 'Failed';
        } finally {
            setTimeout(() => { if (status) status.textContent = ''; if (btn) btn.disabled = false; }, 2000);
        }
    }

    update(rawText, forceMatches = false) {
        if (this.activePhraseEl) {
            this.activePhraseEl.textContent = rawText || 'Type in search...';
        }

        const trimmed = (rawText || '').trim();
        const hasInput = trimmed.length > 0;
        const allValues = getValuesForText(trimmed);

        // Render Chips
        if (this.chipContainer) {
            if (!hasInput) {
                this.chipContainer.innerHTML = '<div style="color:var(--muted); font-style:italic;">Initialize global search to calculate...</div>';
            } else {
                this.chipContainer.innerHTML = Object.entries(CIPHER_META).map(([key, meta]) => {
                    const res = allValues[key];
                    const color = meta.color;
                    const style = `background: rgba(var(--primary-rgb), 0.05); border: 1px solid rgba(var(--primary-rgb), 0.2); color: ${color};`;

                    return `<div class="cipher-card" data-key="${key}" data-value="${res.sum}" 
                                 style="${style} padding: 8px 12px; border-radius: 6px; font-size: 1em; transition: all 0.3s; display: flex; align-items: center; gap: 8px; flex: 1 1 140px; box-shadow: 0 4px 15px rgba(0,0,0,0.2);">
                                <span style="opacity:0.6; font-size: 0.85em;">${meta.label}</span>
                                <span style="font-weight: 800; font-size: 1.25em;">${res.sum}</span>
                            </div>`;
                }).join('');

                // Bind cipher chips for numerical search
                this.chipContainer.querySelectorAll('.cipher-card').forEach(card => {
                    card.style.cursor = 'pointer';
                    card.onclick = () => {
                        const val = card.dataset.value;
                        const key = card.dataset.key;
                        const label = CIPHER_META[key]?.label || key;
                        if (this.activePhraseEl) {
                            this.activePhraseEl.innerHTML = `${trimmed} <span style="color:var(--muted); font-size:0.5em; vertical-align:middle; margin-left:10px;">Filter: ${val} (${label})</span>`;
                        }
                        this.fetchMatches(null, { value: val, cipher: key });
                    };
                });
            }
        }

        // Debounce Match Fetch
        if (this.debounceTimer) clearTimeout(this.debounceTimer);
        const hasValidData = trimmed.length > 0 && (/[a-zA-Z]/.test(trimmed) || /^\d+$/.test(trimmed));
        if (hasValidData) {
            this.debounceTimer = setTimeout(() => this.fetchMatches(trimmed), 500);
        } else {
            if (this.matchesComponent) this.matchesComponent.setMatches([]);
        }
    }

    async fetchMatches(rawText, opts = {}) {
        if (!rawText && !opts.value) {
            if (this.matchesComponent) this.matchesComponent.setMatches([]);
            return;
        }

        try {
            // Map JS keys (camelCase) to API keys (snake_case)
            const keyMap = {
                englishOrdinal: 'ordinal',
                englishExtended: 'extended',
                reverseOrdinal: 'reverse_ordinal',
                reverseExtended: 'reverse_extended',
                reverseReduction: 'reverse_reduction',
                reduction: 'reduction',
                primes: 'primes',
                septenary: 'septenary'
            };

            const apiCiphers = Object.values(keyMap).join(',');
            let url = '';

            const isNumeric = rawText && /^\d+$/.test(rawText);

            if (opts.value) {
                url = `/api/matches?value=${opts.value}&ciphers=${apiCiphers}&limit=all`;
            } else if (isNumeric) {
                url = `/api/matches?value=${rawText}&ciphers=${apiCiphers}&limit=all`;
            } else {
                url = `/api/matches?text=${encodeURIComponent(rawText)}&ciphers=${apiCiphers}&limit=all`;
            }

            const res = await fetch(url);
            const data = await res.json();

            // The API returns 'matched_ciphers' using its keys (snake_case).
            // We need to map them back to JS keys for the UI to highlight correctly.
            const reverseMap = Object.fromEntries(Object.entries(keyMap).map(([k, v]) => [v, k]));

            const matches = (data.matches || []).map(m => {
                return {
                    ...m,
                    matched_ciphers: (m.matched_ciphers || []).map(apiK => reverseMap[apiK] || apiK)
                };
            });

            if (this.matchesComponent) {
                this.matchesComponent.setMatches(matches);
            }

        } catch (e) {
            console.error("Fetch Matches Error", e);
        }
    }

    addToSession() {
        const query = getState().searchQuery;
        if (!query) {
            console.warn("No query to add to session");
            return;
        }
        ActiveSession.add(query);
    }

    analyze() {
        const query = getState().searchQuery;
        if (!query) {
            console.warn("No query to analyze");
            return;
        }
        if (window.UIManager && window.UIManager.showAnalysis) {
            window.UIManager.showAnalysis(query);
        }
    }

    clear() {
        // No longer has local clear, relies on global search
    }
}
