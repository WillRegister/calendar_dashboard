
/* API Module */

export async function fetchStats() {
    const res = await fetch('/api/journal/stats');
    if (!res.ok) throw new Error('Failed to load stats');
    return res.json();
}

export async function fetchEntries({ date = null, q = '', withAstro = false }) {
    const p = new URLSearchParams();
    if (date) p.set('date', date);
    if (q) p.set('q', q);
    if (withAstro) p.set('with_astro', '1');
    const res = await fetch('/api/journal/entries?' + p.toString());
    if (!res.ok) throw new Error('Failed to load entries');
    return res.json();
}

export async function fetchAstroCalendar(year, month) {
    // month is 0-based in JS; API expects 1-12
    const params = new URLSearchParams({ year: String(year), month: String(month + 1) });
    const res = await fetch('/api/astro/calendar?' + params.toString());
    if (!res.ok) throw new Error('Failed to load astro calendar');
    return res.json();
}

export async function fetchHistory(dateStr) {
    const res = await fetch(`/api/external/history?date=${dateStr}`);
    if (!res.ok) throw new Error("Failed to load history");
    return res.json();
}

export async function fetchNews(latest = true, dateStr = null, opts = {}) {
    let url = '/api/news/latest';
    if (!latest && dateStr) {
        url = '/api/news/archive';
    }

    const params = new URLSearchParams();
    if (dateStr) params.set('date', dateStr);
    if (opts.topic) params.set('topic', opts.topic);
    if (opts.geo) params.set('geo', opts.geo);
    if (opts.q) params.set('q', opts.q);

    const res = await fetch(`${url}?${params.toString()}`);
    if (!res.ok) throw new Error("Failed to load news");
    return res.json();
}

export async function fetchAstroForDate(dateStr) {
    // Backend expects 'timestamp' in ISO format
    const ts = dateStr.includes('T') ? dateStr : `${dateStr}T12:00:00Z`;
    const res = await fetch(`/api/astro/for?timestamp=${encodeURIComponent(ts)}&lat=37.1765&lon=-94.3100`);
    if (!res.ok) throw new Error("Failed to load astro data");
    return res.json();
}

export async function analyzeText(text) {
    const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
    });
    if (!res.ok) throw new Error("Failed to analyze text");
    return res.json();
}

export async function fetchResearch(query = 'all:science', limit = 20) {
    const params = new URLSearchParams({ q: query, limit: String(limit) });
    const res = await fetch('/api/research/search?' + params.toString());
    if (!res.ok) throw new Error("Failed to load research");
    return res.json();
}
