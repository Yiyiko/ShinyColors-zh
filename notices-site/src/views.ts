import {
  IDOLS,
  IDOL_MAP,
  UNIT_MAP,
  UNITS,
  buildMonthlyBuckets,
  computeAllSeriesStats,
  computeMaintenanceHeatmap,
  computeSeriesStats,
  filterGashaByScope,
  formatShortIdolName,
  jstParts,
  serializeGashaCsv,
  type SeriesStatsRow,
} from './analytics';
import {
  renderGapBarChartSvg,
  renderHorizontalBars,
  renderStackedColumnChartSvg,
  type StackedBarDatum,
} from './charts';
import {
  ANNOUNCE_TYPE_META,
  DECADE_META,
  SERIES_META_LIST,
  getSeriesMeta,
  type AnnounceCatalogEntry,
  type CalendarLayoutKey,
  type DecadeKey,
  type EnrichedGashaRecord,
  type GashaScopeKey,
  type GashaSeriesKey,
} from './types';

function esc(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusBadgeHtml(status: SeriesStatsRow['status'], daysSinceLast: number): string {
  if (status === 'active') {
    return `<span class="status-pill st-active">● 開催ペース継続 (${daysSinceLast}日前)</span>`;
  }
  if (status === 'slow') {
    return `<span class="status-pill st-slow">▲ 間隔やや長め (${daysSinceLast}日前)</span>`;
  }
  if (status === 'dormant') {
    return `<span class="status-pill st-dormant">○ 長期未開催 (${daysSinceLast}日前)</span>`;
  }
  return `<span class="status-pill st-single">・ 単発 / 不定期 (${daysSinceLast}日前)</span>`;
}

function formatModFlags(rec: EnrichedGashaRecord): string {
  const tags: string[] = [];
  if (rec.flags.isRerun) tags.push('<span class="flag-mini fl-rerun">復刻</span>');
  if (rec.flags.isPaid) tags.push('<span class="flag-mini fl-paid">有償</span>');
  if (rec.flags.isCollab) tags.push('<span class="flag-mini fl-collab">コラボ</span>');
  if (rec.flags.isStepUp && !rec.flags.isPaid) tags.push('<span class="flag-mini">STEP</span>');
  return tags.join('');
}

function shortCardDisplayTitle(rec: EnrichedGashaRecord): string {
  if (rec.themeTag) return rec.themeTag;
  const t = rec.item.title
    .replace(/^(?:有償限定|復刻|期間限定)\s*/g, '')
    .replace(/^(?:トワイライツコレクション|パラレルコレクション|プレリュードコレクション|キャスティングコレクション|My\s*Songs?\s*Collection)\s*/i, '')
    .replace(/(?:特別アイドル)?スタンプガシャ(?:Plus)?\s*開催[！!]*$/g, '')
    .replace(/開催[！!]*$/g, '')
    .trim();
  return t || rec.item.title;
}

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export interface CalendarViewCtx {
  gatewayUrl: string;
  allGashaRecords: readonly EnrichedGashaRecord[];
  scope: GashaScopeKey;
  layout: CalendarLayoutKey;
  yearFilter: string; // 'all' | '2026' | ...
  selectedSeries: ReadonlySet<GashaSeriesKey>;
  idolFilter: string; // 'all' | fullName
  unitFilter: string; // 'all' | unitId
  sortOrder: 'desc' | 'asc';
  onScopeChange: (scope: GashaScopeKey) => void;
  onLayoutChange: (layout: CalendarLayoutKey) => void;
  onYearChange: (year: string) => void;
  onToggleSeries: (series: GashaSeriesKey) => void;
  onSoloSeries: (series: GashaSeriesKey | null) => void;
  onIdolChange: (idol: string) => void;
  onUnitChange: (unit: string) => void;
  onSortToggle: () => void;
  onOpenNotice: (id: string) => void;
  onJumpToSeries: (series: GashaSeriesKey) => void;
}

function applyCalendarFilters(ctx: CalendarViewCtx): EnrichedGashaRecord[] {
  const scoped = filterGashaByScope(ctx.allGashaRecords, ctx.scope);
  return scoped.filter((r) => {
    if (ctx.yearFilter !== 'all' && String(r.year) !== ctx.yearFilter) return false;
    if (ctx.selectedSeries.size > 0 && !ctx.selectedSeries.has(r.series)) return false;
    if (ctx.idolFilter !== 'all' && !r.idols.includes(ctx.idolFilter)) return false;
    if (ctx.unitFilter !== 'all' && !r.units.includes(ctx.unitFilter)) return false;
    return true;
  });
}

export function renderCalendarView(container: HTMLElement, ctx: CalendarViewCtx): void {
  const scopedAll = filterGashaByScope(ctx.allGashaRecords, ctx.scope);
  const years = Array.from(new Set(scopedAll.map((r) => String(r.year)))).sort((a, b) =>
    b.localeCompare(a),
  );
  const seriesCounts = new Map<GashaSeriesKey, number>();
  for (const r of scopedAll) {
    if (ctx.yearFilter !== 'all' && String(r.year) !== ctx.yearFilter) continue;
    seriesCounts.set(r.series, (seriesCounts.get(r.series) ?? 0) + 1);
  }
  const availableSeries = SERIES_META_LIST.filter(
    (m) => ctx.scope === 'all' ? (seriesCounts.get(m.key) ?? 0) > 0 : m.isCore || (seriesCounts.get(m.key) ?? 0) > 0,
  ).filter((m) => (seriesCounts.get(m.key) ?? 0) > 0);

  const filtered = applyCalendarFilters(ctx);
  const buckets = buildMonthlyBuckets(filtered, ctx.sortOrder);

  const legendHtml = availableSeries
    .map((m) => {
      const cnt = seriesCounts.get(m.key) ?? 0;
      const isActive = ctx.selectedSeries.size === 0 || ctx.selectedSeries.has(m.key);
      const isFocused = ctx.selectedSeries.has(m.key);
      return `
        <div class="series-pill-wrap ${isActive ? '' : 'dim'} ${isFocused ? 'focused' : ''}">
          <button type="button" class="series-pill" data-cal-toggle="${m.key}" style="--sc:${m.color};background:${m.bg};border-color:${isFocused ? m.color : m.border};color:${m.textColor}" title="クリックで表示切替 / 単独表示は右の「→」">
            <span class="s-dot" style="background:${m.color}"></span>
            <span>${esc(m.shortLabel)}</span>
            <span class="s-cnt">${cnt}</span>
          </button>
          <button type="button" class="series-drill-btn" data-cal-drill="${m.key}" title="「${esc(m.label)}」の単次元アーカイブを開く">→</button>
        </div>
      `;
    })
    .join('');

  const controlsHtml = `
    <div class="panel cal-controls">
      <div class="cal-toolbar">
        <div class="seg-group" role="tablist" aria-label="カレンダー視点">
          <button type="button" class="seg-btn ${ctx.layout === 'month' ? 'active' : ''}" data-cal-layout="month">2D 月×上中下旬</button>
          <button type="button" class="seg-btn ${ctx.layout === 'swimlane' ? 'active' : ''}" data-cal-layout="swimlane">2D 系列レーン (俯瞰)</button>
        </div>
        <div class="seg-group" role="tablist" aria-label="表示対象">
          <button type="button" class="seg-btn ${ctx.scope === 'core' ? 'active' : ''}" data-cal-scope="core">主軸・新登場のみ</button>
          <button type="button" class="seg-btn ${ctx.scope === 'all' ? 'active' : ''}" data-cal-scope="all">全ガシャ (${ctx.allGashaRecords.length})</button>
        </div>
        <select id="cal-year" class="ctrl-select" aria-label="年フィルタ">
          <option value="all" ${ctx.yearFilter === 'all' ? 'selected' : ''}>全年</option>
          ${years.map((y) => `<option value="${y}" ${ctx.yearFilter === y ? 'selected' : ''}>${y}年</option>`).join('')}
        </select>
        <select id="cal-unit" class="ctrl-select" aria-label="ユニットフィルタ">
          <option value="all" ${ctx.unitFilter === 'all' ? 'selected' : ''}>全ユニット</option>
          ${UNITS.map((u) => `<option value="${u.id}" ${ctx.unitFilter === u.id ? 'selected' : ''}>${esc(u.shortName)}</option>`).join('')}
        </select>
        <select id="cal-idol" class="ctrl-select" aria-label="アイドルフィルタ">
          <option value="all" ${ctx.idolFilter === 'all' ? 'selected' : ''}>全アイドル (28+1)</option>
          ${IDOLS.map((i) => `<option value="${esc(i.fullName)}" ${ctx.idolFilter === i.fullName ? 'selected' : ''}>${esc(i.fullName)}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-sm" id="cal-sort">${ctx.sortOrder === 'desc' ? '↓ 新しい月順' : '↑ 古い月順'}</button>
        ${ctx.selectedSeries.size > 0 ? '<button type="button" class="btn btn-sm" id="cal-reset-series">選択解除</button>' : ''}
      </div>
      <div class="legend-grid">${legendHtml}</div>
      <div class="cal-summary-line">
        表示中：<strong>${filtered.length}</strong> 件 / <strong>${buckets.length}</strong> か月（JST 官服基準：上旬 1–10日・中旬 11–20日・下旬 21–末日）
        · 色タグをクリックで系列絞り込み、「→」で単系列アーカイブへ深掘り
      </div>
    </div>
  `;

  let bodyHtml = '';
  if (filtered.length === 0) {
    bodyHtml = `<div class="empty-state"><h3>条件に一致するガシャがありません</h3><p>年・系列・アイドルの絞り込みを緩めてみてください。</p></div>`;
  } else if (ctx.layout === 'month') {
    bodyHtml = renderMonthDecadeMatrix(buckets);
  } else {
    bodyHtml = renderSwimlaneMatrix(filtered, availableSeries.map((m) => m.key), ctx.selectedSeries, ctx.sortOrder);
  }

  container.innerHTML = `${controlsHtml}${bodyHtml}`;

  // Bind controls
  container.querySelectorAll<HTMLButtonElement>('[data-cal-layout]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onLayoutChange(btn.dataset.calLayout as CalendarLayoutKey));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-cal-scope]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onScopeChange(btn.dataset.calScope as GashaScopeKey));
  });
  container.querySelector<HTMLSelectElement>('#cal-year')?.addEventListener('change', (e) => {
    ctx.onYearChange((e.target as HTMLSelectElement).value);
  });
  container.querySelector<HTMLSelectElement>('#cal-unit')?.addEventListener('change', (e) => {
    ctx.onUnitChange((e.target as HTMLSelectElement).value);
  });
  container.querySelector<HTMLSelectElement>('#cal-idol')?.addEventListener('change', (e) => {
    ctx.onIdolChange((e.target as HTMLSelectElement).value);
  });
  container.querySelector('#cal-sort')?.addEventListener('click', () => ctx.onSortToggle());
  container.querySelector('#cal-reset-series')?.addEventListener('click', () => ctx.onSoloSeries(null));

  container.querySelectorAll<HTMLButtonElement>('[data-cal-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onToggleSeries(btn.dataset.calToggle as GashaSeriesKey));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-cal-drill]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onJumpToSeries(btn.dataset.calDrill as GashaSeriesKey));
  });
  container.querySelectorAll<HTMLElement>('[data-open-notice]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.openNotice;
      if (id) ctx.onOpenNotice(id);
    });
  });
}

function renderMonthDecadeMatrix(buckets: ReturnType<typeof buildMonthlyBuckets>): string {
  const renderCellItems = (list: EnrichedGashaRecord[]) => {
    if (list.length === 0) return '<div class="cal-empty-slot">—</div>';
    return list
      .map((rec) => {
        const meta = getSeriesMeta(rec.series);
        const idolsText =
          rec.idols.length > 0 ? rec.idols.slice(0, 3).map(formatShortIdolName).join('・') + (rec.idols.length > 3 ? ` +${rec.idols.length - 3}` : '') : '';
        const durText = rec.durationDays ? `${rec.durationDays}日` : '';
        const tipLines = [
          `[${meta.shortLabel}] ${rec.item.title}`,
          `開催：${rec.openDateStr}${rec.endDateStr ? ` ～ ${rec.endDateStr} (${rec.durationDays}日間)` : ''} JST`,
          rec.cards.length ? `対象：${rec.cards.map((c) => `${c.rarity}${c.cardTitle}${c.idol}`).join(' / ')}` : '',
        ].filter(Boolean);

        return `
          <button type="button" class="cal-chip" data-open-notice="${esc(rec.item.id)}" style="--sc:${meta.color};background:${meta.bg};border-color:${meta.border}" title="${esc(tipLines.join('\n'))}">
            <div class="cal-chip-top">
              <span class="cal-chip-badge" style="background:${meta.color};color:#fff">${esc(meta.shortLabel)}</span>
              <span class="cal-chip-day">${rec.month}/${rec.day}</span>
              ${durText ? `<span class="cal-chip-dur">${esc(durText)}</span>` : ''}
              ${formatModFlags(rec)}
            </div>
            <div class="cal-chip-body">
              ${idolsText ? `<span class="cal-chip-idols">${esc(idolsText)}</span>` : ''}
              <span class="cal-chip-title">${esc(shortCardDisplayTitle(rec))}</span>
            </div>
          </button>
        `;
      })
      .join('');
  };

  const rowsHtml = buckets
    .map(
      (b) => `
        <div class="cal-row">
          <div class="cal-month-cell">
            <div class="cm-ym">${b.year}<small>年</small> ${String(b.month).padStart(2, '0')}<small>月</small></div>
            <div class="cm-total">計 ${b.total} 件</div>
          </div>
          <div class="cal-decade-cell">${renderCellItems(b.early)}</div>
          <div class="cal-decade-cell">${renderCellItems(b.mid)}</div>
          <div class="cal-decade-cell">${renderCellItems(b.late)}</div>
        </div>
      `,
    )
    .join('');

  return `
    <div class="panel cal-matrix-wrap">
      <div class="cal-header-row">
        <div class="cal-h-month">年月</div>
        ${DECADE_META.map((d) => `<div class="cal-h-dec"><strong>${d.label}</strong><span>${d.range}</span></div>`).join('')}
      </div>
      ${rowsHtml}
    </div>
  `;
}

function renderSwimlaneMatrix(
  filtered: EnrichedGashaRecord[],
  availableSeries: GashaSeriesKey[],
  selectedSeries: ReadonlySet<GashaSeriesKey>,
  sortOrder: 'desc' | 'asc',
): string {
  const seriesToShow = availableSeries.filter(
    (s) => selectedSeries.size === 0 || selectedSeries.has(s),
  );
  // Build ordered timeline columns: YYYY-MM × (early, mid, late)
  const monthSet = Array.from(new Set(filtered.map((r) => r.yearMonth))).sort((a, b) =>
    sortOrder === 'desc' ? b.localeCompare(a) : a.localeCompare(b),
  );
  const decOrder: DecadeKey[] = sortOrder === 'desc' ? ['late', 'mid', 'early'] : ['early', 'mid', 'late'];

  interface Col {
    key: string;
    ym: string;
    decade: DecadeKey;
    decShort: string;
  }
  const cols: Col[] = [];
  for (const ym of monthSet) {
    for (const dec of decOrder) {
      cols.push({
        key: `${ym}:${dec}`,
        ym,
        decade: dec,
        decShort: dec === 'early' ? '上' : dec === 'mid' ? '中' : '下',
      });
    }
  }

  // Group records by series -> colKey
  const cellMap = new Map<string, EnrichedGashaRecord[]>();
  for (const r of filtered) {
    const k = `${r.series}|${r.yearMonth}:${r.decade}`;
    const arr = cellMap.get(k);
    if (arr) arr.push(r);
    else cellMap.set(k, [r]);
  }

  const headMonths = monthSet
    .map(
      (ym) => `<th colspan="3" class="sw-m-th">${esc(ym.replace('-', '/'))}</th>`,
    )
    .join('');
  const headDecs = cols
    .map((c) => `<th class="sw-d-th">${c.decShort}</th>`)
    .join('');

  const rows = seriesToShow
    .map((sk) => {
      const meta = getSeriesMeta(sk);
      const count = filtered.filter((r) => r.series === sk).length;
      const tds = cols
        .map((c) => {
          const items = cellMap.get(`${sk}|${c.key}`) ?? [];
          if (items.length === 0) return '<td class="sw-td"></td>';
          const first = items[0];
          const idolsHint = items
            .flatMap((x) => x.idols)
            .slice(0, 2)
            .map(formatShortIdolName)
            .join('/');
          const tip = items
            .map(
              (x) =>
                `${x.openDateStr} ${x.item.title}${x.idols.length ? ` [${x.idols.map(formatShortIdolName).join('・')}]` : ''}`,
            )
            .join('\n');
          return `
            <td class="sw-td sw-hit">
              <button type="button" class="sw-dot-btn" data-open-notice="${esc(first.item.id)}" style="background:${meta.color}" title="${esc(tip)}">
                ${items.length > 1 ? items.length : idolsHint ? esc(idolsHint.slice(0, 2)) : '●'}
              </button>
            </td>
          `;
        })
        .join('');

      return `
        <tr>
          <th class="sw-series-th">
            <button type="button" class="sw-series-btn" data-cal-drill="${sk}" title="「${esc(meta.label)}」の全履歴・統計を開く">
              <span class="s-dot" style="background:${meta.color}"></span>
              <span class="sw-s-name">${esc(meta.shortLabel)}</span>
              <span class="sw-s-cnt">${count}</span>
            </button>
          </th>
          ${tds}
        </tr>
      `;
    })
    .join('');

  return `
    <div class="panel sw-wrap">
      <div class="sw-hint">横スクロールで全期間の系列排期リズムを俯瞰できます（セルクリックで原文／左列クリックで単系列アーカイブ）</div>
      <div class="sw-scroll">
        <table class="sw-table">
          <thead>
            <tr>
              <th rowspan="2" class="sw-corner-th">系列 ＼ 時期</th>
              ${headMonths}
            </tr>
            <tr>${headDecs}</tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

export interface SeriesViewCtx {
  gatewayUrl: string;
  allGashaRecords: readonly EnrichedGashaRecord[];
  activeSeries: GashaSeriesKey;
  sortOrder: 'desc' | 'asc';
  onSelectSeries: (series: GashaSeriesKey) => void;
  onSortToggle: () => void;
  onOpenNotice: (id: string) => void;
  onFilterCalendar: (series: GashaSeriesKey) => void;
}

export function renderSeriesArchiveView(container: HTMLElement, ctx: SeriesViewCtx): void {
  const allStats = computeAllSeriesStats(ctx.allGashaRecords);
  const currentMeta = getSeriesMeta(ctx.activeSeries);
  const stats = computeSeriesStats(ctx.allGashaRecords, ctx.activeSeries);

  const pickerButtons = allStats
    .map((s) => {
      const m = getSeriesMeta(s.series);
      const active = s.series === ctx.activeSeries;
      return `
        <button type="button" class="series-tab-chip ${active ? 'active' : ''}" data-series-pick="${s.series}" style="--sc:${m.color};${active ? `background:${m.color};color:#fff;border-color:${m.color}` : `background:${m.bg};color:${m.textColor};border-color:${m.border}`}">
          ${esc(m.shortLabel)} <span>${s.rawCount}</span>
        </button>
      `;
    })
    .join('');

  const missingIdols = IDOLS.slice(0, 28).filter((i) => !stats.idolCounts.has(i.fullName));
  const appearedIdols = IDOLS.filter((i) => stats.idolCounts.has(i.fullName)).sort((a, b) => {
    const ca = stats.idolCounts.get(a.fullName)?.count ?? 0;
    const cb = stats.idolCounts.get(b.fullName)?.count ?? 0;
    if (cb !== ca) return cb - ca;
    return (stats.idolCounts.get(b.fullName)?.lastOpenAt ?? 0) - (stats.idolCounts.get(a.fullName)?.lastOpenAt ?? 0);
  });

  // Compute gap per release for table
  const gapById = new Map<string, number>();
  for (const gp of stats.gapPoints) {
    gapById.set(gp.id, gp.gapDays);
  }
  const orderedReleases = ctx.sortOrder === 'desc' ? [...stats.recordsAsc].reverse() : stats.recordsAsc;
  const totalDecade = Math.max(1, stats.decadeCounts.early + stats.decadeCounts.mid + stats.decadeCounts.late);

  const rowsHtml = orderedReleases
    .map((rec, idx) => {
      const seqNum = ctx.sortOrder === 'desc' ? orderedReleases.length - idx : idx + 1;
      const gap = gapById.get(rec.item.id);
      const decLbl = rec.decade === 'early' ? '上旬' : rec.decade === 'mid' ? '中旬' : '下旬';
      const bannerPath = rec.item.listBannerPath || rec.item.contentBannerPath || rec.item.pickupBannerPath;
      const bannerUrl = bannerPath
        ? `${ctx.gatewayUrl}/assets/${bannerPath.split('/').map(encodeURIComponent).join('/')}?v=${rec.item.updatedAt || 0}`
        : '';

      const cardsHtml = rec.cards.length
        ? rec.cards
            .map((c) => {
              const unitColor = UNIT_MAP[IDOL_MAP[c.idol]?.unitId ?? '']?.color ?? '#64748b';
              return `<span class="card-tag-mini" style="border-left-color:${unitColor}">${c.rarity ? `<em>${esc(c.rarity)}</em>` : ''}${esc(c.cardTitle)}${esc(formatShortIdolName(c.idol))}</span>`;
            })
            .join('')
        : rec.idols
            .map((idol) => {
              const unitColor = UNIT_MAP[IDOL_MAP[idol]?.unitId ?? '']?.color ?? '#64748b';
              return `<span class="card-tag-mini" style="border-left-color:${unitColor}">${esc(idol)}</span>`;
            })
            .join('');

      return `
        <article class="sr-item ${bannerUrl ? '' : 'no-banner'}" data-open-notice="${esc(rec.item.id)}" role="button" tabindex="0">
          <div class="sr-seq">#${String(seqNum).padStart(2, '0')}</div>
          <div class="sr-main">
            <div class="card-meta" style="margin-bottom:4px">
              <span class="date-str">${esc(rec.openDateStr)} <small>${decLbl}</small></span>
              ${rec.durationDays ? `<span class="tab-mini">${rec.durationDays}日間</span>` : ''}
              ${gap !== undefined ? `<span class="gap-pill">前回 +${gap}日</span>` : ''}
              ${formatModFlags(rec)}
              <span class="id-tag">#${esc(rec.item.id)}</span>
            </div>
            <h4 class="sr-title">${esc(rec.item.title)}</h4>
            ${cardsHtml ? `<div class="sr-cards">${cardsHtml}</div>` : ''}
          </div>
          ${bannerUrl ? `<img class="sr-banner" src="${esc(bannerUrl)}" alt="" loading="lazy" />` : ''}
        </article>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="panel">
      <div class="panel-title">単次元シリーズ選択（1D アーカイブ）</div>
      <div class="series-picker-row">${pickerButtons}</div>
    </div>

    <div class="panel sr-hero" style="border-left:5px solid ${currentMeta.color}">
      <div class="sr-hero-head">
        <div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <h2 style="margin:0;font-size:20px;color:#0f172a">${esc(currentMeta.label)}</h2>
            <span class="type-badge" style="background:${currentMeta.bg};color:${currentMeta.textColor};border-color:${currentMeta.border}">${esc(currentMeta.subLabel)}</span>
            ${statusBadgeHtml(stats.status, stats.daysSinceLast)}
          </div>
          <p style="margin:6px 0 0;font-size:13px;color:#64748b">${esc(currentMeta.description)}</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-sm" id="sr-to-cal">カレンダーで表示</button>
          <button type="button" class="btn btn-sm" id="sr-export-csv">CSV 出力</button>
          <button type="button" class="btn btn-sm" id="sr-sort">${ctx.sortOrder === 'desc' ? '↓ 新しい順' : '↑ 初回から順'}</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-k">累計開催数</div>
          <div class="kpi-v">${stats.rawCount}<small>件</small></div>
          <div class="kpi-sub">実質 ${stats.distinctReleases} ウェーブ</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">平均間隔</div>
          <div class="kpi-v">${stats.avgGapDays ?? '—'}<small>${stats.avgGapDays ? '日' : ''}</small></div>
          <div class="kpi-sub">中央値 ${stats.medianGapDays ?? '—'} / 最短 ${stats.minGapDays ?? '—'} / 最長 ${stats.maxGapDays ?? '—'}日</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">開催期間レンジ</div>
          <div class="kpi-v kpi-v-sm">${esc(stats.firstDateStr)}</div>
          <div class="kpi-sub">最新：${esc(stats.lastDateStr)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">アイドル網羅率</div>
          <div class="kpi-v">${stats.idolCoverage}<small>/28</small></div>
          <div class="kpi-sub">未登場 ${missingIdols.length} 人</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">旬別傾向 (上/中/下)</div>
          <div class="kpi-v kpi-v-sm">${stats.decadeCounts.early} / ${stats.decadeCounts.mid} / ${stats.decadeCounts.late}</div>
          <div class="dec-mini-bar">
            <span style="width:${((stats.decadeCounts.early / totalDecade) * 100).toFixed(1)}%;background:#0ea5e9" title="上旬 ${stats.decadeCounts.early}"></span>
            <span style="width:${((stats.decadeCounts.mid / totalDecade) * 100).toFixed(1)}%;background:#8b5cf6" title="中旬 ${stats.decadeCounts.mid}"></span>
            <span style="width:${((stats.decadeCounts.late / totalDecade) * 100).toFixed(1)}%;background:#ec4899" title="下旬 ${stats.decadeCounts.late}"></span>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">開催間隔リズム（前回からの日数 / 棒クリックで原文）</div>
      ${renderGapBarChartSvg(
        stats.gapPoints.map((gp) => ({
          id: gp.id,
          dateStr: gp.dateStr,
          label: `${gp.title}${gp.idols.length ? ` (${gp.idols.map(formatShortIdolName).join('・')})` : ''}`,
          gapDays: gp.gapDays,
        })),
        stats.avgGapDays,
        currentMeta.color,
      )}
    </div>

    ${
      appearedIdols.length > 0
        ? `
      <div class="two-col-cards">
        <div class="panel">
          <div class="panel-title">登場アイドル回数（${appearedIdols.length} 人）</div>
          <div class="idol-chip-wall">
            ${appearedIdols
              .map((idol) => {
                const info = stats.idolCounts.get(idol.fullName)!;
                const unitColor = UNIT_MAP[idol.unitId]?.color ?? '#64748b';
                return `<span class="idol-stat-chip" style="border-left-color:${unitColor}">${esc(idol.fullName)} <strong>×${info.count}</strong></span>`;
              })
              .join('')}
          </div>
        </div>
        <div class="panel">
          <div class="panel-title">未登場アイドル（${missingIdols.length} / 28 人）</div>
          ${
            missingIdols.length > 0
              ? `<div class="idol-chip-wall">
                  ${missingIdols
                    .map((idol) => {
                      const unitColor = UNIT_MAP[idol.unitId]?.color ?? '#64748b';
                      return `<span class="idol-stat-chip missing" style="border-left-color:${unitColor}">${esc(idol.fullName)}</span>`;
                    })
                    .join('')}
                </div>`
              : '<div class="chart-empty" style="color:#059669">全28アイドルが登場済みです！</div>'
          }
        </div>
      </div>
    `
        : ''
    }

    <div class="panel">
      <div class="panel-title">全開催履歴（${orderedReleases.length} 件）</div>
      <div class="sr-list">${rowsHtml || '<div class="chart-empty">該当データがありません</div>'}</div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-series-pick]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onSelectSeries(btn.dataset.seriesPick as GashaSeriesKey));
  });
  container.querySelector('#sr-to-cal')?.addEventListener('click', () => ctx.onFilterCalendar(ctx.activeSeries));
  container.querySelector('#sr-sort')?.addEventListener('click', () => ctx.onSortToggle());
  container.querySelector('#sr-export-csv')?.addEventListener('click', () => {
    const csv = serializeGashaCsv(stats.recordsAsc);
    downloadBlob(`shinycolors-gasha-${ctx.activeSeries}.csv`, csv, 'text/csv; charset=utf-8');
  });
  container.querySelectorAll<HTMLElement>('[data-open-notice]').forEach((el) => {
    el.addEventListener('click', () => {
      const id = el.dataset.openNotice;
      if (id) ctx.onOpenNotice(id);
    });
  });
}

export interface AnalyticsViewCtx {
  allItems: readonly AnnounceCatalogEntry[];
  allGashaRecords: readonly EnrichedGashaRecord[];
  scope: GashaScopeKey;
  matrixSort: 'unit' | 'total' | 'oldest';
  onScopeChange: (scope: GashaScopeKey) => void;
  onMatrixSortChange: (sort: 'unit' | 'total' | 'oldest') => void;
  onJumpToSeries: (series: GashaSeriesKey) => void;
  onJumpToIdolCalendar: (idolFullName: string) => void;
}

const MATRIX_SERIES: readonly GashaSeriesKey[] = [
  'casting',
  'prelude',
  'twilight',
  'parallel',
  'my_songs',
  'pinup',
  'special_theme',
  'limited',
  'regular',
  'birthday',
];

const DOW_LABELS = ['月', '火', '水', '木', '金', '土', '日'];
const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon..Sun

export function renderAnalyticsView(container: HTMLElement, ctx: AnalyticsViewCtx): void {
  const scopedGasha = filterGashaByScope(ctx.allGashaRecords, ctx.scope);
  const allSeriesStats = computeAllSeriesStats(ctx.allGashaRecords);
  const coreSeriesStats = allSeriesStats.filter((s) => getSeriesMeta(s.series).isCore);
  const nowSec = Math.floor(Date.now() / 1000);
  const recent30 = ctx.allItems.filter((x) => nowSec - x.openAt <= 30 * 86_400).length;
  const paidCount = ctx.allGashaRecords.filter((r) => r.flags.isPaid).length;
  const rerunCount = ctx.allGashaRecords.filter((r) => r.flags.isRerun).length;
  const coreCount = ctx.allGashaRecords.filter((r) => r.isCore).length;

  const dates = ctx.allItems.map((x) => x.openAt).filter(Boolean);
  const minDateStr = dates.length ? jstParts(Math.min(...dates)).dateStr : '—';
  const maxDateStr = dates.length ? jstParts(Math.max(...dates)).dateStr : '—';

  // 1. Monthly stacked trend (2024-01 onwards)
  const monthlySeriesOrder: GashaSeriesKey[] = [
    'casting',
    'prelude',
    'twilight',
    'parallel',
    'my_songs',
    'pinup',
    'special_theme',
    'limited',
    'regular',
    'birthday',
    'free_pull',
    'refrac7ions',
    'collab',
  ];
  const monthMap = new Map<string, Map<string, number>>();
  for (const r of scopedGasha) {
    if (r.year < 2024) continue;
    let inner = monthMap.get(r.yearMonth);
    if (!inner) {
      inner = new Map();
      monthMap.set(r.yearMonth, inner);
    }
    inner.set(r.series, (inner.get(r.series) ?? 0) + 1);
  }
  const monthlyData: StackedBarDatum[] = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ym, inner]) => {
      const segs = monthlySeriesOrder
        .map((sk) => ({
          key: sk,
          label: getSeriesMeta(sk).shortLabel,
          value: inner.get(sk) ?? 0,
          color: getSeriesMeta(sk).color,
        }))
        .filter((s) => s.value > 0);
      const otherVal = Array.from(inner.entries())
        .filter(([k]) => !monthlySeriesOrder.includes(k as GashaSeriesKey))
        .reduce((s, [, v]) => s + v, 0);
      if (otherVal > 0) segs.push({ key: 'other', label: 'その他', value: otherVal, color: '#94a3b8' });
      return {
        label: ym,
        shortLabel: ym.slice(2),
        total: segs.reduce((s, x) => s + x.value, 0),
        segments: segs,
      };
    });

  // 2. Annual total announcements by type (2018-2026)
  const yearMap = new Map<number, Map<string, number>>();
  for (const it of ctx.allItems) {
    const y = jstParts(it.openAt).year;
    let inner = yearMap.get(y);
    if (!inner) {
      inner = new Map();
      yearMap.set(y, inner);
    }
    inner.set(it.announceType, (inner.get(it.announceType) ?? 0) + 1);
  }
  const typeOrder = ['campaign', 'gasha', 'maintenance', 'package', 'event', 'event_notice', 'update', 'song_info', 'information', 'problem', 'ticket_v2'];
  const annualData: StackedBarDatum[] = Array.from(yearMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([y, inner]) => {
      const segs = typeOrder
        .map((t) => ({
          key: t,
          label: ANNOUNCE_TYPE_META[t]?.label ?? t,
          value: inner.get(t) ?? 0,
          color: ANNOUNCE_TYPE_META[t]?.color ?? '#94a3b8',
        }))
        .filter((s) => s.value > 0);
      return {
        label: `${y}年`,
        total: segs.reduce((s, x) => s + x.value, 0),
        segments: segs,
      };
    });

  // 3. Decade preference heatmap (series × early/mid/late)
  const decadeRows = (ctx.scope === 'core' ? coreSeriesStats : allSeriesStats).map((s) => {
    const t = Math.max(1, s.decadeCounts.early + s.decadeCounts.mid + s.decadeCounts.late);
    const meta = getSeriesMeta(s.series);
    const cell = (cnt: number) => {
      const ratio = cnt / t;
      const alpha = (0.08 + ratio * 0.72).toFixed(2);
      const txtCol = ratio >= 0.5 ? '#ffffff' : '#0f172a';
      return `<td class="hm-cell" style="background:rgba(14,165,233,${alpha});color:${txtCol}"><strong>${cnt}</strong> <small>${Math.round(ratio * 100)}%</small></td>`;
    };
    return `
      <tr>
        <th class="hm-row-th">
          <button type="button" class="link-btn" data-an-series="${s.series}">
            <span class="s-dot" style="background:${meta.color}"></span>${esc(meta.shortLabel)}
          </button>
        </th>
        ${cell(s.decadeCounts.early)}
        ${cell(s.decadeCounts.mid)}
        ${cell(s.decadeCounts.late)}
        <td class="hm-total">${s.rawCount}</td>
      </tr>
    `;
  });

  // 4. Series cadence comparison table
  const cadenceRows = (ctx.scope === 'core' ? coreSeriesStats : allSeriesStats)
    .sort((a, b) => b.rawCount - a.rawCount)
    .map((s) => {
      const meta = getSeriesMeta(s.series);
      return `
        <tr>
          <th>
            <button type="button" class="link-btn" data-an-series="${s.series}">
              <span class="s-dot" style="background:${meta.color}"></span>${esc(meta.shortLabel)}
            </button>
          </th>
          <td class="num"><strong>${s.rawCount}</strong></td>
          <td class="num">${s.avgGapDays !== null ? `${s.avgGapDays}日` : '—'}</td>
          <td class="num">${s.minGapDays !== null ? `${s.minGapDays}〜${s.maxGapDays}日` : '—'}</td>
          <td class="num">${esc(s.firstDateStr)}</td>
          <td class="num">${esc(s.lastDateStr)}</td>
          <td class="num">${s.idolCoverage}/28</td>
          <td>${statusBadgeHtml(s.status, s.daysSinceLast)}</td>
        </tr>
      `;
    });

  // 5. Idol × Series coverage matrix (core non-paid releases)
  const coreOnly = filterGashaByScope(ctx.allGashaRecords, 'core');
  const idolStats = IDOLS.map((idol) => {
    const counts = new Map<GashaSeriesKey, number>();
    let total = 0;
    let lastOpenAt = 0;
    for (const r of coreOnly) {
      if (!MATRIX_SERIES.includes(r.series)) continue;
      if (!r.idols.includes(idol.fullName)) continue;
      counts.set(r.series, (counts.get(r.series) ?? 0) + 1);
      total += 1;
      lastOpenAt = Math.max(lastOpenAt, r.item.openAt);
    }
    return { idol, counts, total, lastOpenAt };
  });

  if (ctx.matrixSort === 'total') {
    idolStats.sort((a, b) => b.total - a.total || b.lastOpenAt - a.lastOpenAt);
  } else if (ctx.matrixSort === 'oldest') {
    idolStats.sort((a, b) => (a.lastOpenAt || 0) - (b.lastOpenAt || 0));
  }

  const idolMatrixHeader = MATRIX_SERIES.map((sk) => {
    const m = getSeriesMeta(sk);
    return `<th class="im-col-th" title="${esc(m.label)}"><span style="border-bottom:3px solid ${m.color};padding-bottom:2px">${esc(m.shortLabel)}</span></th>`;
  }).join('');

  const idolMatrixRows = idolStats
    .map(({ idol, counts, total, lastOpenAt }) => {
      const unitColor = UNIT_MAP[idol.unitId]?.color ?? '#64748b';
      const daysIdle = lastOpenAt ? Math.max(0, Math.round((nowSec - lastOpenAt) / 86_400)) : null;
      const tds = MATRIX_SERIES.map((sk) => {
        const cnt = counts.get(sk) ?? 0;
        if (cnt === 0) return '<td class="im-td zero">·</td>';
        const m = getSeriesMeta(sk);
        const alpha = Math.min(0.95, 0.22 + cnt * 0.18).toFixed(2);
        return `<td class="im-td hit" style="background:${m.color}33;color:${m.textColor};box-shadow:inset 0 0 0 1px ${m.color}${Math.round(Number(alpha) * 255).toString(16).padStart(2, '0')}" title="${esc(`${idol.fullName} × ${m.label}: ${cnt}回`)}"><strong>${cnt}</strong></td>`;
      }).join('');

      return `
        <tr>
          <th class="im-name-th">
            <button type="button" class="link-btn" data-an-idol="${esc(idol.fullName)}" title="カレンダーで ${esc(idol.fullName)} の全履歴を表示">
              <span class="u-bar" style="background:${unitColor}"></span>${esc(idol.fullName)}
            </button>
          </th>
          ${tds}
          <td class="im-td num"><strong>${total}</strong></td>
          <td class="im-td num">${daysIdle !== null ? `${daysIdle}日` : '—'}</td>
        </tr>
      `;
    })
    .join('');

  // 6. Announce type breakdown bars + Maintenance Dow×Hour heatmap
  const typeCounts = new Map<string, number>();
  for (const it of ctx.allItems) {
    typeCounts.set(it.announceType, (typeCounts.get(it.announceType) ?? 0) + 1);
  }
  const typeBars = Array.from(typeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => ({
      key: k,
      label: ANNOUNCE_TYPE_META[k]?.label ?? k,
      value: v,
      color: ANNOUNCE_TYPE_META[k]?.color ?? '#64748b',
    }));

  const maint = computeMaintenanceHeatmap(ctx.allItems);
  const activeHours = Array.from({ length: 24 }, (_, h) => h).filter((h) =>
    maint.grid.some((row) => row[h] > 0),
  );
  const maintHtml =
    maint.total === 0
      ? '<div class="chart-empty">メンテナンス公告データなし</div>'
      : `
        <div class="svg-scroll">
          <table class="hm-table compact">
            <thead>
              <tr>
                <th>曜＼時</th>
                ${activeHours.map((h) => `<th>${String(h).padStart(2, '0')}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${DOW_ORDER.map((dow, i) => {
                const cells = activeHours
                  .map((h) => {
                    const cnt = maint.grid[dow][h];
                    if (cnt === 0) return '<td class="mh-cell zero"></td>';
                    const ratio = cnt / Math.max(1, maint.maxCount);
                    const alpha = (0.14 + ratio * 0.82).toFixed(2);
                    return `<td class="mh-cell" style="background:rgba(124,58,237,${alpha});color:${ratio > 0.5 ? '#fff' : '#2e1065'}" title="${DOW_LABELS[i]}曜 ${h}時台 JST：${cnt}回">${cnt}</td>`;
                  })
                  .join('');
                return `<tr><th>${DOW_LABELS[i]}</th>${cells}</tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${
          maint.topSlot
            ? `<div class="sub-note">最多メンテナンス枠：<strong>${DOW_LABELS[DOW_ORDER.indexOf(maint.topSlot.dow)]}曜 ${String(maint.topSlot.hour).padStart(2, '0')}:00台 JST</strong>（${maint.topSlot.count} 回 / 全 ${maint.total} 回）</div>`
            : ''
        }
      `;

  container.innerHTML = `
    <div class="panel an-top-bar">
      <div>
        <h2 style="margin:0;font-size:19px;color:#0f172a">統計・分析ダッシュボード</h2>
        <div style="font-size:12.5px;color:#64748b;margin-top:2px">アーカイブ期間：${esc(minDateStr)} ～ ${esc(maxDateStr)} JST（全 ${ctx.allItems.length} 件のお知らせから自動集計）</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
        <div class="seg-group">
          <button type="button" class="seg-btn ${ctx.scope === 'core' ? 'active' : ''}" data-an-scope="core">主軸・新登場</button>
          <button type="button" class="seg-btn ${ctx.scope === 'all' ? 'active' : ''}" data-an-scope="all">全ガシャ (${ctx.allGashaRecords.length})</button>
        </div>
        <button type="button" class="btn btn-sm" id="an-export-csv">ガシャ CSV</button>
        <button type="button" class="btn btn-sm" id="an-export-json">ガシャ JSON</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-k">アーカイブ総数</div>
        <div class="kpi-v">${ctx.allItems.length}<small>件</small></div>
        <div class="kpi-sub">直近30日：+${recent30} 件</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">ガシャ関連公告</div>
        <div class="kpi-v">${ctx.allGashaRecords.length}<small>件</small></div>
        <div class="kpi-sub">主軸新登場 ${coreCount} 件</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">有償限定比率</div>
        <div class="kpi-v">${ctx.allGashaRecords.length ? Math.round((paidCount / ctx.allGashaRecords.length) * 100) : 0}<small>%</small></div>
        <div class="kpi-sub">有償 ${paidCount} / 復刻 ${rerunCount} 件</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">収録ガシャ系列</div>
        <div class="kpi-v">${coreSeriesStats.length}<small>主軸</small></div>
        <div class="kpi-sub">派生含む全 ${allSeriesStats.length} 分類</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">メンテナンス記録</div>
        <div class="kpi-v">${maint.total}<small>回</small></div>
        <div class="kpi-sub">2018年からの公式履歴</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">月別ガシャ系列トレンド（2024–現在｜${ctx.scope === 'core' ? '主軸・新登場' : '全ガシャ関連'}）</div>
      ${renderStackedColumnChartSvg(monthlyData, { height: 260, showEvery: monthlyData.length > 26 ? 2 : 1 })}
      <div class="mini-legend">
        ${monthlySeriesOrder
          .map((sk) => {
            const m = getSeriesMeta(sk);
            return `<span><i style="background:${m.color}"></i>${esc(m.shortLabel)}</span>`;
          })
          .join('')}
      </div>
    </div>

    <div class="two-col-cards">
      <div class="panel">
        <div class="panel-title">上旬 / 中旬 / 下旬 排期ヒートマップ（JST）</div>
        <div class="svg-scroll">
          <table class="hm-table">
            <thead>
              <tr><th>系列</th><th>上旬 (1–10)</th><th>中旬 (11–20)</th><th>下旬 (21–末)</th><th>計</th></tr>
            </thead>
            <tbody>${decadeRows.join('')}</tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title">年別全お知らせ件数（2018–現在）</div>
        ${renderStackedColumnChartSvg(annualData, { height: 245, showEvery: 1 })}
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">全系列ペース・空窗比較表（系列名クリックで 1D 深掘り）</div>
      <div class="svg-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>系列</th>
              <th class="num">件数</th>
              <th class="num">平均間隔</th>
              <th class="num">最短〜最長</th>
              <th class="num">初回</th>
              <th class="num">最新</th>
              <th class="num">網羅</th>
              <th>ステータス</th>
            </tr>
          </thead>
          <tbody>${cadenceRows.join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head-flex">
        <div class="panel-title" style="margin:0">アイドル × 主軸系列 登場マトリクス（名前クリックでカレンダー絞り込み）</div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${ctx.matrixSort === 'unit' ? 'active' : ''}" data-im-sort="unit">ユニット順</button>
          <button type="button" class="seg-btn ${ctx.matrixSort === 'total' ? 'active' : ''}" data-im-sort="total">回数順</button>
          <button type="button" class="seg-btn ${ctx.matrixSort === 'oldest' ? 'active' : ''}" data-im-sort="oldest">久しい順</button>
        </div>
      </div>
      <div class="svg-scroll" style="margin-top:10px">
        <table class="im-table">
          <thead>
            <tr>
              <th class="im-name-th">アイドル</th>
              ${idolMatrixHeader}
              <th class="im-col-th">計</th>
              <th class="im-col-th">最終経過</th>
            </tr>
          </thead>
          <tbody>${idolMatrixRows}</tbody>
        </table>
      </div>
    </div>

    <div class="two-col-cards">
      <div class="panel">
        <div class="panel-title">全お知らせカテゴリ構成（${ctx.allItems.length} 件）</div>
        ${renderHorizontalBars(typeBars)}
      </div>
      <div class="panel">
        <div class="panel-title">メンテナンス曜日 × 時刻ヒートマップ（JST）</div>
        ${maintHtml}
      </div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-an-scope]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onScopeChange(btn.dataset.anScope as GashaScopeKey));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-im-sort]').forEach((btn) => {
    btn.addEventListener('click', () =>
      ctx.onMatrixSortChange(btn.dataset.imSort as 'unit' | 'total' | 'oldest'),
    );
  });
  container.querySelectorAll<HTMLButtonElement>('[data-an-series]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onJumpToSeries(btn.dataset.anSeries as GashaSeriesKey));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-an-idol]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.onJumpToIdolCalendar(btn.dataset.anIdol || 'all'));
  });
  container.querySelector('#an-export-csv')?.addEventListener('click', () => {
    downloadBlob(
      `shinycolors-gasha-${ctx.scope}.csv`,
      serializeGashaCsv(scopedGasha),
      'text/csv; charset=utf-8',
    );
  });
  container.querySelector('#an-export-json')?.addEventListener('click', () => {
    const payload = scopedGasha.map((r) => ({
      id: r.item.id,
      title: r.item.title,
      series: r.series,
      openDateJST: r.openDateStr,
      yearMonth: r.yearMonth,
      decade: r.decade,
      endDateJST: r.endDateStr,
      durationDays: r.durationDays,
      flags: r.flags,
      idols: r.idols,
      cards: r.cards,
    }));
    downloadBlob(
      `shinycolors-gasha-${ctx.scope}.json`,
      JSON.stringify(payload, null, 2),
      'application/json; charset=utf-8',
    );
  });
}
