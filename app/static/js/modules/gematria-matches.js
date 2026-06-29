import { CIPHER_META } from './gematria-ciphers.js';

export class GematriaMatches {
    constructor(containerId, options = {}) {
        this.container = document.getElementById(containerId);
        if (!this.container) return;

        const resolve = (sel) => {
            if (!sel) return null;
            if (sel.startsWith('#')) return document.querySelector(sel);
            return this.container.querySelector(sel);
        };

        this.listEl = resolve(options.listSelector) || this.container.querySelector('#matches-list');
        this.countBadge = resolve(options.countBadgeSelector) || this.container.querySelector('#match-count-badge');
        this.filterPos = resolve(options.posFilterSelector) || this.container.querySelector('#pos-filter');
        this.filterTense = resolve(options.tenseFilterSelector) || this.container.querySelector('#tense-filter');
        this.selectSort = resolve(options.sortSelector) || this.container.querySelector('#sort-select');

        this.data = [];
        this.activeCiphers = [];
        this.selection = new Set(); // Stores indices of selected items
        this.onSelectionChange = options.onSelectionChange || null;



        this.init();
    }

    init() {
        if (this.filterPos) {
            this.filterPos.addEventListener('change', () => this.render());
        }
        if (this.filterTense) {
            this.filterTense.addEventListener('change', () => this.render());
        }
        if (this.selectSort) {
            this.selectSort.addEventListener('change', () => this.sortAndRender());
        }

        // Global bridge for item clicks
        const instanceId = this.container.id || 'default';
        if (!window.GematriaMatchesInstances) window.GematriaMatchesInstances = {};
        window.GematriaMatchesInstances[instanceId] = this;
    }

    setMatches(matches) {
        this.data = matches || [];
        this.selection.clear(); // Clear selection on new data
        this.sortAndRender();
    }

    setActiveCiphers(ciphers) {
        this.activeCiphers = ciphers;
        this.render();
    }

    handleItemClick(index, event) {
        // Stop propagation if we clicked the text (which has its own handler)
        // But actually the text handler is for "Analysis" view, selection is on the row.

        const isMulti = event.ctrlKey || event.metaKey;

        if (isMulti) {
            if (this.selection.has(index)) this.selection.delete(index);
            else this.selection.add(index);
        } else {
            this.selection.clear();
            this.selection.add(index);
        }

        this.render();

        if (this.onSelectionChange) {
            const selectedItems = Array.from(this.selection).map(idx => this.data[idx]);
            this.onSelectionChange(selectedItems);
        }
    }

    sortAndRender() {
        const sortMode = this.selectSort ? this.selectSort.value : 'alpha';

        if (sortMode === 'popularity') {
            this.data.sort((a, b) => (b.freq || 0) - (a.freq || 0));
        } else if (sortMode === 'value') {
            this.data.sort((a, b) => (b.value || 0) - (a.value || 0));
        } else {
            // Includes 'cipher' and 'alpha' - default to alphabetical
            this.data.sort((a, b) => a.text.localeCompare(b.text));
        }
        this.render();
    }

