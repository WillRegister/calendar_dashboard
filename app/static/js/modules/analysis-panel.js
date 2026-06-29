import { GematriaMatches } from './gematria-matches.js';
import { ActiveSession } from './active-session.js';
import { getValuesForText, CIPHER_META } from './gematria-ciphers.js';

/**
 * AnalysisPanel
 * Standalone class to manage the Analysis side panel.
 * Now acts as a secondary mini-calculator with direct input and focused filtering.
 */
export class AnalysisPanel {
    constructor(panelId, contentId) {
        this.panel = document.getElementById(panelId);
        this.content = document.getElementById(contentId);

        if (!this.panel || !this.content) return;

        this.currentText = '';
        this.matchesComponent = null;
        this.debounceTimer = null;
        this.focusedFilter = null; // { key, value, label }

        this.init();

        // Initial empty state render
        this.render();
    }

    init() {
        // Toggle logic: prevent click inside from closing, but handle close button
        const closeBtn = this.panel.querySelector('.close-btn') || this.panel.querySelector('#close-side-panel');
        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.close();
            });
        }

        // Open on click if collapsed (the peeking tab is part of this element)
        this.panel.addEventListener('click', () => {
            if (!this.panel.classList.contains('open')) {
                this.open();
            }
        });
    }

    open() {
        if (this.panel) this.panel.classList.add('open');
    }

    close() {
        if (this.panel) this.panel.classList.remove('open');
        // Clear highlights when closing analysis
        if (window.UIManager && window.UIManager.highlightValues) {
            window.UIManager.highlightValues(null);
        }
    }

    show(text) {
        this.currentText = text || '';
        this.focusedFilter = null; // Clear filter on fresh show
        this.render();
        this.open();
    }

    showMulti(items) {
        if (!items || items.length === 0) return;
        const text = items.map(i => i.text).join(' ');
        this.show(text);
    }

    render() {
        const text = this.currentText || '';
        const results = getValuesForText(text);

        const chips = Object.entries(CIPHER_META).map(([key, meta]) => {
            const res = results[key];
            const color = meta.color;
            const isFocused = this.focusedFilter && this.focusedFilter.key === key;

            // Highlight focused chip
            const background = isFocused ? color : 'rgba(var(--primary-rgb), 0.05)';
            const border = isFocused ? `2px solid ${color}` : `1px solid rgba(var(--primary-rgb), 0.2)`;
            const textColor = isFocused ? '#000' : color;
            const fontWeight = isFocused ? '800' : '400';
            const shadow = isFocused ? `0 0 15px ${color}` : 'none';

            const style = `background: ${background}; border: ${border}; color: ${textColor}; font-weight: ${fontWeight}; box-shadow: ${shadow}; cursor: pointer;`;

            return `<div class="cipher-card" data-key="${key}" data-value="${res.sum}" 
                         style="${style} padding: 4px 8px; border-radius: 4px; font-size: 0.85em; transition: all 0.3s; display: flex; align-items: center; gap: 4px;">
                        <span style="opacity:0.6; font-size: 0.9em;">${meta.label}</span>
                        <span style="font-weight: 700;">${res.sum}</span>
                    </div>`;
        }).join('');

        this.content.innerHTML = `
            <div class="panel-word-item" style="display:flex; flex-direction:column; gap:12px;">
                <div class="session-item" style="padding:15px; border:1px solid var(--border); border-radius:10px; background: rgba(255,255,255,0.03); display:flex; flex-direction:column; gap:12px;">
                    <div id="side-active-word" 
                         contenteditable="true"
                         spellcheck="false"
                         style="font-size: 1.3em; font-weight: 800; color: var(--text); outline: none; border-bottom: 2px solid var(--primary); align-self: flex-start; padding-bottom: 2px; min-width: 100px;">
                        ${this.escapeHtml(text) || '<span style="color:var(--muted); font-weight:400; font-style:italic;">Type here...</span>'}
                    </div>
                    
                    <div id="side-chip-container" style="display:flex; flex-wrap:wrap; gap:6px; font-family: 'JetBrains Mono', monospace;">
                        ${chips}
                    </div>

                    <div style="display: flex; gap: 8px; margin-top: 4px;">
                      <button id="side-add-session" class="btn-xs-outline" style="flex:1; font-size:0.7em; padding: 6px;">+ Session</button>
                      <button id="side-save-db" class="btn-xs-outline" style="flex:1; font-size:0.7em; padding: 6px;">Save DB</button>
                    </div>
                </div>
                
                <div id="side-save-status" style="font-size: 0.75em; text-align: center; height: 1em; color: var(--primary);"></div>

                <div id="side-panel-matches-container" style="margin-top: 10px; border-top: 1px dashed var(--border); padding-top: 15px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 15px;">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <div style="font-size: 0.75em; text-transform: uppercase; letter-spacing: 1.5px; color: var(--muted); font-weight: 700;" id="side-matches-label">
                                ${this.focusedFilter ? `Matches: ${this.focusedFilter.value} (${this.focusedFilter.label})` : 'Matches'}
                            </div>
                            <span id="side-match-count-badge" style="background: var(--primary); color: #000; font-size: 0.7em; padding: 1px 6px; border-radius: 999px; font-weight: 800;">0</span>
                        </div>
                        <div style="display:flex; gap: 4px;">
                            <select id="side-sort-select" class="input small" style="padding: 2px 4px; font-size: 0.75em; border-radius: 4px; background: var(--surface-1);">
                                <option value="alpha">A-Z</option>
                                <option value="cipher">Cipher</option>
                                <option value="popularity">Pop</option>
                                <option value="value">Val</option>
                            </select>
                            <select id="side-pos-filter" class="input small" style="padding: 2px 4px; font-size: 0.75em; width: 60px; border-radius: 4px; background: var(--surface-1);">
                                <option value="all">POS</option>
                                <option value="NOUN">Noun</option>
                                <option value="VERB">Verb</option>
                                <option value="ADJ">Adj</option>
                                <option value="ADV">Adv</option>
                                <option value="PRON">Pron</option>
                                <option value="PREP">Prep</option>
                                <option value="INTJ">Intj</option>
                                <option value="other">Oth</option>
                            </select>
                        </div>
                    </div>
                    <div id="side-matches-component-wrapper">
                         <!-- Modular Matches Component will be injected here -->
                    </div>
                </div>
            </div>
        `;

        // Instantiate internal matches component
        const matchesWrapper = this.content.querySelector('#side-matches-component-wrapper');
        matchesWrapper.innerHTML = `
            <div id="side-matches-component" style="display:flex; flex-direction:column;">
                <div id="matches-list" class="matches-list"></div>
            </div>
        `;

        this.matchesComponent = new GematriaMatches('side-matches-component', {
            sortSelector: '#side-sort-select',
            posFilterSelector: '#side-pos-filter',
            countBadgeSelector: '#side-match-count-badge',
            listSelector: '#matches-list',
            onSelectionChange: (selectedItems) => {
                if (selectedItems.length === 1) {
                    const text = selectedItems[0].text;
                    this.currentText = text;
                    this.focusedFilter = null; // Clear on cross-selection
                    const activeWord = this.content.querySelector('#side-active-word');
                    if (activeWord) {
                        activeWord.innerText = text;
                        this.updateUI(text);
                    }
                }
            }
        });

        this.matchesComponent.setActiveCiphers(Object.keys(CIPHER_META));

        // Initial highlights
        this.updateHighlights(results);

        // Load initial matches
        if (this.focusedFilter) {
            this.fetchMatches(null, { value: this.focusedFilter.value, cipher: this.focusedFilter.key });
        } else {
            this.fetchMatches(text);
        }

        // --- Interaction Logic ---
        const activeWord = this.content.querySelector('#side-active-word');
        activeWord.oninput = () => {
            const val = activeWord.innerText.trim();
            this.currentText = val;
            this.focusedFilter = null; // Typing clears specific filter
            this.updateUI(val);
        };

        // When focusing, clear placeholder or select all text
        activeWord.onfocus = () => {
            if (this.currentText === '') {
                activeWord.innerHTML = '';
            } else {
                setTimeout(() => {
                    const range = document.createRange();
                    range.selectNodeContents(activeWord);
                    const sel = window.getSelection();
                    sel.removeAllRanges();
                    sel.addRange(range);
                }, 10);
            }
        };

        activeWord.onblur = () => {
            if (activeWord.innerText.trim() === '') {
                activeWord.innerHTML = '<span style="color:var(--muted); font-weight:400; font-style:italic;">Type here...</span>';
            }
        };

        // Prevent newlines
        activeWord.onkeydown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                activeWord.blur();
            }
        };

        // Bind buttons
        this.content.querySelector('#side-add-session').onclick = () => {
            if (!this.currentText) return;
            ActiveSession.add(this.currentText);
            const status = this.content.querySelector('#side-save-status');
            status.textContent = 'Added to session!';
            status.style.color = 'var(--primary)';
            setTimeout(() => { if (status) status.textContent = ''; }, 2000);
        };

        this.content.querySelector('#side-save-db').onclick = async () => {
            const text = this.currentText;
            if (!text) return;

            const btn = this.content.querySelector('#side-save-db');
            const status = this.content.querySelector('#side-save-status');
            btn.disabled = true;
            status.textContent = 'Saving...';
            try {
                const res = await fetch('/api/phrases', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ text: text })
                });
                if (res.ok) {
                    status.textContent = 'Saved to database!';
                    status.style.color = 'var(--primary)';
                    this.fetchMatches(text);
                } else {
                    status.textContent = 'Error saving';
                }
            } catch (e) {
                status.textContent = 'Network error';
            } finally {
                btn.disabled = false;
                setTimeout(() => { if (status) status.textContent = ''; }, 2000);
            }
        };

        // Set up chip clicks (Re-apply initial toggle state if needed)
        this.bindChipClicks();
    }

    bindChipClicks() {
        const chipContainer = this.content.querySelector('#side-chip-container');
        if (!chipContainer) return;

        chipContainer.querySelectorAll('.cipher-card').forEach(card => {
            card.onclick = () => {
                const key = card.dataset.key;
                const val = card.dataset.value;
                const label = CIPHER_META[key]?.label || key;

                // Toggle logic
                if (this.focusedFilter && this.focusedFilter.key === key) {
                    // Turn it off
                    this.focusedFilter = null;
                } else {
                    // Turn it on (or switch)
                    this.focusedFilter = { key, value: val, label };
                }

                this.render(); // Full re-render to update chip styles and match labels
            };
        });
    }

    /**
     * Updates the chips and highlights inline for performance while typing
     */
    updateUI(text) {
        const results = getValuesForText(text);
        const chipContainer = this.content.querySelector('#side-chip-container');
        if (!chipContainer) return;

        // Update Chips inline
        chipContainer.innerHTML = Object.entries(CIPHER_META).map(([key, meta]) => {
            const res = results[key];
            const color = meta.color;
            const style = `background: rgba(var(--primary-rgb), 0.05); border: 1px solid rgba(var(--primary-rgb), 0.2); color: ${color}; cursor: pointer;`;

            return `<div class="cipher-card" data-key="${key}" data-value="${res.sum}" 
                         style="${style} padding: 4px 8px; border-radius: 4px; font-size: 0.85em; transition: all 0.3s; display: flex; align-items: center; gap: 4px;">
                        <span style="opacity:0.6; font-size: 0.9em;">${meta.label}</span>
                        <span style="font-weight: 700;">${res.sum}</span>
                    </div>`;
        }).join('');

        this.bindChipClicks();
        this.updateHighlights(results);

        // Debounce Matches
        if (this.debounceTimer) clearTimeout(this.debounceTimer);
        const hasValidData = text.length > 0 && (/[a-zA-Z]/.test(text) || /^\d+$/.test(text));
        if (hasValidData) {
            this.debounceTimer = setTimeout(() => {
                this.content.querySelector('#side-matches-label').textContent = `Matches`;
                this.fetchMatches(text);
            }, 500);
        } else {
            if (this.matchesComponent) this.matchesComponent.setMatches([]);
        }
    }

    updateHighlights(results) {
        if (window.UIManager && window.UIManager.highlightValues) {
            const values = this.focusedFilter
                ? [parseInt(this.focusedFilter.value, 10)]
                : Object.values(results).map(r => r.sum);
            window.UIManager.highlightValues(values);
        }
    }

    async fetchMatches(text, opts = {}) {
        if (!this.matchesComponent) return;

        const listContainer = this.content.querySelector('#matches-list');
        if (listContainer) listContainer.innerHTML = '<div style="color:var(--muted); font-style:italic; font-size: 0.85em; padding: 10px;">Loading matches...</div>';

        try {
            // Map JS keys to API keys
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

            const isNumeric = text && /^\d+$/.test(text);

            if (opts.value) {
                // If filtering by a specific chip, we only care about that value
                url = `/api/matches?value=${opts.value}&ciphers=${apiCiphers}&limit=all`;
            } else if (isNumeric) {
                url = `/api/matches?value=${text}&ciphers=${apiCiphers}&limit=all`;
            } else {
                url = `/api/matches?text=${encodeURIComponent(text)}&ciphers=${apiCiphers}&limit=all`;
            }

            const res = await fetch(url);
            const data = await res.json();

            let matches = data.matches || [];
            if (text && !isNumeric && !opts.value) {
                matches = matches.filter(m => m.text.toUpperCase() !== text.toUpperCase());
            }

            // Map API keys back to JS keys for highlighting in GematriaMatches
            const reverseMap = Object.fromEntries(Object.entries(keyMap).map(([k, v]) => [v, k]));

            const processed = matches.map(m => ({
                ...m,
                matched_ciphers: (m.matched_ciphers || []).map(k => reverseMap[k] || k)
            }));

            this.matchesComponent.setMatches(processed);
        } catch (e) {
            if (listContainer) listContainer.innerHTML = '<div style="color:var(--danger); font-size: 0.85em; padding: 10px;">Error loading matches.</div>';
        }
    }

    escapeHtml(s) {
        if (!s) return '';
        return s.toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
}
