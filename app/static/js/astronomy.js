
function formatDeg(x) {
  return (Math.round(x * 1000) / 1000).toFixed(3);
}

let activeAstroInterval = null;
let lastPlanetData = null;
let lastHouseData = null;

const ZODIAC_SIGNS_DATA = [
  { name: 'Aries', glyph: '♈' },       // 0
  { name: 'Taurus', glyph: '♉' },      // 30
  { name: 'Gemini', glyph: '♊' },      // 60
  { name: 'Cancer', glyph: '♋' },      // 90
  { name: 'Leo', glyph: '♌' },        // 120
  { name: 'Virgo', glyph: '♍' },       // 150
  { name: 'Libra', glyph: '♎' },       // 180
  { name: 'Scorpio', glyph: '♏' },     // 210
  { name: 'Sagittarius', glyph: '♐' }, // 240
  { name: 'Capricorn', glyph: '♑' },   // 270
  { name: 'Aquarius', glyph: '♒' },    // 300
  { name: 'Pisces', glyph: '♓' }       // 330
];

function formatZodiac(deg) {
  const d = (deg % 360 + 360) % 360;
  const idx = Math.floor(d / 30);
  const sign = ZODIAC_SIGNS_DATA[idx];
  const signDeg = d - (idx * 30);

  return `${formatDeg(signDeg)}° ${sign.name} ${sign.glyph} <span style="color:var(--text-muted); font-size:0.9em;">(${formatDeg(d)}°)</span>`;
}

