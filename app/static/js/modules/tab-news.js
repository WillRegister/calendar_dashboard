
import { getState } from './state.js';
import { fetchNews } from './api.js';
import { setActiveArticle } from './panel-active.js';

let currentTopic = 'AGGREGATE';
let currentGeo = null;

export function initNewsTab(loadingEl, listEl) {
    const topicSelect = document.getElementById('news-topic-select');
    if (topicSelect) {
        topicSelect.addEventListener('change', () => {
            currentTopic = topicSelect.value || null;
            renderNewsTab(loadingEl, listEl);
        });
    }
}

/* News Tab Logic */

export async function renderNewsTab(loadingEl, listEl) {
    const state = getState();
    const { selectedDate, searchQuery } = state;

    // Simplified: Just fetch the primary selected date for speed.
    const datesToFetch = [selectedDate || null];

    listEl.style.display = 'none';
    loadingEl.style.display = 'block';

    try {
        let allItems = [];

        // Fetch in parallel
        const promises = datesToFetch.map(async (d) => {
            let isLatest = true;
            let fDate = null;

            if (d) {
                const selDate = new Date(d + 'T00:00:00');
                const today = new Date();
                selDate.setHours(0, 0, 0, 0);
                today.setHours(0, 0, 0, 0);
                if (selDate < today) {
                    isLatest = false;
                    fDate = d;
                }
            }

            const data = await fetchNews(isLatest, fDate, {
                topic: currentTopic,
                geo: currentGeo,
                q: searchQuery
            });
            if (data.results) {
                if (datesToFetch.length > 1 && d) {
                    data.results.forEach(r => r._groupByDate = d);
                }
                return data.results;
            }
            return [];
        });

        const resultsArray = await Promise.all(promises);
        resultsArray.forEach(arr => allItems.push(...arr));

        // Deduplicate by URL
        const seen = new Set();
        allItems = allItems.filter(item => {
            if (!item.url) return true;
            if (seen.has(item.url)) return false;
            seen.add(item.url);
            return true;
        });

        // Filter by Search Query
        const q = (searchQuery || '').toLowerCase().trim();
        if (q) {
            allItems = allItems.filter(i => {
                const t = (i.title || i.headline?.main || '').toLowerCase();
                const s = (i.description || i.abstract || i.snippet || '').toLowerCase();
                return t.includes(q) || s.includes(q);
            });
        }

        // Sort by date desc
        allItems.sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));

        if (allItems.length === 0) {
            listEl.innerHTML = '<div style="padding:20px; text-align:center; color:var(--muted);">No news items found.</div>';
        } else {
            listEl.innerHTML = '';

            allItems.forEach(item => {
                const title = item.title || 'No Headline';
                let snippet = item.description || '';

                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = snippet;
                snippet = tempDiv.textContent || tempDiv.innerText || '';
                if (snippet === title) snippet = '';

                const url = item.url || '#';
                const dateStr = item.publishedAt || '';
                const sourceName = item.source ? item.source.name : '';

                const itemEl = document.createElement('div');
                itemEl.className = 'news-item';
                itemEl.style.cssText = 'display:block; margin-bottom:12px; border:1px solid var(--border); border-radius:8px; overflow:hidden; background:rgba(255,255,255,0.02);';

                itemEl.innerHTML = `
                    <div class="news-content" style="padding: 12px; cursor: pointer;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 8px;">
                            <a href="${url}" target="_blank" class="news-headline" 
                               style="color:var(--primary); font-weight:700; font-size: 1.1em; line-height: 1.3; text-decoration: none; border-bottom: 1px solid transparent; transition: border-color 0.2s;"
                               onmouseover="this.style.borderColor='var(--primary)'"
                               onmouseout="this.style.borderColor='transparent'"
                               onclick="event.stopPropagation();">
                                ${title} ↗
                            </a>
                        </div>
                        <div class="news-meta" style="margin-top:4px; font-size:0.8em; display:flex; justify-content:space-between; color: var(--muted); pointer-events: none;">
                           <span>${sourceName}</span>
                           <span>${new Date(dateStr).toLocaleDateString()}</span>
                        </div>
                        <div class="news-snippet" style="font-size:0.9em; margin-top:8px; color:var(--text); opacity:0.8; line-height: 1.5; pointer-events: none;">${snippet}</div>
                    </div>
                `;

                // Add active article listener
                itemEl.addEventListener('click', () => {
                    if (window.ActiveSessionPanel) window.ActiveSessionPanel.open();
                    setActiveArticle(snippet || title, title, sourceName, dateStr);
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
