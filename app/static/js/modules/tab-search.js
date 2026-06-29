
import { getState } from './state.js';
import { setActiveArticle } from './panel-active.js';

export async function renderSearchTab(loadingEl, listEl) {
    const state = getState();
    const q = (state.searchQuery || '').trim();

    if (!q || q.length < 2) {
        listEl.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted);">Enter at least 2 characters to search across everything.</div>';
        return;
    }

    loadingEl.style.display = 'block';
    listEl.style.display = 'none';

    try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        const results = data.results || [];

        if (results.length === 0) {
            listEl.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted);">No matches found for "' + q + '".</div>';
        } else {
            listEl.innerHTML = '';
            results.forEach(item => {
                const itemEl = document.createElement('div');
                itemEl.className = 'news-item'; // Reusing style for consistency
                itemEl.style.cursor = 'pointer';

                const typeLabel = `<span class="res-type ${item.type}" style="font-size:0.7em; padding:2px 6px; border-radius:4px; margin-right:8px; background:rgba(255,255,255,0.1); color:var(${item.type === 'journal' ? '--accent' : (item.type === 'news' ? '--primary' : '--text')})">${item.type.toUpperCase()}</span>`;
                const dateLabel = item.date ? `<span style="font-size:0.8em; color:var(--muted);">${item.date}</span>` : '';

                const safeSnippet = (item.snippet || item.title || '').replace(/`/g, '\\`').replace(/\$/g, '\\$');
                const safeTitle = (item.title || 'Untitled').replace(/`/g, '\\`').replace(/\$/g, '\\$');
                const safeType = (item.type || '').toUpperCase().replace(/`/g, '\\`').replace(/\$/g, '\\$');
                const safeDate = (item.date || '').replace(/`/g, '\\`').replace(/\$/g, '\\$');

                itemEl.innerHTML = `
                    <div class="news-content" style="padding: 12px; cursor: pointer;" 
                         onclick="window.ActiveSessionPanel && window.ActiveSessionPanel.open(); setActiveArticle(\`${safeSnippet}\`, \`${safeTitle}\`, \`${safeType}\`, \`${safeDate}\`)">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                ${typeLabel} 
                                ${item.url && item.url !== '#' ? `
                                    <a href="${item.url}" target="_blank" class="news-headline" 
                                       style="color:var(--primary); font-weight:700; text-decoration:none; border-bottom:1px solid transparent;"
                                       onmouseover="this.style.borderColor='var(--primary)'"
                                       onmouseout="this.style.borderColor='transparent'"
                                       onclick="event.stopPropagation();">${item.title} $\nearrow$</a>
                                ` : `<span class="news-headline" style="font-weight:700;">${item.title}</span>`}
                            </div>
                            ${dateLabel}
                        </div>
                        <div class="news-snippet" style="font-size:0.9em; line-height:1.4; opacity:0.8; pointer-events:none;">${item.snippet || ''}</div>
                    </div>
                `;

                listEl.appendChild(itemEl);
            });
        }
    } catch (e) {
        listEl.innerHTML = `<div style="color:var(--danger); padding:20px;">Error: ${e.message}</div>`;
    } finally {
        loadingEl.style.display = 'none';
        listEl.style.display = 'flex';
    }
}
