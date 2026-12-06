// Grafici SVG leggeri, senza librerie esterne.
import { esc } from './ui/dom.js';

/** Ciambella. segments: [{value, color}] */
export function donut(segments, { size = 220, thickness = 30, label = '', value = '' } = {}) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const total = segments.reduce((s, x) => s + x.value, 0);
  const cx = size / 2;
  let arcs = '';
  if (total > 0) {
    let offset = 0;
    const gap = segments.length > 1 ? 2 : 0;
    for (const seg of segments) {
      const len = (seg.value / total) * c;
      const visible = Math.max(len - gap, 0.5);
      arcs += `<circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="${esc(seg.color)}" stroke-width="${thickness}"
        stroke-dasharray="${visible} ${c - visible}" stroke-dashoffset="${-offset}"
        transform="rotate(-90 ${cx} ${cx})"/>`;
      offset += len;
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img">
    <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="var(--fill)" stroke-width="${thickness}"/>
    ${arcs}
    <text x="${cx}" y="${cx - 6}" text-anchor="middle" class="chart-center-label">${esc(label)}</text>
    <text x="${cx}" y="${cx + 18}" text-anchor="middle" class="chart-center-value">${esc(value)}</text>
  </svg>`;
}

/** Barre affiancate entrate/uscite. months: [{label, income, expense, current}] */
export function bars(months, { width = 340, height = 190 } = {}) {
  const top = 10, bottom = 22, left = 4, right = 4;
  const h = height - top - bottom;
  const max = Math.max(1, ...months.flatMap((m) => [m.income, m.expense]));
  const slot = (width - left - right) / months.length;
  const bw = Math.min(14, slot / 3);
  let out = '';
  // linee guida
  for (let i = 0; i <= 3; i++) {
    const y = top + (h * i) / 3;
    out += `<line x1="${left}" x2="${width - right}" y1="${y}" y2="${y}" stroke="var(--sep)" stroke-width="0.5"/>`;
  }
  months.forEach((m, i) => {
    const x = left + slot * i + slot / 2;
    const hi = (m.income / max) * h;
    const he = (m.expense / max) * h;
    out += `<rect x="${x - bw - 1}" y="${top + h - hi}" width="${bw}" height="${Math.max(hi, 0)}" rx="3" fill="var(--green)"/>`;
    out += `<rect x="${x + 1}" y="${top + h - he}" width="${bw}" height="${Math.max(he, 0)}" rx="3" fill="var(--red)"/>`;
    out += `<text x="${x}" y="${height - 6}" text-anchor="middle" class="axis-label"${m.current ? ' style="font-weight:700;fill:var(--text)"' : ''}>${esc(m.label)}</text>`;
  });
  return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img">${out}</svg>`;
}
