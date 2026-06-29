
import { subscribe, getState, setState, getSelectedDate, setSelectedDate } from './state.js';
import { updateMonth } from './calendar.js';
import { renderJournalTab } from './tab-journal.js';
import { renderHistoryTab, initHistoryTab } from './tab-history.js';
import { renderNewsTab, initNewsTab } from './tab-news.js';
import { renderResearchTab, initResearchTab } from './tab-research.js';
import { renderAstroTab } from './tab-astro.js';
import { renderSearchTab } from './tab-search.js';
import { SearchFilter } from './search-filter.js';
import { GematriaCalculator } from './gematria-component.js';

/* Main Entry Point */

document.addEventListener('DOMContentLoaded', async () => {

    // UI References
    const monthTitle = document.getElementById('month-title');
    const grid = document.getElementById('calendar-grid');
    const prev = document.getElementById('prev-month');
    const next = document.getElementById('next-month');
    const selectedDateEl = document.getElementById('selected-date');

    // Initialize Component
    window.searchFilter = new SearchFilter();

    // Initialize Search/Filter Subscription
    let searchDebounce = null;
    window.searchFilter.onUpdate((s) => {
        setState({ searchQuery: s.query });

        if (searchDebounce) clearTimeout(searchDebounce);
        searchDebounce = setTimeout(() => {
            updateView();
        }, 300);
    });

    // State Initialization
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    // Navigation
    prev.addEventListener('click', () => {
        const s = getState();
        let { month, year } = s;
        month -= 1;
        if (month < 0) { month = 11; year -= 1; }
        setState({ month, year });
        updateMonth(grid, monthTitle);
    });

    next.addEventListener('click', () => {
        const s = getState();
        let { month, year } = s;
        month += 1;
        if (month > 11) { month = 0; year += 1; }
        setState({ month, year });
        updateMonth(grid, monthTitle);
    });

    // Clear Date
    const clearDateBtn = document.getElementById('clear-date-btn');
    if (clearDateBtn) {
        clearDateBtn.addEventListener('click', () => {
            setSelectedDate(null);
        });
    }

    // Anchor Distance Initialization
    const anchorInput = document.getElementById('anchor-date-input');
    const anchorToday = document.getElementById('anchor-today-btn');
    if (anchorInput) {
        anchorInput.value = localStorage.getItem('calendar_anchor_date') || '';
        anchorInput.addEventListener('change', () => {
            localStorage.setItem('calendar_anchor_date', anchorInput.value);
            setState({}); // Trigger refresh
        });
    }
    if (anchorToday && anchorInput) {
        anchorToday.addEventListener('click', () => {
            const now = new Date();
            const val = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            anchorInput.value = val;
            localStorage.setItem('calendar_anchor_date', val);
            setState({});
        });
    }

    // Tab Switching
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            btn.classList.add('active');

            const target = btn.getAttribute('data-tab');
            const tabEl = document.getElementById(`tab-${target}`);
            if (tabEl) tabEl.classList.add('active');

            updateView();
        });
    });

    // Sub-tabs (History)
    const historySubTabs = document.getElementById('history-subtabs');
    const historyList = document.getElementById('history-list');
    const historyLoading = document.getElementById('history-loading');

    initHistoryTab(historyLoading, historyList, historySubTabs);

    const newsList = document.getElementById('news-list');
    const newsLoading = document.getElementById('news-loading');
    initNewsTab(newsLoading, newsList);

    const researchList = document.getElementById('research-list');
    const researchLoading = document.getElementById('research-loading');
    initResearchTab(researchLoading, researchList);

    // Initialize Calculator for its tab
    new GematriaCalculator('gematria-calculator-component');

    const panelLeft = document.getElementById('active-item-panel');
    const panelRight = document.getElementById('side-panel');

    if (panelLeft) {
        document.getElementById('close-left-panel')?.addEventListener('click', () => panelLeft.classList.remove('open'));
        panelLeft.addEventListener('click', (e) => {
            if (!panelLeft.classList.contains('open')) panelLeft.classList.add('open');
        }, true);
    }
    if (panelRight) {
        document.getElementById('close-side-panel')?.addEventListener('click', () => panelRight.classList.remove('open'));
        panelRight.addEventListener('click', (e) => {
            if (!panelRight.classList.contains('open')) panelRight.classList.add('open');
        }, true);
    }

    /* -- Subscriptions -- */
    subscribe((state) => {
        if (selectedDateEl) selectedDateEl.textContent = state.selectedDate || '—';

        if (state.selectedDate) {
            const d = new Date(state.selectedDate + 'T00:00:00');
            const year = d.getFullYear();
            const oneDay = 1000 * 60 * 60 * 24;

            // DOY
            const start = new Date(year, 0, 0);
            const doy = Math.round((d - start) / oneDay);
            const totalDays = ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
            const remaining = totalDays - doy;

            // Seasons (Approximate dates for calculation)
            const v = new Date(year, 2, 20);
            const s = new Date(year, 5, 21);
            const a = new Date(year, 8, 22);
            const w = new Date(year, 11, 21);

            const daysSince = (target) => Math.round((d - target) / oneDay);
            const daysTo = (target) => Math.round((target - d) / oneDay);

            /**
             * Helper to find the next occurrence of a seasonal event.
             */
            const getNextSeason = (month, day) => {
                const target = new Date(year, month, day);
                if (daysTo(target) < 0) {
                    return new Date(year + 1, month, day);
                }
                return target;
            };

            const nextVernal = getNextSeason(2, 20);
            const nextSummer = getNextSeason(5, 21);
            const nextAutumn = getNextSeason(8, 22);
            const nextWinter = getNextSeason(11, 21);

            // Days since Vernal
            let dVernal = daysSince(v);
            if (dVernal < 0) dVernal = daysSince(new Date(year - 1, 2, 20));

            const setVal = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.textContent = val;
            };

            setVal('meta-doy', doy);
            setVal('meta-remaining', remaining);
            setVal('meta-vernal', `${dVernal}d (${(dVernal / 7).toFixed(1)}w)`);
            setVal('meta-summer', `${daysTo(nextSummer)}d`);
            setVal('meta-autumn', `${daysTo(nextAutumn)}d`);
            setVal('meta-winter', `${daysTo(nextWinter)}d`);
            setVal('meta-spring-next', `${daysTo(nextVernal)}d`);

            // Numerology
            const monthVal = d.getMonth() + 1;
            const dayVal = d.getDate();
            const yearFull = d.getFullYear();
            const yearShort = yearFull % 100;
            const yearCentury = Math.floor(yearFull / 100);
            setVal('meta-num-full', `${monthVal}+${dayVal}+${yearCentury}+${yearShort} = ${monthVal + dayVal + yearCentury + yearShort}`);
            setVal('meta-num-short', `${monthVal}+${dayVal}+${yearShort} = ${monthVal + dayVal + yearShort}`);

            // Distance to Anchor
            const anchorVal = anchorInput ? anchorInput.value : '';
            if (anchorVal) {
                const aDate = new Date(anchorVal + 'T00:00:00');
                const diff = (d - aDate);
                const absDays = Math.abs(Math.round(diff / oneDay));
                const sign = diff >= 0 ? '+' : '-';
                setVal('meta-distance', `${sign}${absDays}d ${absDays > 6 ? '(' + (absDays / 7).toFixed(1) + 'w)' : ''}`);
            } else {
                setVal('meta-distance', '—');
            }
        } else {
            ['meta-doy', 'meta-remaining', 'meta-vernal', 'meta-summer', 'meta-autumn', 'meta-winter', 'meta-spring-next', 'meta-num-full', 'meta-num-short', 'meta-distance'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = '—';
            });
        }

        updateView();
    });

    // Initial Load
    await updateMonth(grid, monthTitle);

    // Select today if valid
    setSelectedDate(todayStr);
});