    render() {
        if (!this.listEl) return;

        const sortMode = this.selectSort ? this.selectSort.value : 'alpha';
        const posMode = this.filterPos ? this.filterPos.value : 'all';
        const tenseMode = this.filterTense ? this.filterTense.value : 'all';

        const filtered = this.data.filter(item => {
            let posMatch = true;
            if (posMode !== 'all') {
                if (posMode === 'other') {
                    posMatch = !['NOUN', 'VERB', 'ADJ', 'ADV', 'PRON', 'PREP', 'INTJ'].includes(item.pos);
                } else {
                    posMatch = item.pos === posMode;
                }
            }

            let tenseMatch = true;
            if (tenseMode !== 'all') {
                tenseMatch = (item.tense === tenseMode);
            }

            return posMatch && tenseMatch;
        });

        if (this.countBadge) this.countBadge.textContent = filtered.length;

        if (filtered.length === 0) {
            this.listEl.innerHTML = '<div style="padding:20px; color:var(--muted); text-align:center;">No matches found.</div>';
            return;
        }

        const instanceId = this.container.id || 'default';

        if (sortMode === 'cipher') {
            // Group matches by the cipher(s) that triggered the match
            const groups = {};
            filtered.forEach(item => {
                const keys = (item.matched_ciphers && item.matched_ciphers.length > 0) ? item.matched_ciphers : ['none'];
                keys.forEach(k => {
                    if (!groups[k]) groups[k] = [];
                    groups[k].push(item);
                });
            });

            // Order groups by CIPHER_META order
            const sortedGroupKeys = Object.keys(CIPHER_META).filter(k => groups[k]);
            if (groups['none']) sortedGroupKeys.push('none');

            this.listEl.innerHTML = sortedGroupKeys.map(cipherKey => {
                const meta = CIPHER_META[cipherKey] || { label: 'OTHER', color: 'var(--muted)' };
                const headerHtml = `
                    <div style="padding: 6px 12px; font-size: 0.65em; font-weight: 800; text-transform: uppercase; letter-spacing: 1.5px; 
                                color: ${meta.color}; background: rgba(0,0,0,0.6); border-top: 1px solid var(--border); 
                                border-bottom: 1px solid var(--border); margin-top: 5px; position: sticky; top: 0; z-index: 2; 
                                backdrop-filter: blur(10px); display: flex; align-items: center; gap: 8px;">
                        <span style="width: 6px; height: 6px; border-radius: 50%; background: ${meta.color}; box-shadow: 0 0 5px ${meta.color};"></span>
                        ${meta.label} Matches
                    </div>`;
                const itemsHtml = groups[cipherKey].map(item => this.renderMatchItem(item, instanceId)).join('');
                return headerHtml + itemsHtml;
            }).join('');
        } else {
            this.listEl.innerHTML = filtered.map(item => this.renderMatchItem(item, instanceId)).join('');
        }
    }

    renderMatchItem(item, instanceId) {
        const originalIndex = this.data.indexOf(item);
        const isSelected = this.selection.has(originalIndex);

        const gridHtml = this.activeCiphers.map(cipherKey => {
            const val = this.getValueForCipher(item, cipherKey);
            const isMatch = item.matched_ciphers.includes(cipherKey);
            const meta = CIPHER_META[cipherKey] || { label: '?', color: 'var(--primary)' };

            const color = meta.color || 'var(--primary)';
            const style = isMatch
                ? `background: ${color}; color: #000; font-weight: 800; box-shadow: 0 0 10px ${color};`
                : `background: rgba(var(--primary-rgb), 0.05); border: 1px solid rgba(var(--primary-rgb), 0.2); color: ${color}; opacity: 0.6;`;

            return `
                <div style="${style} padding: 1px 6px; border-radius: 4px; font-size: 0.85em; transition: all 0.3s; display: flex; align-items: center; gap: 4px;" title="${cipherKey}">
                    <span style="opacity:0.7; font-size: 0.8em;">${meta.label}</span>
                    <span>${val}</span>
                </div>
            `;
        }).join('');

        return `
            <div class="match-item ${isSelected ? 'selected' : ''}" 
                 style="cursor:pointer; padding: 10px; border-bottom: 1px solid var(--border); background: rgba(255,255,255,0.01); transition: background 0.2s;"
                 onclick="window.GematriaMatchesInstances['${instanceId}'].handleItemClick(${originalIndex}, event)">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 6px;">
                    <div style="font-weight: 700; font-size: 1.05em; color: var(--text);">${this.escapeHtml(item.text)}</div>
                    <div style="font-size: 0.7em; color: var(--muted); text-transform: uppercase;">
                        ${item.pos || ''} ${(item.freq || 0) > 4 ? '★' : ''}
                    </div>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:4px; font-family: 'JetBrains Mono', monospace;">
                    ${gridHtml}
                </div>
            </div>
        `;
    }

    getValueForCipher(item, key) {
        const map = {
            englishOrdinal: 'value',
            englishExtended: 'val_extended',
            reverseOrdinal: 'val_reverse_ordinal',
            reverseExtended: 'val_reverse_extended',
            reduction: 'val_reduction',
            fullReduction: 'val_reduction',
            reverseReduction: 'val_reverse_reduction',
            primes: 'val_primes',
            septenary: 'val_septenary'
        };
        const col = map[key];
        const val = item[col];
        return (val !== undefined && val !== null) ? val : '-';
    }

    escapeHtml(s) {
        return s.toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
}
