import { ActiveSession } from './active-session.js';
import { getValuesForText, CIPHER_META } from './gematria-ciphers.js';

/**
 * ActiveSessionPanel
 * Modular UI component for the Active Session word list.
 */
export class ActiveSessionPanel {
    constructor(containerId, panelId) {
        this.containerId = containerId;
        this.panelId = panelId;
        this.container = document.getElementById(containerId);
        this.panel = document.getElementById(panelId);

        this.init();
        this.render(ActiveSession.getItems());
    }

    init() {
        // Subscribe to data changes
        ActiveSession.subscribe((items) => {
            this.render(items);
        });

        // Close button logic
        const closeBtn = document.getElementById('close-left-panel');
        if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.close();
            });
        }

        // Open on click if collapsed (peeking)
        this.panel.addEventListener('click', () => {
            if (!this.panel.classList.contains('open')) {
                this.open();
            }
        });

        // Global bridge for onclick handlers
        window.ActiveSessionPanel = {
            remove: (id) => ActiveSession.remove(id),
            select: (id) => this.handleSelect(id),
            open: () => this.open(),
            close: () => this.close()
        };
    }

    open() {
        if (this.panel) this.panel.classList.add('open');
    }

    close() {
        if (this.panel) this.panel.classList.remove('open');
    }

    handleSelect(id) {
        const items = ActiveSession.getItems();
        const item = items.find(w => w.id === id);
        if (!item) return;

        // Trigger global analysis via UIManager
        if (window.UIManager && window.UIManager.showAnalysis) {
            window.UIManager.showAnalysis(item.text);
        }
    }

    highlightValues(values) {
        this._highlightValues = values ? new Set(values) : null;
        this.render();
    }

    render(items) {
        if (!items) items = ActiveSession.getItems();

        // Re-locate container by ID in case it was replaced in the DOM
        const container = document.getElementById(this.containerId);
        if (!container) return;

        if (!items || items.length === 0) {
            container.innerHTML = '<div style="color:var(--muted); font-style:italic; padding:10px;">Session empty.</div>';
            return;
        }

        const hv = this._highlightValues;

        // Pre-compute values and check for matches to enable sorting
        let processed = items.map(item => {
            const results = getValuesForText(item.text);
            const hasMatch = hv ? Object.values(results).some(r => hv.has(r.sum)) : false;
            return { ...item, results, hasMatch };
        });

        // Dynamic Sorting: Bring matches to the top
        if (hv && hv.size > 0) {
            processed.sort((a, b) => {
                if (a.hasMatch && !b.hasMatch) return -1;
                if (!a.hasMatch && b.hasMatch) return 1;
                return 0; // Maintain relative order
            });
        }

        container.innerHTML = processed.map((w) => {
            const results = w.results;

            const chips = Object.entries(CIPHER_META).map(([key, meta]) => {
                const val = results[key].sum;
                const isMatch = hv && hv.has(val);
                const color = meta.color;
                const style = isMatch
                    ? `background: ${color}; color: #000; font-weight: 800; box-shadow: 0 0 10px ${color};`
                    : `background: rgba(var(--primary-rgb), 0.05); border: 1px solid rgba(var(--primary-rgb), 0.2); color: ${color};`;

                return `<div style="${style} padding: 2px 6px; border-radius: 4px; font-size: 0.95em; transition: all 0.3s;">
                            <span style="opacity:0.6; margin-right:4px;">${meta.label}</span>${val}
                        </div>`;
            }).join('');

            const itemStyle = w.hasMatch
                ? `background: rgba(var(--primary-rgb), 0.08); border-left: 4px solid var(--primary);`
                : `background: rgba(255,255,255,0.02);`;

            return `
            <div class="session-item" data-id="${w.id}" 
                 style="padding:12px; border-bottom:1px solid var(--border); display:flex; flex-direction:column; gap:10px; ${itemStyle} transition: all 0.3s;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                    <div style="cursor:pointer; flex-grow:1;" onclick="window.ActiveSessionPanel.select(${w.id})">
                        <div style="font-weight:700; color:var(--text); font-size: 1.05em; letter-spacing: 0.5px;">${this.escapeHtml(w.text)}</div>
                    </div>
                    <button class="remove-btn" onclick="window.ActiveSessionPanel.remove(${w.id})" 
                            style="background:none; border:none; color:var(--danger); cursor:pointer; padding:2px 6px; opacity:0.4; transition:opacity 0.2s; font-size: 1.4em; line-height:1;">
                        &times;
                    </button>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:6px; font-size:0.75em; font-family: 'JetBrains Mono', monospace;">
                    ${chips}
                </div>
            </div>
            `;
        }).join('');
    }

    escapeHtml(s) {
        return s.toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
}
