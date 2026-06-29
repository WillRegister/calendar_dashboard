
import { getState } from './state.js';
import { fetchHistory } from './api.js';
import { setActiveArticle } from './panel-active.js';

/* History Tab Logic */

let currentHistoryData = null;
let activeSubTab = 'all';

export async function initHistoryTab(loadingEl, listEl, subTabsEl) {
    // Bind sub-tabs
    if (subTabsEl) {
        const subBtns = subTabsEl.querySelectorAll('.sub-tab-btn');
        subBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                subBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                activeSubTab = btn.getAttribute('data-sub');
                renderHistoryItems(listEl);
            });
        });
    }
}

export async function renderHistoryTab(loadingEl, listEl) {
    const state = getState();
    const { selectedDate } = state;

    if (!selectedDate) {
        listEl.innerHTML = '<div style="color:var(--muted); padding:20px; text-align:center;">Select a date to view historical events.</div>';
        return;
    }

    listEl.style.display = 'none';
    loadingEl.style.display = 'block';

    try {
        const data = await fetchHistory(selectedDate);
        currentHistoryData = data;
        renderHistoryItems(listEl);
    } catch (e) {
        listEl.innerHTML = `<div style="color:var(--danger);">Error loading history: ${e.message}</div>`;
        listEl.style.display = 'flex';
    } finally {
        loadingEl.style.display = 'none';
        if (listEl.innerHTML) listEl.style.display = 'flex';
    }
}

function renderHistoryItems(listEl) {
    const data = currentHistoryData;
    const state = getState(); // For Search Query
    if (!data) return;

    let items = [];
    if (data.data) {
        if (data.data.Events) items = items.concat(data.data.Events.map(i => ({ ...i, type: 'event' })));
        if (data.data.Births) items = items.concat(data.data.Births.map(i => ({ ...i, type: 'birth' })));
        if (data.data.Deaths) items = items.concat(data.data.Deaths.map(i => ({ ...i, type: 'death' })));
    } else if (data.raw) {
        listEl.innerHTML = `<div class="history-item"><div class="history-text">${data.raw}</div></div>`;
        listEl.style.display = 'flex';
        return;
    }

    // Sub-tab Filter
    if (activeSubTab !== 'all') {
        items = items.filter(i => i.type === activeSubTab);
    }

    // Search Query Filter
    const q = (state.searchQuery || '').toLowerCase().trim();
    if (q) {
        items = items.filter(i => (i.text || '').toLowerCase().includes(q) || (i.year || '').toString().includes(q));
    }

    if (items.length === 0) {
        listEl.innerHTML = '<div style="padding:20px;">No events found for this filter.</div>';
    } else {
        listEl.innerHTML = '';
        items.forEach((item) => {
            let yearDisplay = item.year;
            if (!yearDisplay || yearDisplay === 'undefined') {
                const match = (item.text || '').match(/^(\d+(?:\s?BC)?)/);
                if (match) yearDisplay = match[1];
                else yearDisplay = '—';
            }

            const originalText = item.text || 'No description';
            const displayHtml = item.html || originalText;

            const itemDiv = document.createElement('div');
            itemDiv.className = `history-item ${item.type}`;
            itemDiv.innerHTML = `
                <div class="history-header">
                    <span class="history-year">${yearDisplay}</span>
                    <small style="text-transform:uppercase; font-size:0.7em; opacity:0.6;">${item.type}</small>
                </div>
                <div class="history-original-content">${displayHtml}</div>
            `;

            const monthDay = state.selectedDate ? state.selectedDate.substring(5) : '';
            let dateStr = null;
            if (item.year && monthDay) {
                // Pad year to 4 digits for ISO compliance (e.g. 82 -> 0082)
                let y = item.year.toString().replace(/\D/g, ''); // just digits
                if (y.length < 4) y = y.padStart(4, '0');
                dateStr = `${y}-${monthDay}`;
            }

            itemDiv.addEventListener('click', () => {
                setActiveArticle(originalText, `History ${item.type}`, `${yearDisplay}`, dateStr);
            });
            listEl.appendChild(itemDiv);
        });
    }
    listEl.style.display = 'flex';
}
