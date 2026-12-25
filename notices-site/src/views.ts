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
  formatCnIdolName,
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
    return `<span class="status-pill st-active">● 周期稳定 (${daysSinceLast}天前)</span>`;
  }
  if (status === 'slow') {
    return `<span class="status-pill st-slow">▲ 间隔偏长 (${daysSinceLast}天前)</span>`;
  }
  if (status === 'dormant') {
    return `<span class="status-pill st-dormant">○ 长期未开 (${daysSinceLast}天前)</span>`;
  }
  return `<span class="status-pill st-single">・ 单期/不定期 (${daysSinceLast}天前)</span>`;
}

function formatModFlags(rec: EnrichedGashaRecord): string {
  const tags: string[] = [];
  if (rec.flags.isRerun) tags.push('<span class="flag-mini fl-rerun">复刻</span>');
  if (rec.flags.isPaid) tags.push('<span class="flag-mini fl-paid">有偿</span>');
  if (rec.flags.isCollab) tags.push('<span class="flag-mini fl-collab">联动</span>');
  if (rec.flags.isStepUp && !rec.flags.isPaid) tags.push('<span class="flag-mini">阶梯</span>');
  return tags.join('');
}

/**
 * Compact subtitle for calendar cards: keeps original Japanese card names/themes
 * while removing redundant boilerplate words already shown by the series badge or idol name.
 */
