function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface StackedBarSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export interface StackedBarDatum {
  label: string;
  shortLabel?: string;
  total: number;
  segments: StackedBarSegment[];
}

export function renderStackedColumnChartSvg(
  data: readonly StackedBarDatum[],
  opts: { height?: number; showEvery?: number; emptyText?: string } = {},
): string {
  if (data.length === 0) {
    return `<div class="chart-empty">${esc(opts.emptyText || '暂无数据')}</div>`;
  }
  const height = opts.height ?? 240;
  const padL = 38;
  const padR = 12;
  const padT = 18;
  const padB = 42;
  const slotW = Math.max(20, Math.min(44, Math.floor(820 / Math.max(1, data.length))));
  const width = Math.max(460, padL + padR + slotW * data.length);
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const maxVal = Math.max(1, ...data.map((d) => d.total));
  const yTicks = 4;
  const stepY = Math.ceil(maxVal / yTicks);
  const ceilMax = stepY * yTicks;

  const gridLines: string[] = [];
  for (let i = 0; i <= yTicks; i += 1) {
    const val = i * stepY;
    const y = padT + innerH - (val / ceilMax) * innerH;
    gridLines.push(
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="${i === 0 ? '' : '3 3'}" />`,
      `<text x="${padL - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${val}</text>`,
    );
  }

  const barW = Math.max(10, Math.round(slotW * 0.66));
  const showEvery = opts.showEvery ?? (data.length > 24 ? 2 : 1);

  const bars: string[] = [];
  data.forEach((d, idx) => {
    const cx = padL + (idx + 0.5) * (innerW / data.length);
    const x = cx - barW / 2;
    let curY = padT + innerH;
    const tipParts = [`${d.label}：共 ${d.total} 条`];
    const rects: string[] = [];

    for (const seg of d.segments) {
      if (seg.value <= 0) continue;
      const segH = (seg.value / ceilMax) * innerH;
      curY -= segH;
      tipParts.push(`・${seg.label}: ${seg.value}`);
      rects.push(
        `<rect x="${x.toFixed(1)}" y="${curY.toFixed(1)}" width="${barW}" height="${Math.max(1.5, segH).toFixed(1)}" fill="${esc(seg.color)}" rx="1.5" />`,
      );
    }

    const totalLabelY = Math.max(12, curY - 4);
    const xLbl = d.shortLabel ?? d.label;
    const showLabel = idx % showEvery === 0 || idx === data.length - 1;
    bars.push(`
      <g class="svg-bar-group">
        <title>${esc(tipParts.join('\n'))}</title>
        ${rects.join('')}
        ${d.total > 0 && slotW >= 24 ? `<text x="${cx.toFixed(1)}" y="${totalLabelY.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#475569">${d.total}</text>` : ''}
        ${showLabel ? `<text x="${cx.toFixed(1)}" y="${height - 14}" text-anchor="middle" font-size="10" fill="#64748b" transform="${data.length > 14 ? `rotate(-32 ${cx.toFixed(1)} ${height - 14})` : ''}">${esc(xLbl)}</text>` : ''}
      </g>
    `);
  });

  const svgStyle = data.length > 14 ? `min-width:${width}px` : 'width:100%;height:auto';
  return `
    <div class="svg-scroll">
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" style="${svgStyle}" role="img">
        ${gridLines.join('')}
        ${bars.join('')}
      </svg>
    </div>
  `;
}

export interface GapBarDatum {
  id: string;
  dateStr: string;
  label: string;
  gapDays: number;
}