async function updateView() {
    const activeTabBtn = document.querySelector('.tab-btn.active');
    const activeTab = activeTabBtn ? activeTabBtn.getAttribute('data-tab') : 'journal';

    if (activeTab === 'journal') {
        const el = document.getElementById('entries');
        await renderJournalTab(el);
    }
    else if (activeTab === 'history') {
        const list = document.getElementById('history-list');
        const load = document.getElementById('history-loading');
        await renderHistoryTab(load, list);
    }
    else if (activeTab === 'news') {
        const list = document.getElementById('news-list');
        const load = document.getElementById('news-loading');
        await renderNewsTab(load, list);
    }
    else if (activeTab === 'research') {
        const list = document.getElementById('research-list');
        const load = document.getElementById('research-loading');
        await renderResearchTab(load, list);
    }
    else if (activeTab === 'astro') {
        const status = document.getElementById('astro-tab-status');
        const res = document.getElementById('astro-tab-results');
        await renderAstroTab(status, res);
    }
    else if (activeTab === 'search') {
        const list = document.getElementById('search-results-list');
        const load = document.getElementById('search-loading');
        await renderSearchTab(load, list);
    }
    else if (activeTab === 'events') {
        await renderEventsTab();
    }
}

async function renderEventsTab() {
    const list = document.getElementById('events-list');
    if (!list) return;

    const state = getState();
    const date = state.selectedDate;
    if (!date) {
        list.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted);">Select a date to view events.</div>';
        return;
    }

    try {
        const res = await fetch(`/api/calendar/events?date=${date}`);
        const events = await res.json();

        if (!events || events.length === 0) {
            list.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted);">No events for this date.</div>';
        } else {
            list.innerHTML = events.map(ev => `
                <div class="news-card" style="margin-bottom:10px; border-left: 3px solid var(--primary);">
                    <div style="display:flex; justify-content:space-between; align-items:start;">
                        <h4 style="margin:0; color:var(--text);">${ev.title}</h4>
                        <span style="font-size:0.7em; color:var(--muted);">${ev.event_time || ''}</span>
                    </div>
                    <p style="font-size:0.85em; color:var(--muted); margin:5px 0 0 0;">${ev.description || ''}</p>
                    <div style="margin-top:12px; display:flex; flex-wrap:wrap; gap:8px;">
                        <button class="btn-xs-outline" onclick="window.saveSessionToEvent(${ev.id}, '${ev.title.replace(/'/g, "\\'")}')" title="Save current active session phrases to this event">
                            💾 Save Session
                        </button>
                        ${ev.session_id ? `
                        <button class="btn-xs-outline" style="border-color:var(--primary); color:var(--primary);" onclick="window.loadSessionFromEvent(${ev.session_id})" title="Load saved session words into active list">
                            📂 Load Session
                        </button>` : ''}
                        <button class="btn-xs-outline" onclick="window.deleteEvent(${ev.id})" style="color:var(--danger); border-color:rgba(255,0,0,0.2);">Delete</button>
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        list.innerHTML = `<div style="color:var(--danger); padding:20px;">Error loading events: ${err.message}</div>`;
    }

    await renderSavedSessions();
}

async function renderSavedSessions() {
    const list = document.getElementById('saved-sessions-list');
    if (!list) return;

    try {
        const res = await fetch('/api/sessions');
        const sessions = await res.json();

        if (!sessions || sessions.length === 0) {
            list.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted);">No saved sessions yet.</div>';
        } else {
            list.innerHTML = sessions.map(s => `
                <div class="news-card" style="margin-bottom:10px; border-left: 3px solid var(--accent);">
                    <div style="display:flex; justify-content:space-between; align-items:start;">
                        <h4 style="margin:0; color:var(--text);">${s.name}</h4>
                        <span style="font-size:0.7em; color:var(--muted);">${new Date(s.created_at).toLocaleDateString()}</span>
                    </div>
                    <div style="margin-top:10px; display:flex; gap:8px;">
                        <button class="btn-xs-outline" style="border-color:var(--primary); color:var(--primary);" onclick="window.loadSessionFromEvent(${s.id})">📂 Load</button>
                        <button class="btn-xs-outline" style="color:var(--danger); border-color:rgba(255,0,0,0.2);" onclick="window.deleteSession(${s.id})">Delete</button>
                    </div>
                </div>
            `).join('');
        }
    } catch (err) {
        list.innerHTML = `<div style="color:var(--danger); padding:20px;">Error: ${err.message}</div>`;
    }
}

window.deleteSession = async (id) => {
    if (!confirm("Delete this saved session?")) return;
    await fetch(`/api/sessions/${id}`, { method: 'DELETE' });
    renderSavedSessions();
};

document.getElementById('refresh-sessions-btn')?.addEventListener('click', renderSavedSessions);

/* Event Management Handlers */
window.deleteEvent = async (id) => {
    if (!confirm("Delete this event?")) return;
    await fetch(`/api/calendar/events/${id}`, { method: 'DELETE' });
    updateView();
};

window.saveSessionToEvent = async (eventId, eventTitle) => {
    const items = window.ActiveSession.getItems();
    if (items.length === 0) {
        alert("Active session is empty. Add some words first.");
        return;
    }
    const name = `Session for ${eventTitle}`;
    try {
        const res = await window.ActiveSession.saveToDB(name, eventId);
        if (res.status === 'success') {
            alert("Session saved and linked to event!");
            updateView();
        } else {
            alert("Error saving session: " + (res.error || 'Unknown error'));
        }
    } catch (e) {
        alert("Failed to save session: " + e.message);
    }
};

window.loadSessionFromEvent = async (sessionId) => {
    if (!confirm("This will replace your current active session. Continue?")) return;
    try {
        const success = await window.ActiveSession.loadFromDB(sessionId);
        if (success) {
            if (window.ActiveSessionPanel) window.ActiveSessionPanel.open();
        } else {
            alert("Failed to load session data.");
        }
    } catch (e) {
        alert("Error loading session: " + e.message);
    }
};

document.getElementById('open-add-event-modal')?.addEventListener('click', () => {
    const state = getState();
    if (state.selectedDate) {
        document.getElementById('event-date').value = state.selectedDate;
    }
    document.getElementById('event-modal').classList.add('open');
});

document.querySelectorAll('.close-modal, .modal-overlay').forEach(el => {
    el.addEventListener('click', (e) => {
        if (e.target === el || el.classList.contains('close-modal')) {
            document.getElementById('event-modal').classList.remove('open');
        }
    });
});

document.getElementById('save-event-btn')?.addEventListener('click', async () => {
    const title = document.getElementById('event-title').value;
    const description = document.getElementById('event-desc').value;
    const event_date = document.getElementById('event-date').value;
    const event_time = document.getElementById('event-time').value;

    if (!title || !event_date) {
        alert("Title and date are required");
        return;
    }

    const res = await fetch('/api/calendar/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, event_date, event_time })
    });

    if (res.ok) {
        document.getElementById('event-modal').classList.remove('open');
        document.getElementById('event-title').value = '';
        document.getElementById('event-desc').value = '';
        updateView();
    } else {
        alert("Failed to save event");
    }
});