function renderAspectsGrid(data) {
  const longs = data.longitudes_deg || {};
  const aspects = data.aspects || [];

  const bodies = [
    { key: 'sun', label: 'Sun', glyph: '☉' },
    { key: 'moon', label: 'Moon', glyph: '☽' },
    { key: 'mercury', label: 'Merc', glyph: '☿' },
    { key: 'venus', label: 'Ven', glyph: '♀' },
    { key: 'mars', label: 'Mars', glyph: '♂' },
    { key: 'jupiter', label: 'Jup', glyph: '♃' },
    { key: 'saturn', label: 'Sat', glyph: '♄' },
  ];

  const aspectSyms = {
    conjunction: '☌',
    sextile: '⚹',
    square: '□',
    trine: '△',
    opposition: '☍'
  };

  const dateStr = data.utc ? new Date(data.utc).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';

  let html = `
    <div class="aspects-grid-container">
      <div class="aspects-grid-title">Aspects Grid: ${dateStr}</div>
      <table class="aspects-table">
        <thead>
          <tr>
            <th></th>
            ${bodies.map(b => `<th>${b.glyph}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
  `;

  bodies.forEach((b1, i) => {
    html += `<tr><td class="body-label">${b1.glyph} ${b1.label}</td>`;
    bodies.forEach((b2, j) => {
      const l1 = longs[b1.key];
      const l2 = longs[b2.key];

      if (i === j) {
        // Show current longitude on the diagonal (stacked)
        const d = (l1 % 360 + 360) % 360;
        const idx = Math.floor(d / 30);
        const sign = ZODIAC_SIGNS_DATA[idx];
        const signDeg = d - (idx * 30);

        html += `
          <td class="empty-cell diag-cell" style="line-height:1.2; padding: 6px 2px;">
            <div style="font-size:1.1em; font-weight:800; color:var(--accent);">${d.toFixed(2)}°</div>
            <div style="font-size:0.7em; color:var(--text-muted); margin-top:2px;">
              ${signDeg.toFixed(1)}° ${sign.glyph}<br/>${sign.name}
            </div>
          </td>`;
      } else {

        if (l1 === undefined || l2 === undefined) {
          html += `<td class="empty-cell">?</td>`;
          return;
        }

        let diff = Math.abs(l1 - l2);
        if (diff > 180) diff = 360 - diff;

        const aspect = aspects.find(a =>
          (a.p1 === b1.key && a.p2 === b2.key) ||
          (a.p1 === b2.key && a.p2 === b1.key)
        );

        let cellClass = 'aspect-cell';
        let content = `${Math.round(diff)}°`;

        if (aspect) {
          cellClass += ` aspect-${aspect.type.toLowerCase()}`;
          content = `
            <span class="aspect-glyph">${aspectSyms[aspect.type.toLowerCase()] || ''}</span>
            <span class="aspect-deg">${Math.round(diff)}°</span>
            <span class="aspect-orb">${aspect.orb.toFixed(1)}°</span>
          `;
        }

        html += `<td class="${cellClass}">${content}</td>`;
      }
    });
    html += `</tr>`;
  });

  html += `</tbody></table></div>`;
  return html;
}

function renderAstro(el, data, isHouseUpdate = false) {
  if (!data) { if (el) el.textContent = 'No data'; return; }

  // Update persistent state
  if (isHouseUpdate) {
    lastHouseData = data.houses;
  } else {
    lastPlanetData = data;
    if (data.houses) lastHouseData = data.houses;
  }

  const currentData = lastPlanetData || data;
  const longs = currentData.longitudes_deg || {};
  const moon = currentData.moon || {};
  const events = currentData.body_events || {};
  const houses = lastHouseData || currentData.houses;

  const bodies = [
    { key: 'sun', label: 'Sun', glyph: '\u2609', color: '#FFD700' },
    { key: 'moon', label: 'Moon', glyph: '\u263D', color: '#C0C0C0' },
    { key: 'mercury', label: 'Mercury', glyph: '\u263F', color: '#FFA500' },
    { key: 'venus', label: 'Venus', glyph: '\u2640', color: '#FF69B4' },
    { key: 'mars', label: 'Mars', glyph: '\u2642', color: '#FF4500' },
    { key: 'jupiter', label: 'Jupiter', glyph: '\u2643', color: '#9370DB' },
    { key: 'saturn', label: 'Saturn', glyph: '\u2644', color: '#4169E1' },
    { key: 'uranus', label: 'Uranus', glyph: '\u2645', color: '#40E0D0' },
    { key: 'neptune', label: 'Neptune', glyph: '\u2646', color: '#1E90FF' },
  ];

  let cardsHtml = '';

  bodies.forEach(b => {
    const lon = longs[b.key];
    if (typeof lon === 'undefined') return;

    let extraInfo = '';

    const distInfo = currentData.distances ? currentData.distances[b.key] : null;
    if (distInfo) {
      const val = distInfo.val;
      const unit = distInfo.unit;
      const trend = distInfo.trend;
      const arrow = trend === 'increasing' ? ' <i class="fas fa-arrow-up" style="color:var(--danger); font-size:0.8em;" title="Receding"></i>' : ' <i class="fas fa-arrow-down" style="color:var(--accent); font-size:0.8em;" title="Approaching"></i>';
      const fmtVal = unit === 'km' ? Math.round(val).toLocaleString() : val.toFixed(4);
      extraInfo += `<div class="info-row"><span>Distance:</span> <span>${fmtVal} ${unit}${arrow}</span></div>`;
    }

    const decs = currentData.declinations_deg;
    if (decs && decs[b.key] !== undefined) {
      const decVal = decs[b.key];
      extraInfo += `<div class="info-row"><span>Declination:</span> <span>${decVal.toFixed(2)}°</span></div>`;
    }

    if (b.key === 'moon') {
      extraInfo += `
            <div class="info-row"><span>Phase:</span> <span>${formatDeg(moon.phase_angle_deg)}°</span></div>
            <div class="info-row"><span>Illum:</span> <span>${Math.round(moon.fraction_illuminated * 100)}%</span></div>
          `;
    }

    const ev = events[b.key];
    if (ev) {
      if (ev.next) {
        let det = ev.next.details;
        if (ev.next.longitude !== undefined) {
          det += ` @ ${formatZodiac(ev.next.longitude)}`;
        }
        extraInfo += `<div class="info-row" title="${ev.next.event_date}">
                <span class="label-xs">Next ${ev.next.event_type}:</span> 
                <span class="value-xs">${det}</span>
             </div>`;
      }
      if (ev.prev) {
        let det = ev.prev.details;
        if (ev.prev.longitude !== undefined) {
          det += ` @ ${formatZodiac(ev.prev.longitude)}`;
        }
        extraInfo += `<div class="info-row" title="${ev.prev.event_date}">
                <span class="label-xs">Prev ${ev.prev.event_type}:</span> 
                <span class="value-xs">${det}</span>
             </div>`;
      }
    }

    cardsHtml += `
        <div class="astro-card" data-body="${b.key}" style="border-left: 4px solid ${b.color};">
            <div class="card-header">
                <span class="glyph" style="color:${b.color}; text-shadow: 0 0 10px ${b.color}44;">${b.glyph}</span>
                <span class="name">${b.label}</span>
                <span class="lon">${formatZodiac(lon)}</span>
            </div>
            <div class="card-body">
                ${extraInfo}
            </div>
        </div>
      `;
  });

  if (houses) {
    const homeFields = [
      { key: 'asc', label: 'Ascendant', dir: 'East (Rising)', icon: '🌅' },
      { key: 'mc', label: 'Midheaven', dir: 'Above (Zenith)', icon: '☀️' },
      { key: 'dsc', label: 'Descendant', dir: 'West (Setting)', icon: '🌇' },
      { key: 'ic', label: 'Imum Coeli', dir: 'Below (Nadir)', icon: '🌑' }
    ];

    let homeInfo = homeFields.map(f => `
      <div class="info-row" title="${f.label}: ${f.dir}">
        <span class="label-xs">${f.icon} ${f.label.substring(0, 3)}:</span>
        <span class="value-xs" style="font-size:0.9em; font-family:monospace;">${formatZodiac(houses[f.key])}</span>
      </div>
    `).join('');

    cardsHtml = `
      <div class="astro-card home-card" style="border: 1px solid var(--primary); background: rgba(var(--primary-rgb), 0.1);">
          <div class="card-header">
              <span class="glyph">🏠</span>
              <span class="name">Home</span>
              <span class="lon" style="font-size:0.7em;">${formatDeg(houses.lst_deg)}° LST</span>
          </div>
          <div class="card-body">
              ${homeInfo}
          </div>
      </div>
    ` + cardsHtml;
  }

  if (el) {
    // Check if we should use compact mode (e.g., in the calendar tab)
    const isCompact = el.id === 'astro-tab-results';

    el.innerHTML = `
        <div class="result-panel ${isCompact ? 'compact' : ''}">
          <div class="result-row"><div class="result-label">UTC</div><div class="result-value">${data.utc}</div></div>
          <div class="astro-grid ${isCompact ? 'compact' : ''}">
            ${cardsHtml}
          </div>
        </div>
      `;

    el.querySelectorAll('.astro-card').forEach(c => {
      c.addEventListener('click', () => {
        showPlanetDetails(c.getAttribute('data-body'));
      });
    });
  }

  const wheelEl = document.getElementById('wheel');
  if (window.AstroWheel && wheelEl) {
    const astroTab = document.getElementById('tab-astro');
    const wheelSize = astroTab ? 600 : 700;
    AstroWheel.render(wheelEl, {
      longitudes: longs,
      aspects: currentData.aspects,
      houses: houses,
      size: wheelSize,
      direction: 'clockwise'
    });

    const planets = wheelEl.querySelectorAll('.wheel-planet');
    planets.forEach(p => {
      p.addEventListener('click', () => {
        const body = p.getAttribute('data-body');
        showPlanetDetails(body);
      });
    });

    // Render Aspects Grid
    let gridTarget = document.getElementById('aspects-grid-target');

    if (!gridTarget) {
      gridTarget = document.createElement('div');
      gridTarget.id = 'aspects-grid-target';
      gridTarget.className = 'aspects-grid-wrapper';
      gridTarget.style.width = '100%';

      // Always place it under the wheel to be "below the wheel and to the left of the cards"
      wheelEl.parentNode.appendChild(gridTarget);
    }

    if (gridTarget) {
      if (astroTab) gridTarget.classList.add('compact');
      else gridTarget.classList.remove('compact');
      gridTarget.innerHTML = renderAspectsGrid(currentData);
    }
  }
}

async function showPlanetDetails(body) {
  let modal = document.getElementById('planet-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'planet-modal';
    modal.style.cssText = `
            position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
            background: rgba(10, 12, 18, 0.98); border: 1px solid var(--primary);
            padding: 25px; z-index: 1000; box-shadow: 0 0 50px rgba(0,0,0,0.8);
            max-width: 90%; width: 420px; border-radius: 12px;
            backdrop-filter: blur(20px); color: var(--text);
            font-family: 'Inter', sans-serif;
        `;
    document.body.appendChild(modal);
    const overlay = document.createElement('div');
    overlay.id = 'planet-overlay';
    overlay.style.cssText = `
            position: fixed; top: 0; left: 0; right: 0; bottom: 0;
            background: rgba(0,0,0,0.7); z-index: 999;
            backdrop-filter: blur(4px);
        `;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', () => {
      modal.remove(); overlay.remove();
    });
  } else {
    modal.innerHTML = 'Loading...';
  }

  try {
    const res = await fetch(`/api/astro/details?body=${encodeURIComponent(body)}`);
    const data = await res.json();

    let curLonHtml = '';
    if (data.current_longitude !== undefined) {
      curLonHtml = `<div style="font-size:1.1em; margin-bottom:10px;">
            <strong>Current:</strong> ${formatZodiac(data.current_longitude)}
         </div>`;
    }

    const fmtEv = (ev) => {
      if (!ev) return 'None found';
      let extra = '';
      if (ev.longitude !== undefined) {
        extra = `<br/>Pos: ${formatZodiac(ev.longitude)}`;
      }
      return `${ev.event_type} (${ev.details}) ${extra}<br/><small>${ev.event_date}</small>`;
    };

    modal.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 15px;">
                <h3 style="margin:0; text-transform:capitalize; color: var(--primary); font-size: 1.5em; letter-spacing: 1px;">${data.body} Details</h3>
                <button style="background:none; border:none; color:var(--muted); cursor:pointer; font-size: 1.5em;" onclick="document.getElementById('planet-modal').remove(); document.getElementById('planet-overlay').remove();">&times;</button>
            </div>
            <div style="height: 1px; background: linear-gradient(90deg, var(--primary), transparent); margin-bottom: 20px;"></div>
            
            ${curLonHtml}
            
            <div style="display:grid; grid-template-columns: 1fr; gap: 15px; margin-bottom: 20px;">
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                    <strong style="color:var(--primary); font-size: 0.8em; text-transform: uppercase; letter-spacing: 1px;">Next Event</strong>
                    <div style="margin-top: 8px; font-size: 0.95em;">${fmtEv(data.next_event)}</div>
                </div>
                <div style="background: rgba(255,255,255,0.03); padding: 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                    <strong style="color:var(--primary); font-size: 0.8em; text-transform: uppercase; letter-spacing: 1px;">Previous Event</strong>
                    <div style="margin-top: 8px; font-size: 0.95em;">${fmtEv(data.prev_event)}</div>
                </div>
            </div>
            
            <strong style="color:var(--primary); font-size: 0.8em; text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 10px;">Angular Separations</strong>
            <div style="max-height: 180px; overflow-y: auto; font-size: 0.9em; background: rgba(0,0,0,0.3); border: 1px solid var(--border); border-radius: 8px; padding: 10px;">
                ${(data.separations || []).map(s => `
                    <div style="display:flex; justify-content:space-between; margin-bottom:6px; padding-bottom: 4px; border-bottom: 1px solid rgba(255,255,255,0.03);">
                        <span style="font-weight: 500;">${s.body}</span>
                        <span style="font-family: 'JetBrains Mono', monospace;">
                           ${s.aspect ? `<span style="color:var(--primary); font-weight: bold;">${s.aspect}</span> ` : ''}
                           ${formatDeg(s.degrees)}°
                        </span>
                    </div>
                `).join('')}
            </div>
            
            <button class="btn primary" style="width:100%; margin-top:20px; font-weight: 600;" onclick="document.getElementById('planet-modal').remove(); document.getElementById('planet-overlay').remove();">Acknowledge</button>
        `;
  } catch (e) {
    modal.innerHTML = `Error: ${e.message}`;
  }
}