function calendarChipSubtitle(rec: EnrichedGashaRecord): string {
  if (rec.series === 'birthday') {
    return rec.cards.length
      ? rec.cards.slice(0, 2).map((c) => c.cardTitle).join(' ')
      : 'HAPPY BIRTHDAY';
  }
  if (rec.themeTag) {
    if (rec.cards.length > 0 && (rec.series === 'special_theme' || rec.series === 'pinup')) {
      return rec.cards.slice(0, 2).map((c) => c.cardTitle).join(' ') + ` · ${rec.themeTag}`;
    }
    return rec.themeTag;
  }
  if (rec.cards.length > 0) {
    return rec.cards.slice(0, 2).map((c) => c.cardTitle).join(' ');
  }
  return rec.item.title
    .replace(/^(?:有償限定|復刻|期間限定|限定入り)\s*/g, '')
    .replace(/^(?:トワイライツコレクション|パラレルコレクション|プレリュードコレクション|キャスティングコレクション|My\s*Songs?\s*Collection)\s*/i, '')
    .replace(/(?:特別アイドル)?スタンプガシャ(?:Plus)?\s*開催[！!]*$/g, '')
    .replace(/開催[！!]*$/g, '')
    .trim() || rec.item.title;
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
  yearFilter: string;
  selectedSeries: ReadonlySet<GashaSeriesKey>;
  idolFilter: string;
  unitFilter: string;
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
  const availableSeries = SERIES_META_LIST.filter((m) => (seriesCounts.get(m.key) ?? 0) > 0);
  const filtered = applyCalendarFilters(ctx);
  const buckets = buildMonthlyBuckets(filtered, ctx.sortOrder);

  const legendHtml = availableSeries
    .map((m) => {
      const cnt = seriesCounts.get(m.key) ?? 0;
      const isActive = ctx.selectedSeries.size === 0 || ctx.selectedSeries.has(m.key);
      const isFocused = ctx.selectedSeries.has(m.key);
      return `
        <div class="series-pill-wrap ${isActive ? '' : 'dim'} ${isFocused ? 'focused' : ''}">
          <button type="button" class="series-pill" data-cal-toggle="${m.key}" style="--sc:${m.color};background:${m.bg};border-color:${isFocused ? m.color : m.border};color:${m.textColor}" title="${esc(`${m.label}（${m.jpName}）：点击筛选/取消筛选`)}">
            <span class="s-dot" style="background:${m.color}"></span>
            <span>${esc(m.shortLabel)}</span>
            <span class="s-cnt">${cnt}</span>
          </button>
          <button type="button" class="series-drill-btn" data-cal-drill="${m.key}" title="进入「${esc(m.label)}」单系列档案">→</button>
        </div>
      `;
    })
    .join('');

  const controlsHtml = `
    <div class="panel cal-controls">
      <div class="cal-toolbar">
        <div class="seg-group" role="tablist" aria-label="日历视角">
          <button type="button" class="seg-btn ${ctx.layout === 'month' ? 'active' : ''}" data-cal-layout="month">2D 月×上中下旬</button>
          <button type="button" class="seg-btn ${ctx.layout === 'swimlane' ? 'active' : ''}" data-cal-layout="swimlane">2D 系列泳道俯瞰</button>
        </div>
        <div class="seg-group" role="tablist" aria-label="筛选口径">
          <button type="button" class="seg-btn ${ctx.scope === 'core' ? 'active' : ''}" data-cal-scope="core">仅主轴新卡池</button>
          <button type="button" class="seg-btn ${ctx.scope === 'all' ? 'active' : ''}" data-cal-scope="all">全部卡池 (${ctx.allGashaRecords.length})</button>
        </div>
        <select id="cal-year" class="ctrl-select" aria-label="按年份筛选">
          <option value="all" ${ctx.yearFilter === 'all' ? 'selected' : ''}>全部年份</option>
          ${years.map((y) => `<option value="${y}" ${ctx.yearFilter === y ? 'selected' : ''}>${y} 年</option>`).join('')}
        </select>
        <select id="cal-unit" class="ctrl-select" aria-label="按组合筛选">
          <option value="all" ${ctx.unitFilter === 'all' ? 'selected' : ''}>全部组合</option>
          ${UNITS.map((u) => `<option value="${u.id}" ${ctx.unitFilter === u.id ? 'selected' : ''}>${esc(u.shortName)}</option>`).join('')}
        </select>
        <select id="cal-idol" class="ctrl-select" aria-label="按偶像筛选">
          <option value="all" ${ctx.idolFilter === 'all' ? 'selected' : ''}>全部偶像 (28+1)</option>
          ${IDOLS.map((i) => `<option value="${esc(i.fullName)}" ${ctx.idolFilter === i.fullName ? 'selected' : ''}>${esc(i.cnName)}（${esc(i.fullName)}）</option>`).join('')}
        </select>
        <button type="button" class="btn btn-sm" id="cal-sort">${ctx.sortOrder === 'desc' ? '↓ 最新月份在前' : '↑ 最早月份在前'}</button>
        ${ctx.selectedSeries.size > 0 ? '<button type="button" class="btn btn-sm" id="cal-reset-series">清除系列筛选</button>' : ''}
      </div>
      <div class="legend-grid">${legendHtml}</div>
      <div class="cal-summary-line">
        当前显示：<strong>${filtered.length}</strong> 条 / <strong>${buckets.length}</strong> 个月（按官服东京时间 JST：上旬 1–10 日・中旬 11–20 日・下旬 21–月末）
        ｜点击系列色签筛选，点右侧「→」进入单系列档案，点击卡片查看日文原文
      </div>
    </div>
  `;

  let bodyHtml = '';
  if (filtered.length === 0) {
    bodyHtml = `<div class="empty-state"><h3>没有符合条件的卡池</h3><p>请尝试放宽年份、系列或偶像筛选条件。</p></div>`;
  } else if (ctx.layout === 'month') {
    bodyHtml = renderMonthDecadeMatrix(buckets);
  } else {
    bodyHtml = renderSwimlaneMatrix(filtered, availableSeries.map((m) => m.key), ctx.selectedSeries, ctx.sortOrder);
  }

  container.innerHTML = `${controlsHtml}${bodyHtml}`;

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
          rec.idols.length > 0
            ? rec.idols.slice(0, 3).map(formatShortIdolName).join('・') +
              (rec.idols.length > 3 ? ` +${rec.idols.length - 3}` : '')
            : '';
        const durText = rec.durationDays ? `${rec.durationDays}天` : '';
        const subTitle = calendarChipSubtitle(rec);
        const tipLines = [
          `[${meta.label}] ${rec.item.title}`,
          `期间：${rec.openDateStr}${rec.endDateStr ? ` ～ ${rec.endDateStr}（${rec.durationDays}天）` : ''} JST`,
          rec.cards.length ? `对象：${rec.cards.map((c) => `${c.rarity}${c.cardTitle}${formatCnIdolName(c.idol)}`).join(' / ')}` : '',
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
              <span class="cal-chip-title">${esc(subTitle)}</span>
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
            <div class="cm-total">共 ${b.total} 期</div>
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

  const cellMap = new Map<string, EnrichedGashaRecord[]>();
  for (const r of filtered) {
    const k = `${r.series}|${r.yearMonth}:${r.decade}`;
    const arr = cellMap.get(k);
    if (arr) arr.push(r);
    else cellMap.set(k, [r]);
  }

  const headMonths = monthSet
    .map((ym) => `<th colspan="3" class="sw-m-th">${esc(ym.replace('-', '/'))}</th>`)
    .join('');
  const headDecs = cols.map((c) => `<th class="sw-d-th">${c.decShort}</th>`).join('');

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
            .slice(0, 1)
            .map(formatShortIdolName)
            .join('');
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
            <button type="button" class="sw-series-btn" data-cal-drill="${sk}" title="查看「${esc(meta.label)}」全部历史与节奏统计">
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
      <div class="sw-hint">可横向滚动俯瞰所有系列的排期节奏与更替（点击色块看公告原文，点击左侧系列名进入单系列档案）</div>
      <div class="sw-scroll">
        <table class="sw-table">
          <thead>
            <tr>
              <th rowspan="2" class="sw-corner-th">系列 ＼ 时期</th>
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
        <button type="button" class="series-tab-chip ${active ? 'active' : ''}" data-series-pick="${s.series}" style="--sc:${m.color};${active ? `background:${m.color};color:#fff;border-color:${m.color}` : `background:${m.bg};color:${m.textColor};border-color:${m.border}`}" title="${esc(m.jpName)}">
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

  const gapById = new Map<string, number>();
  for (const gp of stats.gapPoints) gapById.set(gp.id, gp.gapDays);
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
              return `<span class="card-tag-mini" style="border-left-color:${unitColor}">${esc(formatCnIdolName(idol))}</span>`;
            })
            .join('');

      return `
        <article class="sr-item ${bannerUrl ? '' : 'no-banner'}" data-open-notice="${esc(rec.item.id)}" role="button" tabindex="0">
          <div class="sr-seq">#${String(seqNum).padStart(2, '0')}</div>
          <div class="sr-main">
            <div class="card-meta" style="margin-bottom:4px">
              <span class="date-str">${esc(rec.openDateStr)} <small>${decLbl}</small></span>
              ${rec.durationDays ? `<span class="tab-mini">持续 ${rec.durationDays} 天</span>` : ''}
              ${gap !== undefined ? `<span class="gap-pill">距上期 +${gap}天</span>` : ''}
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
      <div class="panel-title">选择单一系列（1D 历史档案）</div>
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
          <p style="margin:6px 0 0;font-size:13px;color:#64748b">${esc(currentMeta.description)}　<small style="color:#94a3b8">官方日文名：${esc(currentMeta.jpName)}</small></p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-sm" id="sr-to-cal">在日历中查看</button>
          <button type="button" class="btn btn-sm" id="sr-export-csv">导出 CSV</button>
          <button type="button" class="btn btn-sm" id="sr-sort">${ctx.sortOrder === 'desc' ? '↓ 最新期在前' : '↑ 从首期正序'}</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-k">累计期数</div>
          <div class="kpi-v">${stats.rawCount}<small>期</small></div>
          <div class="kpi-sub">去重后 ${stats.distinctReleases} 波次</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">平均间隔</div>
          <div class="kpi-v">${stats.avgGapDays ?? '—'}<small>${stats.avgGapDays ? '天' : ''}</small></div>
          <div class="kpi-sub">中位 ${stats.medianGapDays ?? '—'} / 最短 ${stats.minGapDays ?? '—'} / 最长 ${stats.maxGapDays ?? '—'} 天</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">时间跨度</div>
          <div class="kpi-v kpi-v-sm">${esc(stats.firstDateStr)}</div>
          <div class="kpi-sub">最新一期：${esc(stats.lastDateStr)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">偶像覆盖率</div>
          <div class="kpi-v">${stats.idolCoverage}<small>/28</small></div>
          <div class="kpi-sub">尚未登场 ${missingIdols.length} 人</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">旬度分布（上/中/下）</div>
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
      <div class="panel-title">发布间隔节奏图（距上一期天数 · 点击柱子直达原文）</div>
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
          <div class="panel-title">已登场偶像统计（${appearedIdols.length} 人）</div>
          <div class="idol-chip-wall">
            ${appearedIdols
              .map((idol) => {
                const info = stats.idolCounts.get(idol.fullName)!;
                const unitColor = UNIT_MAP[idol.unitId]?.color ?? '#64748b';
                return `<span class="idol-stat-chip" style="border-left-color:${unitColor}" title="${esc(idol.fullName)}">${esc(idol.cnName)} <strong>×${info.count}</strong></span>`;
              })
              .join('')}
          </div>
        </div>
        <div class="panel">
          <div class="panel-title">尚未登场偶像（${missingIdols.length} / 28 人）</div>
          ${
            missingIdols.length > 0
              ? `<div class="idol-chip-wall">
                  ${missingIdols
                    .map((idol) => {
                      const unitColor = UNIT_MAP[idol.unitId]?.color ?? '#64748b';
                      return `<span class="idol-stat-chip missing" style="border-left-color:${unitColor}" title="${esc(idol.fullName)}">${esc(idol.cnName)}</span>`;
                    })
                    .join('')}
                </div>`
              : '<div class="chart-empty" style="color:#059669">全 28 位偶像均已登场！</div>'
          }
        </div>
      </div>
    `
        : ''
    }

    <div class="panel">
      <div class="panel-title">全部往期清单（共 ${orderedReleases.length} 期 · 标题与卡名保留日文原文）</div>
      <div class="sr-list">${rowsHtml || '<div class="chart-empty">暂无记录</div>'}</div>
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