export function renderGapBarChartSvg(
  points: readonly GapBarDatum[],
  avgDays: number | null,
  color: string,
): string {
  if (points.length === 0) {
    return '<div class="chart-empty">暂无多期数据可供对比间隔</div>';
  }
  const height = 210;
  const padL = 42;
  const padR = 52;
  const padT = 20;
  const padB = 46;
  const slotW = Math.max(22, Math.min(48, Math.floor(780 / Math.max(1, points.length))));
  const width = Math.max(460, padL + padR + slotW * points.length);
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const maxVal = Math.max(10, avgDays ?? 0, ...points.map((p) => p.gapDays));
  const ceilMax = Math.ceil(maxVal / 10) * 10;

  const gridLines: string[] = [];
  for (let i = 0; i <= 4; i += 1) {
    const val = Math.round((ceilMax * i) / 4);
    const y = padT + innerH - (val / ceilMax) * innerH;
    gridLines.push(
      `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="${i === 0 ? '' : '3 3'}" />`,
      `<text x="${padL - 7}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${val}天</text>`,
    );
  }

  const barW = Math.max(10, Math.round(slotW * 0.6));
  const bars = points.map((p, idx) => {
    const cx = padL + (idx + 0.5) * (innerW / points.length);
    const x = cx - barW / 2;
    const h = (p.gapDays / ceilMax) * innerH;
    const y = padT + innerH - h;
    const shortDate = p.dateStr.slice(2, 7); // YY/MM
    const showLbl = points.length <= 16 || idx % 2 === 0 || idx === points.length - 1;
    return `
      <g class="svg-bar-group" data-open-notice="${esc(p.id)}" style="cursor:pointer">
        <title>${esc(`${p.dateStr}｜距上期 +${p.gapDays}天\n${p.label}`)}</title>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${Math.max(2, h).toFixed(1)}" fill="${esc(color)}" fill-opacity="0.88" rx="3" />
        <text x="${cx.toFixed(1)}" y="${Math.max(12, y - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#334155">${Math.round(p.gapDays)}</text>
        ${showLbl ? `<text x="${cx.toFixed(1)}" y="${height - 14}" text-anchor="middle" font-size="9.5" fill="#64748b" transform="${points.length > 12 ? `rotate(-30 ${cx.toFixed(1)} ${height - 14})` : ''}">${esc(shortDate)}</text>` : ''}
      </g>
    `;
  });

  let avgLine = '';
  if (avgDays !== null && avgDays > 0) {
    const ay = padT + innerH - (avgDays / ceilMax) * innerH;
    avgLine = `
      <line x1="${padL}" y1="${ay.toFixed(1)}" x2="${width - padR}" y2="${ay.toFixed(1)}" stroke="#ef4444" stroke-width="1.6" stroke-dasharray="5 4" />
      <rect x="${width - padR + 4}" y="${(ay - 9).toFixed(1)}" width="44" height="18" rx="4" fill="#fef2f2" stroke="#fca5a5" />
      <text x="${width - padR + 26}" y="${(ay + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#b91c1c">均${avgDays}天</text>
    `;
  }

  return `
    <div class="svg-scroll">
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" style="min-width:${width}px" role="img">
        ${gridLines.join('')}
        ${bars.join('')}
        ${avgLine}
      </svg>
    </div>
  `;
}

export interface HorizontalBarDatum {
  key: string;
  label: string;
  value: number;
  color: string;
  note?: string;
}

export function renderHorizontalBars(items: readonly HorizontalBarDatum[]): string {
  if (items.length === 0) return '<div class="chart-empty">暂无数据</div>';
  const maxVal = Math.max(1, ...items.map((x) => x.value));
  const total = items.reduce((s, x) => s + x.value, 0) || 1;
  return `
    <div class="hbar-list">
      ${items
        .map((it) => {
          const pct = (it.value / maxVal) * 100;
          const share = ((it.value / total) * 100).toFixed(1);
          return `
            <div class="hbar-row">
              <div class="hbar-label">${esc(it.label)}</div>
              <div class="hbar-track">
                <div class="hbar-fill" style="width:${pct.toFixed(1)}%;background:${esc(it.color)}"></div>
              </div>
              <div class="hbar-val"><strong>${it.value}</strong> <span>(${share}%)</span></div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}