async function loadNow(params = {}) {
  const q = new URLSearchParams();
  if (params.lat) q.set('lat', params.lat);
  if (params.lon) q.set('lon', params.lon);
  if (params.elev_m) q.set('elev_m', params.elev_m);
  const res = await fetch('/api/astro/now' + (q.toString() ? ('?' + q.toString()) : ''));
  if (!res.ok) throw new Error('Failed to load');
  return res.json();
}

async function loadFor(ts, params = {}) {
  const p = new URLSearchParams({ timestamp: ts });
  if (params.lat) p.set('lat', params.lat);
  if (params.lon) p.set('lon', params.lon);
  if (params.elev_m) p.set('elev_m', params.elev_m);
  const res = await fetch('/api/astro/for?' + p.toString());
  if (!res.ok) throw new Error('Failed to load');
  return res.json();
}

window.addEventListener('DOMContentLoaded', async () => {
  const ts = document.getElementById('ts');
  const nowBtn = document.getElementById('now');
  const computeBtn = document.getElementById('compute');
  const status = document.getElementById('status');
  const astro = document.getElementById('astro');
  const lat = document.getElementById('lat');
  const lon = document.getElementById('lon');

  if (nowBtn && ts && computeBtn) {
    nowBtn.addEventListener('click', async () => {
      if (status) status.textContent = 'Loading…';
      try {
        const l = lat ? lat.value.trim() : undefined;
        const ln = lon ? lon.value.trim() : undefined;
        const data = await loadNow({ lat: l, lon: ln });

        const d = new Date(data.utc);
        const pad = n => n.toString().padStart(2, '0');
        const localIso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        ts.value = localIso;

        renderAstro(astro, data);
        if (status) status.textContent = '';
      } catch (err) { if (status) status.textContent = String(err.message || err); }
    });

    computeBtn.addEventListener('click', async () => {
      const s = ts.value;
      if (!s) { if (status) status.textContent = 'Select a date/time'; return; }

      const d = new Date(s);
      const iso = d.toISOString();

      if (status) status.textContent = 'Computing…';
      try {
        const l = lat ? lat.value.trim() : undefined;
        const ln = lon ? lon.value.trim() : undefined;
        const data = await loadFor(iso, { lat: l, lon: ln });
        renderAstro(astro, data);
        if (status) status.textContent = '';
      } catch (err) { if (status) status.textContent = String(err.message || err); }
    });

    try {
      if (lat) lat.value = '37.1765';
      if (lon) lon.value = '-94.3100';
      nowBtn.click();
    } catch (err) { if (status) status.textContent = String(err.message || err); }

    // Real-time Clock Toggle
    const rtToggle = document.getElementById('real-time-clock');
    if (rtToggle) {
      rtToggle.addEventListener('change', () => {
        if (rtToggle.checked) {
          activeAstroInterval = setInterval(async () => {
            try {
              const l = lat ? lat.value.trim() : undefined;
              const ln = lon ? lon.value.trim() : undefined;
              const data = await loadNow({ lat: l, lon: ln });
              renderAstro(astro, data, true);
            } catch (e) { }
          }, 1000);
        } else {
          if (activeAstroInterval) {
            clearInterval(activeAstroInterval);
            activeAstroInterval = null;
          }
        }
      });
    }
  }
});

// Global exports
window.loadNow = loadNow;
window.loadFor = loadFor;
window.renderAstro = renderAstro;
window.formatZodiac = formatZodiac;
window.formatDeg = formatDeg;
