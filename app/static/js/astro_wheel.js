// Simple reusable zodiac wheel renderer
// Usage: AstroWheel.render(containerElement, { longitudes, size, direction })
// - longitudes: { sun, moon, mercury, venus, mars, jupiter, saturn, uranus, neptune }
// - size: px size of square SVG (default 420)
// - direction: 'clockwise' or 'ccw' (default 'clockwise')
(function () {
  const ZODIAC_SIGNS = [
    { name: 'Aries', glyph: '\u2648' },
    { name: 'Taurus', glyph: '\u2649' },
    { name: 'Gemini', glyph: '\u264A' },
    { name: 'Cancer', glyph: '\u264B' },
    { name: 'Leo', glyph: '\u264C' },
    { name: 'Virgo', glyph: '\u264D' },
    { name: 'Libra', glyph: '\u264E' },
    { name: 'Scorpio', glyph: '\u264F' },
    { name: 'Sagittarius', glyph: '\u2650' },
    { name: 'Capricorn', glyph: '\u2651' },
    { name: 'Aquarius', glyph: '\u2652' },
    { name: 'Pisces', glyph: '\u2653' },
  ];

  const PLANET_GLYPHS = {
    sun: '\u2609',
    moon: '\u263D',
    mercury: '\u263F',
    venus: '\u2640',
    mars: '\u2642',
    jupiter: '\u2643',
    saturn: '\u2644',
    uranus: '\u2645',
    neptune: '\u2646',
  };

  function deg2rad(d) { return d * Math.PI / 180; }

  function polar(cx, cy, r, lonDeg, direction) {
    const lon = ((lonDeg % 360) + 360) % 360; // normalize
    const theta = direction === 'ccw' ? (Math.PI + deg2rad(lon)) : (Math.PI - deg2rad(lon));
    const x = cx + r * Math.cos(theta);
    const y = cy - r * Math.sin(theta);
    return [x, y];
  }

  function createSvg(w, h) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.classList.add('astro-wheel');
    return svg;
  }

  function line(x1, y1, x2, y2, cls) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    el.setAttribute('x1', x1); el.setAttribute('y1', y1);
    el.setAttribute('x2', x2); el.setAttribute('y2', y2);
    if (cls) el.setAttribute('class', cls);
    return el;
  }

  function circle(cx, cy, r, cls) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    el.setAttribute('cx', cx); el.setAttribute('cy', cy); el.setAttribute('r', r);
    if (cls) el.setAttribute('class', cls);
    return el;
  }

  function text(x, y, str, cls, anchor = 'middle') {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    el.setAttribute('x', x); el.setAttribute('y', y);
    el.setAttribute('text-anchor', anchor);
    if (cls) el.setAttribute('class', cls);
    el.textContent = str;
    return el;
  }

  function render(container, opts) {
    const el = (container instanceof Element) ? container : document.querySelector(container);
    if (!el) return;
    const size = opts.size || 420;
    const dir = opts.direction || 'clockwise';
    const longs = opts.longitudes || {};
    el.innerHTML = '';

    const svg = createSvg(size, size);
    el.appendChild(svg);
    const cx = size / 2, cy = size / 2;
    const R = size * 0.44; // outer radius
    const Rmid = R * 0.82; // sign label radius
    const Rtick = R * 0.98; // degree tick text radius
    const Rplanet = R * 0.65; // planet glyph radius

    // Background circle
    svg.appendChild(circle(cx, cy, R, 'wheel-outer'));

    // 12 divisions and labels
    for (let i = 0; i < 12; i++) {
      const lon = i * 30;
      const [x1, y1] = polar(cx, cy, 0, lon, dir);
      const [x2, y2] = polar(cx, cy, R, lon, dir);
      svg.appendChild(line(x1, y1, x2, y2, 'wheel-division'));

      // Sign label at sector center
      const midLon = lon + 15;
      const [sx, sy] = polar(cx, cy, Rmid, midLon, dir);
      const sign = ZODIAC_SIGNS[i];
      const t = text(sx, sy + 5, sign.glyph, 'wheel-sign');
      t.setAttribute('title', sign.name);
      svg.appendChild(t);
    }

    // Degree labels: 0, 30, 60... 330
    for (let lon = 0; lon < 360; lon += 30) {
      const displayLon = lon === 0 ? "0" : String(lon);
      const [tx, ty] = polar(cx, cy, Rtick, lon, dir);
      const lbl = text(tx, ty, displayLon, 'wheel-degree-major');
      lbl.style.fill = 'var(--accent)';
      lbl.style.fontWeight = '800';
      lbl.style.fontSize = (size * 0.03) + 'px';
      svg.appendChild(lbl);
    }

    // --- Houses / Axes ---
    const houses = opts.houses;
    if (houses) {
      const Raxis = R * 0.95;
      const Rlabel = R * 1.05;

      // ASC - DSC (Horizon)
      if (houses.asc != null && houses.dsc != null) {
        const [x1, y1] = polar(cx, cy, Raxis, houses.asc, dir);
        const [x2, y2] = polar(cx, cy, Raxis, houses.dsc, dir);
        const l = line(x1, y1, x2, y2, 'house-axis horizon');
        l.style.stroke = 'var(--primary)';
        l.style.strokeDasharray = '4,4';
        l.style.opacity = '0.6';
        svg.appendChild(l);

        // Labels
        const [lx1, ly1] = polar(cx, cy, Rlabel, houses.asc, dir);
        svg.appendChild(text(lx1, ly1, 'ASC', 'axis-label asc'));
        const [lx2, ly2] = polar(cx, cy, Rlabel, houses.dsc, dir);
        svg.appendChild(text(lx2, ly2, 'DSC', 'axis-label dsc'));
      }

      // MC - IC (Meridian)
      if (houses.mc != null && houses.ic != null) {
        const [x1, y1] = polar(cx, cy, Raxis, houses.mc, dir);
        const [x2, y2] = polar(cx, cy, Raxis, houses.ic, dir);
        const l = line(x1, y1, x2, y2, 'house-axis meridian');
        l.style.stroke = 'gold';
        l.style.strokeDasharray = '4,4';
        l.style.opacity = '0.6';
        svg.appendChild(l);

        // Labels
        const [lx1, ly1] = polar(cx, cy, Rlabel, houses.mc, dir);
        svg.appendChild(text(lx1, ly1, 'MC', 'axis-label mc'));
        const [lx2, ly2] = polar(cx, cy, Rlabel, houses.ic, dir);
        svg.appendChild(text(lx2, ly2, 'IC', 'axis-label ic'));
      }
    }

    // Planet glyphs
    const order = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];

    // Draw aspects first (behind planets)
    const aspects = opts.aspects || [];
    aspects.forEach(asp => {
      const p1 = longs[asp.p1];
      const p2 = longs[asp.p2];
      if (p1 == null || p2 == null) return;

      const [x1, y1] = polar(cx, cy, Rplanet, p1, dir);
      const [x2, y2] = polar(cx, cy, Rplanet, p2, dir);

      // Colors for aspects
      const colors = {
        conjunction: 'rgba(255, 215, 0, 0.8)', // Gold
        sextile: 'rgba(100, 200, 100, 0.8)',    // Green
        square: 'rgba(255, 100, 100, 0.8)',     // Red
        trine: 'rgba(100, 149, 237, 0.8)',      // CornflowerBlue
        opposition: 'rgba(255, 69, 0, 0.8)'     // Red-Orange
      };
      const stroke = colors[asp.type.toLowerCase()] || 'rgba(128, 128, 128, 0.5)';

      // Line
      const l = line(x1, y1, x2, y2, `aspect-line ${asp.type}`);
      l.style.stroke = stroke;
      l.style.strokeWidth = '2.5';
      svg.appendChild(l);

      // Symbol (midpoint)
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;

      // Simple symbols for aspects
      const syms = {
        conjunction: '☌',
        sextile: '⚹',
        square: '□',
        trine: '△',
        opposition: '☍'
      };
      const sym = syms[asp.type.toLowerCase()] || '';

      if (sym) {
        // small circle backing to read symbol over lines
        svg.appendChild(circle(mx, my, 8, 'aspect-bg'));
        const t = text(mx, my + 4, sym, 'aspect-symbol');
        t.style.fontSize = '14px';
        t.style.fill = stroke; // Match line color
        t.style.fontWeight = 'bold';
        svg.appendChild(t);
      }
    });

    order.forEach((name, idx) => {
      if (longs[name] == null) return;
      const lon = longs[name];
      const [px, py] = polar(cx, cy, Rplanet, lon, dir);
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'wheel-planet');
      g.style.cursor = 'pointer';

      // Make accessible for clicks
      g.setAttribute('data-body', name);

      // Add click listener if callback provided
      if (opts.onClickPlanet) {
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          opts.onClickPlanet(name);
        });
      }

      // marker point
      g.appendChild(circle(px, py, 3, 'wheel-planet-dot'));
      // glyph
      const tx = text(px, py - 6, PLANET_GLYPHS[name] || name[0].toUpperCase(), 'wheel-planet-glyph');
      tx.setAttribute('title', name + ' ' + lon.toFixed(2) + '°');
      svg.appendChild(g);
      svg.appendChild(tx);
    });
  }

  window.AstroWheel = { render };
})();

