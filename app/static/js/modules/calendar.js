
import { getState, setState, setSelectedDate } from './state.js';
import { fetchAstroCalendar } from './api.js';
import { formatMonthYear, phaseIcon } from './ui.js';

/* Calendar Logic */

function daysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
}

function getWeekNumber(d) {
    d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    var weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return weekNo;
}

function getDayOfYear(date) {
    const start = new Date(date.getFullYear(), 0, 0);
    const diff = date - start;
    const oneDay = 1000 * 60 * 60 * 24;
    return Math.round(diff / oneDay);
}

function getDaysInYear(year) {
    return ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0) ? 366 : 365;
}

export async function updateMonth(gridEl, titleEl) {
    const state = getState();
    titleEl.textContent = formatMonthYear(new Date(state.year, state.month, 1));

    try {
        const astro = await fetchAstroCalendar(state.year, state.month);
        setState({
            astroDates: astro.dates || {},
            ingressEvents: astro.ingress || {},
            moonPhases: (astro.moon && astro.moon.phases) ? astro.moon.phases : {},
            moonApsides: (astro.moon && astro.moon.apsides) ? astro.moon.apsides : {}
        });
    } catch (err) {
        console.error("Failed to load calendar astro data", err);
        setState({
            astroDates: {},
            ingressEvents: {},
            moonPhases: {},
            moonApsides: {}
        });
    }

    renderCalendar(gridEl);
}

function renderCalendar(grid) {
    const state = getState();
    const { year, month, selectedDate, datesWithCounts, astroDates, moonPhases, moonApsides, ingressEvents } = state;

    grid.innerHTML = '';

    // Header with WN + Days (Monday Start)
    const dow = ['WN', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
    dow.forEach(d => {
        const el = document.createElement('div');
        el.className = 'dow';
        if (d === 'WN') el.style.opacity = '0.3';
        el.textContent = d;
        grid.appendChild(el);
    });

    const first = new Date(year, month, 1);
    const rawFd = first.getDay(); // 0=Su, 1=Mo...
    // Adjust for Monday Start (Mo=0, Tu=1... Su=6)
    const fd = (rawFd + 6) % 7;

    const dim = daysInMonth(year, month);
    const prevDim = daysInMonth(year, (month + 11) % 12);
    const totalDaysInYear = getDaysInYear(year);

    // Leading days
    for (let i = 0; i < fd; i++) {
        const n = prevDim - fd + 1 + i;
        if (i === 0) {
            // Add Week Number for first row
            const wn = document.createElement('div');
            wn.className = 'col-wn';
            const dForWn = new Date(year, month, 1 - fd);
            wn.textContent = getWeekNumber(dForWn);
            grid.appendChild(wn);
        }
        const el = document.createElement('div');
        el.className = 'day other';
        el.textContent = n;
        grid.appendChild(el);
    }

    // Days this month
    for (let d = 1; d <= dim; d++) {
        const dateObj = new Date(year, month, d);
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

        // At start of week, add WN col
        if ((fd + d - 1) % 7 === 0) {
            const wn = document.createElement('div');
            wn.className = 'col-wn';
            wn.textContent = getWeekNumber(dateObj);
            grid.appendChild(wn);
        }

        const el = document.createElement('button');
        el.className = 'day';
        el.type = 'button';
        el.textContent = String(d);

        // Tooltip for DOY / Remaining + Astro Events
        const doy = getDayOfYear(dateObj);
        const rem = totalDaysInYear - doy;
        let tooltip = `Day ${doy} of ${totalDaysInYear} (${rem} left)`;

        const count = datesWithCounts[dateStr] || 0;
        const astroEvts = (astroDates && astroDates[dateStr]) || null;
        if (astroEvts && astroEvts.length > 0) {
            tooltip += `\nEvents: ${astroEvts.join(', ')}`;
        }
        el.title = tooltip;

        const isSelected = selectedDate === dateStr || (state.selectedDates && state.selectedDates.includes(dateStr));
        if (isSelected) el.classList.add('selected');

        const phaseName = moonPhases ? moonPhases[dateStr] : null;
        const apsides = moonApsides && moonApsides[dateStr] ? moonApsides[dateStr] : [];

        // Icons row
        if (phaseName || (apsides && apsides.length > 0)) {
            el.appendChild(document.createElement('br'));
            if (phaseName) {
                const phaseSpan = document.createElement('span');
                phaseSpan.className = 'moon-phase';
                phaseSpan.textContent = phaseIcon(phaseName);
                phaseSpan.title = phaseName.replace(/_/g, ' ');
                el.appendChild(phaseSpan);
            }
            if (apsides && apsides.length > 0) {
                apsides.forEach(kind => {
                    const a = document.createElement('span');
                    a.className = 'moon-apsis ' + kind;
                    a.textContent = (kind === 'perigee' ? 'P' : 'A');
                    a.title = kind;
                    el.appendChild(a);
                });
            }
        }

        // Journal + Events row
        if (count > 0 || (astroEvts && astroEvts.length > 0)) {
            el.appendChild(document.createElement('br'));
            if (count > 0) {
                const dot = document.createElement('span');
                dot.className = 'dot';
                dot.textContent = '●';
                el.appendChild(dot);
            }
            if (astroEvts && astroEvts.length > 0) {
                const star = document.createElement('span');
                star.className = 'dot astro';
                star.textContent = '★';
                star.title = astroEvts.join(', ');
                el.appendChild(star);
            }
        }

        // Astro Ingress Bars
        if (ingressEvents && ingressEvents[dateStr]) {
            const barContainer = document.createElement('div');
            barContainer.className = 'astro-bars-container';
            ingressEvents[dateStr].forEach(ev => {
                const bar = document.createElement('div');
                bar.className = 'astro-bar';
                bar.setAttribute('data-sign', ev.sign);
                bar.setAttribute('data-tooltip', `${ev.body} enters ${ev.sign}`);
                barContainer.appendChild(bar);
            });
            el.appendChild(barContainer);
        }

        // Click Handler (Multi-select Logic)
        el.addEventListener('click', (e) => {
            const s = getState();
            let newSelection = s.selectedDates ? [...s.selectedDates] : [];

            if (e.shiftKey && s.selectedDate) {
                const start = new Date(s.selectedDate);
                const end = new Date(dateStr);
                const startDate = start < end ? start : end;
                const endDate = start < end ? end : start;
                newSelection = [];
                for (let curr = new Date(startDate); curr <= endDate; curr.setDate(curr.getDate() + 1)) {
                    newSelection.push(`${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(curr.getDate()).padStart(2, '0')}`);
                }
                setSelectedDate(dateStr);
                setState({ selectedDates: newSelection, selectionMode: 'range' });
            } else if (e.ctrlKey || e.metaKey) {
                if (newSelection.includes(dateStr)) {
                    newSelection = newSelection.filter(item => item !== dateStr);
                } else {
                    newSelection.push(dateStr);
                }
                setSelectedDate(dateStr);
                setState({ selectedDates: newSelection, selectionMode: 'multi' });
            } else {
                setSelectedDate(dateStr);
                setState({ selectedDates: [dateStr], selectionMode: 'single' });
            }
            updateMonth(grid, document.getElementById('month-title'));
        });

        grid.appendChild(el);
    }

    // Trailing days
    const totalRendered = grid.children.length - 8; // Subtract headers
    const remainder = (totalRendered % 8); // 1 wn + 7 days
    if (remainder !== 0) {
        for (let i = 0; i < (8 - remainder); i++) {
            const el = document.createElement('div');
            el.className = 'day other';
            el.textContent = String(i + 1);
            grid.appendChild(el);
        }
    }
}