const DOW_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];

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
      if (otherVal > 0) segs.push({ key: 'other', label: '其他', value: otherVal, color: '#94a3b8' });
      return {
        label: ym,
        shortLabel: ym.slice(2),
        total: segs.reduce((s, x) => s + x.value, 0),
        segments: segs,
      };
    });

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
          <button type="button" class="link-btn" data-an-series="${s.series}" title="${esc(meta.jpName)}">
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

  const cadenceRows = (ctx.scope === 'core' ? coreSeriesStats : allSeriesStats)
    .sort((a, b) => b.rawCount - a.rawCount)
    .map((s) => {
      const meta = getSeriesMeta(s.series);
      return `
        <tr>
          <th>
            <button type="button" class="link-btn" data-an-series="${s.series}" title="${esc(meta.jpName)}">
              <span class="s-dot" style="background:${meta.color}"></span>${esc(meta.shortLabel)}
            </button>
          </th>
          <td class="num"><strong>${s.rawCount}</strong></td>
          <td class="num">${s.avgGapDays !== null ? `${s.avgGapDays}天` : '—'}</td>
          <td class="num">${s.minGapDays !== null ? `${s.minGapDays}〜${s.maxGapDays}天` : '—'}</td>
          <td class="num">${esc(s.firstDateStr)}</td>
          <td class="num">${esc(s.lastDateStr)}</td>
          <td class="num">${s.idolCoverage}/28</td>
          <td>${statusBadgeHtml(s.status, s.daysSinceLast)}</td>
        </tr>
      `;
    });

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
    return `<th class="im-col-th" title="${esc(`${m.label}（${m.jpName}）`)}"><span style="border-bottom:3px solid ${m.color};padding-bottom:2px">${esc(m.shortLabel)}</span></th>`;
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
        return `<td class="im-td hit" style="background:${m.color}33;color:${m.textColor};box-shadow:inset 0 0 0 1px ${m.color}${Math.round(Number(alpha) * 255).toString(16).padStart(2, '0')}" title="${esc(`${idol.cnName} × ${m.label}：${cnt} 次`)}"><strong>${cnt}</strong></td>`;
      }).join('');

      return `
        <tr>
          <th class="im-name-th">
            <button type="button" class="link-btn" data-an-idol="${esc(idol.fullName)}" title="在日历中筛选 ${esc(idol.cnName)}（${esc(idol.fullName)}）">
              <span class="u-bar" style="background:${unitColor}"></span>${esc(idol.cnName)}
            </button>
          </th>
          ${tds}
          <td class="im-td num"><strong>${total}</strong></td>
          <td class="im-td num">${daysIdle !== null ? `${daysIdle}天` : '—'}</td>
        </tr>
      `;
    })
    .join('');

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
      ? '<div class="chart-empty">暂无维护公告数据</div>'
      : `
        <div class="svg-scroll">
          <table class="hm-table compact">
            <thead>
              <tr>
                <th>星期＼时</th>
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
                    return `<td class="mh-cell" style="background:rgba(124,58,237,${alpha});color:${ratio > 0.5 ? '#fff' : '#2e1065'}" title="${DOW_LABELS[i]} ${h}:00 JST：${cnt} 次">${cnt}</td>`;
                  })
                  .join('');
                return `<tr><th>${DOW_LABELS[i]}</th>${cells}</tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        ${
          maint.topSlot
            ? `<div class="sub-note">最高频维护时段：<strong>${DOW_LABELS[DOW_ORDER.indexOf(maint.topSlot.dow)]} ${String(maint.topSlot.hour).padStart(2, '0')}:00 JST</strong>（${maint.topSlot.count} 次 / 共 ${maint.total} 次）</div>`
            : ''
        }
      `;

  container.innerHTML = `
    <div class="panel an-top-bar">
      <div>
        <h2 style="margin:0;font-size:19px;color:#0f172a">统计分析总览</h2>
        <div style="font-size:12.5px;color:#64748b;margin-top:2px">归档跨度：${esc(minDateStr)} ～ ${esc(maxDateStr)} JST（基于全部 ${ctx.allItems.length} 条官方公告实时计算）</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
        <div class="seg-group">
          <button type="button" class="seg-btn ${ctx.scope === 'core' ? 'active' : ''}" data-an-scope="core">仅主轴新卡池</button>
          <button type="button" class="seg-btn ${ctx.scope === 'all' ? 'active' : ''}" data-an-scope="all">全部卡池 (${ctx.allGashaRecords.length})</button>
        </div>
        <button type="button" class="btn btn-sm" id="an-export-csv">导出 CSV</button>
        <button type="button" class="btn btn-sm" id="an-export-json">导出 JSON</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-k">归档公告总数</div>
        <div class="kpi-v">${ctx.allItems.length}<small>条</small></div>
        <div class="kpi-sub">近 30 天新增 +${recent30} 条</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">卡池相关公告</div>
        <div class="kpi-v">${ctx.allGashaRecords.length}<small>条</small></div>
        <div class="kpi-sub">主轴新登场 ${coreCount} 期</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">有偿限定占比</div>
        <div class="kpi-v">${ctx.allGashaRecords.length ? Math.round((paidCount / ctx.allGashaRecords.length) * 100) : 0}<small>%</small></div>
        <div class="kpi-sub">有偿池 ${paidCount} / 复刻 ${rerunCount} 条</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">收录卡池系列</div>
        <div class="kpi-v">${coreSeriesStats.length}<small>主轴</small></div>
        <div class="kpi-sub">含派生共 ${allSeriesStats.length} 类</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">维护记录总数</div>
        <div class="kpi-v">${maint.total}<small>次</small></div>
        <div class="kpi-sub">自 2018 年起官方全量</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">月度卡池系列构成趋势（2024–至今｜${ctx.scope === 'core' ? '仅主轴新卡池' : '全部卡池'}）</div>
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
        <div class="panel-title">上旬 / 中旬 / 下旬 排期偏好热力表（JST）</div>
        <div class="svg-scroll">
          <table class="hm-table">
            <thead>
              <tr><th>系列</th><th>上旬 (1–10)</th><th>中旬 (11–20)</th><th>下旬 (21–末)</th><th>合计</th></tr>
            </thead>
            <tbody>${decadeRows.join('')}</tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title">年度公告总数演变（2018–至今）</div>
        ${renderStackedColumnChartSvg(annualData, { height: 245, showEvery: 1 })}
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">全系列排期节奏与空窗对比（点击系列名进入 1D 档案）</div>
      <div class="svg-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>系列</th>
              <th class="num">期数</th>
              <th class="num">平均间隔</th>
              <th class="num">最短〜最长</th>
              <th class="num">首期日期</th>
              <th class="num">最新日期</th>
              <th class="num">覆盖率</th>
              <th>当前状态</th>
            </tr>
          </thead>
          <tbody>${cadenceRows.join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head-flex">
        <div class="panel-title" style="margin:0">偶像 × 主轴系列登场矩阵（点击偶像名跳回日历筛选）</div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${ctx.matrixSort === 'unit' ? 'active' : ''}" data-im-sort="unit">按组合排序</button>
          <button type="button" class="seg-btn ${ctx.matrixSort === 'total' ? 'active' : ''}" data-im-sort="total">按总次数</button>
          <button type="button" class="seg-btn ${ctx.matrixSort === 'oldest' ? 'active' : ''}" data-im-sort="oldest">按最久未出</button>
        </div>
      </div>
      <div class="svg-scroll" style="margin-top:10px">
        <table class="im-table">
          <thead>
            <tr>
              <th class="im-name-th">偶像</th>
              ${idolMatrixHeader}
              <th class="im-col-th">合计</th>
              <th class="im-col-th">距上次</th>
            </tr>
          </thead>
          <tbody>${idolMatrixRows}</tbody>
        </table>
      </div>
    </div>

    <div class="two-col-cards">
      <div class="panel">
        <div class="panel-title">全部公告分类占比（共 ${ctx.allItems.length} 条）</div>
        ${renderHorizontalBars(typeBars)}
      </div>
      <div class="panel">
        <div class="panel-title">维护公告星期 × 时段热力图（JST）</div>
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
      seriesLabel: getSeriesMeta(r.series).label,
      openDateJST: r.openDateStr,
      yearMonth: r.yearMonth,
      decade: r.decade,
      endDateJST: r.endDateStr,
      durationDays: r.durationDays,
      flags: r.flags,
      idols: r.idols.map(formatCnIdolName),
      idolsJp: r.idols,
      cards: r.cards.map((c) => ({ ...c, idolCn: formatCnIdolName(c.idol) })),
    }));
    downloadBlob(
      `shinycolors-gasha-${ctx.scope}.json`,
      JSON.stringify(payload, null, 2),
      'application/json; charset=utf-8',
    );
  });
}
