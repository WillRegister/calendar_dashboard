import { getState } from './state.js';
import { fetchResearch } from './api.js';
import { setActiveArticle } from './panel-active.js';

let currentQuery = 'all:science';

export function initResearchTab(loadingEl, listEl) {
    // Local search removed in favor of global search
}

export async function renderResearchTab(loadingEl, listEl) {
    const state = getState();
    const { searchQuery } = state;

    listEl.style.display = 'none';
    loadingEl.style.display = 'block';

    try {
        // Use global searchQuery for arXiv
        let q = searchQuery || 'all:science';

        const data = await fetchResearch(q, 30);
        const allItems = data.results || [];

        if (allItems.length === 0) {
            listEl.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted);">No research papers found.</div>';
        } else {
            listEl.innerHTML = '';
            allItems.forEach(item => {
                const title = item.title || 'Untitled Paper';
                const summary = item.summary || '';
                const authors = item.authors || 'Unknown Authors';
                const url = item.url || '#';
                const dateStr = item.published_at || '';
                const category = item.category || '';

                const itemEl = document.createElement('div');
                itemEl.className = 'news-item'; // Reuse same aesthetic
                itemEl.style.display = 'block';
                itemEl.style.marginBottom = '12px';
                itemEl.style.border = '1px solid var(--border)';
                itemEl.style.borderRadius = '10px';
                itemEl.style.overflow = 'hidden';
                itemEl.style.background = 'rgba(255,255,255,0.02)';

                const safeSummary = (summary || '').replace(/`/g, '\\`').replace(/\$/g, '\\$');
                const safeTitle = (title || 'Untitled').replace(/`/g, '\\`').replace(/\$/g, '\\$');
                const safeAuthors = (authors || '').replace(/`/g, '\\`').replace(/\$/g, '\\$');
                const safeDate = (dateStr || '').replace(/`/g, '\\`').replace(/\$/g, '\\$');

                itemEl.innerHTML = `
                    <div class="news-content" style="padding: 15px; cursor: pointer;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 8px;">
                            <a href="${url}" target="_blank" class="news-headline" 
                               style="color:var(--accent); font-weight:700; font-size: 1.1em; line-height: 1.3; text-decoration: none; border-bottom: 2px solid transparent; transition: border-color 0.2s;"
                               onmouseover="this.style.borderColor='var(--accent)'"
                               onmouseout="this.style.borderColor='transparent'"
                               onclick="event.stopPropagation();">
                                ${title} ↗
                            </a>
                        </div>
                        <div class="news-meta" style="margin-top:6px; font-size:0.85em; display:flex; flex-direction:column; gap:4px; pointer-events: none;">
                           <div style="color:var(--text); font-weight: 500;">${authors}</div>
                           <div style="display:flex; justify-content:space-between; opacity:0.6; font-size:0.9em;">
                               <span>${category}</span>
                               <span>${new Date(dateStr).toLocaleDateString()}</span>
                           </div>
                        </div>
                        <div class="news-snippet" style="font-size:0.9em; margin-top:10px; color:var(--text); opacity:0.8; line-height: 1.5; pointer-events: none; display:-webkit-box; -webkit-line-clamp:4; -webkit-box-orient:vertical; overflow:hidden;">${summary}</div>
                    </div>
                `;

                // Add active article listener
                itemEl.addEventListener('click', () => {
                    if (window.ActiveSessionPanel) window.ActiveSessionPanel.open();
                    setActiveArticle(summary || title, title, authors, dateStr);
                });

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
