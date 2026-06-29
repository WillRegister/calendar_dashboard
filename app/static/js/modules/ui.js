
/* UI Helpers */

export function formatMonthYear(d) {
    return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function phaseIcon(name) {
    switch (name) {
        case 'new': return '○';
        case 'full': return '●';
        case 'first_quarter': return '◑';
        case 'last_quarter': return '◐';
        case 'waxing_crescent': return '☽';
        case 'waning_crescent': return '☾';
        case 'waxing_gibbous': return '◑';
        case 'waning_gibbous': return '◐';
        default: return '◓';
    }
}

export function moodStars(mood) {
    if (!mood || mood < 1) return '';
    let out = '';
    for (let i = 1; i <= 5; i++) {
        out += `<span class="m ${i <= mood ? 'on' : ''}">★</span>`;
    }
    return `<span class="mood">${out}</span>`;
}

export function formatDeg(x) {
    return (Math.round((x || 0) * 100) / 100).toFixed(2);
}

export function unescapeHtml(text) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    return doc.documentElement.textContent;
}
