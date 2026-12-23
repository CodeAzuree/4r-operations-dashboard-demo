const { roles, dateAt, min, end, summarize, combine } = OPS_DATA
const { menus, menuNames, pages, bankScopes, subjects, typesFor, vocabularyScopes } = OPS_CATALOG
const number = new Intl.NumberFormat('zh-CN')
const format = value => number.format(value)
const percent = (value, total) => total ? (value / total * 100).toFixed(1) + '%' : '—'
const shortDate = date => date.slice(5).replace('-', '.')
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]

const viewNames = {
  overview: { label: '访问概览', title: '运营看板', description: '查看教师端、学生端的菜单访问情况和教师端的功能使用情况。', icon: 'dashboard' },
  pages: { label: '页面分析', description: '按菜单路径查看访问量和访客数。点击页面名称可查看详情和关联功能。', icon: 'pages' },
  features: { label: '功能分析', description: '按业务场景查看教师端按钮使用情况。悬停功能名称查看说明，点击查看明细。', icon: 'activity' }
}
const visitedViews = new Set(['overview'])
const indicators = [
  { key: 'pv', label: '访问量', unit: 'PV', icon: 'pages', color: 'blue', definition: '成功进入菜单页面的总次数' },
  { key: 'uv', label: '访客数', unit: 'UV', icon: 'users', color: 'green', definition: '在所选范围按访问端和登录账号去重' },
  { key: 'click', label: '点击次数', unit: '教师端', icon: 'cursor', color: 'amber', definition: '教师端实际触发功能按钮的总次数' },
  { key: 'clickers', label: '点击人数', unit: '教师端', icon: 'userCheck', color: 'violet', definition: '在所选范围内点击过按钮的去重教师账号数' }
]
const state = {
  view: 'overview', role: 'all', group: '', menu: '',
  start: dateAt(end, -6), end, metric: 'pv', selectedDay: null,
  pageQuery: '', featureQuery: '', dimensions: {}, mode: 'detail',
  pageSort: { key: null, direction: -1 }, featureSort: { key: null, direction: -1 }
}
let current
let previous
let visibleFeatures = []

const iconPaths = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  pages: 'M8 6h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M3 17V5a2 2 0 0 1 2-2h11 M10 11h6 M10 15h6',
  activity: 'M3 12h4l3-7 4 14 3-7h4',
  users: 'M12 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M5 20v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1 M18 4a3 3 0 0 1 0 6 M21 15a4 4 0 0 1 1 3',
  userCheck: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M3 21v-1a7 6 0 0 1 13-3 M16 10l2 2 4-5',
  cursor: 'M6 3l13 10-6 1-3 6L6 3z M4 9l-2 2 M11 3l2-2',
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M3 10h18 M8 3v4 M16 3v4 M8 14h2 M14 14h2',
  chevronDown: 'M6 9l6 6 6-6',
  book: 'M12 6c-2-2-5-3-9-2v14c4-1 7 0 9 2 2-2 5-3 9-2V4c-4-1-7 0-9 2z M12 6v14',
  external: 'M12 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6 M14 4h6v6 M20 4l-9 9',
  close: 'M6 6l12 12 M18 6L6 18',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13z M16 16l4 4'
}

function drawIcons(container = document) {
  for (const icon of container.querySelectorAll('[data-icon]:empty')) {
    const name = icon.dataset.icon
    const size = ['chevronDown', 'external'].includes(name) ? 13 : 17
    const canvas = document.createElement('canvas')
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(size * dpr)
    canvas.height = Math.round(size * dpr)
    canvas.style.width = size + 'px'
    canvas.style.height = size + 'px'
    const context = canvas.getContext('2d')
    context.scale(canvas.width / 24, canvas.height / 24)
    context.strokeStyle = getComputedStyle(icon).color
    context.lineWidth = 1.8
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.stroke(new Path2D(iconPaths[name]))
    icon.setAttribute('aria-hidden', 'true')
    icon.append(canvas)
  }
}

function selectPressed(selector, key, value) {
  for (const button of $$(selector)) {
    button.setAttribute('aria-pressed', String(button.dataset[key] === value))
  }
}

function renderKpis() {
  const grid = $('#kpis')
  const withButtons = current.features.length > 0
  grid.classList.toggle('pages-only', !withButtons)
  grid.innerHTML = indicators.filter(({ key }) => withButtons || !key.startsWith('click')).map(({ key, label, unit, icon, color, definition }) => {
    const comparison = previous.totals[key]
    const change = comparison ? (current.totals[key] - comparison) / comparison * 100 : null
    const difference = change === null ? '—' : (change > 0 ? '+' : '') + change.toFixed(1) + '%'
    return `<article class="kpi-card accent-${color}" title="${definition}">
      <span class="kpi-icon"><span data-icon="${icon}"></span></span>
      <div class="kpi-label">${label}${unit ? '<small>' + unit + '</small>' : ''}</div>
      <strong class="kpi-value">${format(current.totals[key])}</strong>
      <div class="kpi-foot"><strong class="${change > 0 ? 'positive' : change < 0 ? 'negative' : ''}">${difference}</strong><span>较上一等长周期</span></div>
    </article>`
  }).join('')
  drawIcons(grid)
}

function roleDot(role) {
  return `<i class="color-dot" style="--series:${roles[role].color}" aria-hidden="true"></i>`
}

function renderShare() {
  const total = current.totals.pv
  $('#total-pv').textContent = format(total)
  $('#donut').classList.toggle('is-empty', total === 0)
  $('#donut').style.setProperty('--teacher-share', ((current.totalsByRole.teacher || 0) / total * 100 || 0) + '%')
  $('#share-key').innerHTML = Object.entries(current.totalsByRole).map(([role, count]) =>
    `<div class="share-row">${roleDot(role)}<span>${roles[role].label}</span><strong>${format(count)}</strong><span>${percent(count, total)}</span></div>`
  ).join('')
}

function chartRoles() {
  return state.metric.startsWith('click') ? ['teacher'] : Object.keys(current.totalsByRole)
}

function renderChartKey() {
  const buttons = state.metric.startsWith('click')
  const metric = indicators.find(item => item.key === state.metric)
  $('#trend-heading').textContent = buttons ? '点击趋势' : '访问趋势'
  $('#trend-description').textContent = '按日查看' + (buttons ? '教师端按钮' : '菜单页面') + metric.label
  $('#chart-key').innerHTML = chartRoles().map(role => `<span>${roleDot(role)}${roles[role].label}</span>`).join('')
  for (const button of $$('[data-metric]')) {
    button.hidden = !current.features.length && button.dataset.metric.startsWith('click')
  }
  selectPressed('[data-metric]', 'metric', state.metric)
}

const chart = $('#trend-chart')
const tooltip = $('#chart-tooltip')
let chartFrame

function traceCurve(ctx, points) {
  ctx.moveTo(points[0].x, points[0].y)
  for (let index = 1; index < points.length; index++) {
    const prior = points[index - 1]
    const point = points[index]
    const middleX = (prior.x + point.x) / 2
    ctx.bezierCurveTo(middleX, prior.y, middleX, point.y, point.x, point.y)
  }
}

function axisStep(maximum) {
  const ideal = Math.max(1, maximum / 4)
  const power = 10 ** Math.floor(Math.log10(ideal))
  return [1, 2, 2.5, 5, 10].find(step => step * power >= ideal) * power
}

function renderChart() {
  const { width, height } = chart.getBoundingClientRect()
  if (!width || !height) return
  const scale = window.devicePixelRatio || 1
  chart.width = Math.round(width * scale)
  chart.height = Math.round(height * scale)
  const ctx = chart.getContext('2d')
  ctx.scale(chart.width / width, chart.height / height)
  ctx.font = '12px system-ui, sans-serif'
  const dayCount = current.trend.length
  const series = chartRoles()
  const trend = current.trend
  const largest = Math.max(...trend.flatMap(day => series.map(role => day.daily[role][state.metric])))
  const step = axisStep(largest)
  const maximum = Math.ceil(Math.max(largest, 1) / step) * step
  const xStart = ctx.measureText(format(maximum)).width + 14
  const xEnd = width - 19
  const chartTop = 15
  const chartBottom = height - 30
  const xAt = i => dayCount === 1 ? (xStart + xEnd) / 2 : xStart + i * (xEnd - xStart) / (dayCount - 1)
  const yAt = value => chartBottom - value / maximum * (chartBottom - chartTop)
  const points = Object.fromEntries(series.map(role => [role,
    trend.map((day, index) => ({ x: xAt(index), y: yAt(day.daily[role][state.metric]) }))
  ]))
  chartFrame = { xStart, xEnd, dayCount, width }

  ctx.fillStyle = '#606266'
  ctx.strokeStyle = '#e4e7ed'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let tick = 0; tick <= maximum; tick += step) {
    const y = yAt(tick)
    ctx.setLineDash(tick === 0 ? [] : [3, 4])
    ctx.beginPath()
    ctx.moveTo(xStart, y)
    ctx.lineTo(xEnd, y)
    ctx.stroke()
    ctx.fillText(format(tick), xStart - 9, y)
  }
  ctx.setLineDash([])

  ctx.textAlign = 'center'
  const labels = Math.min(dayCount, Math.max(2, Math.floor((xEnd - xStart) / 49) + 1))
  for (let label = 0; label < labels; label++) {
    const index = labels === 1 ? 0 : Math.round(label * (dayCount - 1) / (labels - 1))
    ctx.fillText(shortDate(trend[index].date), xAt(index), height - 12)
  }

  for (const role of [...series].reverse()) {
    const values = points[role]
    const color = roles[role].color
    if (dayCount > 1) {
      const gradient = ctx.createLinearGradient(0, chartTop, 0, chartBottom)
      gradient.addColorStop(0, color + '29')
      gradient.addColorStop(1, color + '03')
      ctx.beginPath()
      traceCurve(ctx, values)
      ctx.lineTo(xEnd, chartBottom)
      ctx.lineTo(xStart, chartBottom)
      ctx.closePath()
      ctx.fillStyle = gradient
      ctx.fill()
      ctx.beginPath()
      traceCurve(ctx, values)
      ctx.strokeStyle = color
      ctx.lineWidth = 2.5
      ctx.stroke()
    }
  }

  const selected = state.selectedDay
  if (selected !== null) {
    ctx.strokeStyle = '#a8abb2'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 4])
    ctx.beginPath()
    ctx.moveTo(xAt(selected), chartTop)
    ctx.lineTo(xAt(selected), chartBottom)
    ctx.stroke()
    ctx.setLineDash([])
  }
  if (dayCount < 10 || selected !== null) {
    for (const role of series) {
      points[role].forEach((point, index) => {
        if (index !== selected && dayCount >= 10) return
        ctx.beginPath()
        ctx.arc(point.x, point.y, index === selected ? 5 : 3, 0, Math.PI * 2)
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = roles[role].color
        ctx.stroke()
      })
    }
  }

  tooltip.hidden = selected === null
  if (selected !== null) {
    const day = trend[selected]
    tooltip.innerHTML = `<strong>${day.date}</strong>` + series.map(role =>
      `<div>${roleDot(role)}${roles[role].label}<b>${format(day.daily[role][state.metric])}</b></div>`
    ).join('')
    const x = xAt(selected)
    tooltip.style.left = Math.max(2, x + tooltip.offsetWidth + 12 < width ? x + 10 : x - tooltip.offsetWidth - 10) + 'px'
  }
}

function inspectDay(index, announce = false) {
  if (index === state.selectedDay && !announce) return
  state.selectedDay = index
  renderChart()
  if (announce && index !== null) {
    const { date, daily } = current.trend[index]
    const metricName = indicators.find(metric => metric.key === state.metric).label
    const values = chartRoles().map(role => roles[role].label + format(daily[role][state.metric]))
    $('#chart-reading').textContent = [date, metricName, ...values].join('，')
  }
}

const pageColumns = [['role', '访问端'], ['page', '菜单路径'], ['pv', '访问量（PV）'], ['uv', '访客数（UV）']]
const clickColumns = [['click', '点击次数'], ['clickers', '点击人数']]
const featureColumns = [['role', '访问端'], ['page', '菜单路径'], ['label', '功能名称'], ['position', '所在位置'], ...clickColumns]
const pageColumnsCompact = [['name', '页面'], ['role', '访问端'], ['pv', '访问量'], ['uv', '访客数']]
const featureColumnsCompact = [['label', '功能名称'], ['source', '菜单页面'], ...clickColumns]
const numeric = key => ['pv', 'uv', 'click', 'clickers'].includes(key)
const metricValue = (row, key) => key === 'uv' || key === 'clickers' ? row.actors.size : row.count
const badge = role => `<span class="role-tag role-${role}">${roles[role].label}</span>`
const pageLink = page => `<button class="row-link" type="button" data-page-detail="${page.id}">${page.name}</button>`

function pageCell(page, key) {
  if (key === 'page') {
    const prefix = page.path === page.name ? '' : `<span class="path-prefix">${menuNames[page.group]} / </span>`
    return prefix + pageLink(page)
  }
  if (key === 'name') return pageLink(page)
  if (key === 'role') return badge(page.role)
  return format(metricValue(page, key))
}

function positionText(row) {
  return row.entries.length ? row.position + ' · ' + row.entries.join(' / ') : row.position
}

// 汇总只合并同一菜单、同一功能标识的路径，保留明细以便查看入口数据。
function groupFeatures(rows) {
  const groups = new Map()
  for (const row of rows) {
    const key = row.page.id + ':' + row.id
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }
  return [...groups.values()].map(items => {
    const first = items[0]
    if (items.length === 1) return first
    const { bank_scope, subject, vocabulary_scope } = first.dimensions
    const position = bank_scope ? '系统题库 / 分校题库' : vocabulary_scope ? '系统词库 / 自定义词库'
      : subject ? '布置作业 · ' + items.length + ' 种组合' : first.position
    const note = first.id.endsWith('_switch')
      ? '仅统计主动切换，默认选中和重复选择当前项不计。'
      : '汇总当前筛选内的「' + first.summaryLabel + '」。各场景的点击次数相加，点击人数重新去重。'
    return { ...first, ...combine(items), label: first.summaryLabel, entries: [], position, note, items }
  })
}

function featureCell(row, key, compact = false) {
  if (key === 'label') {
    const noteId = 'note-' + (compact ? 'top-' : '') + row.uid
    return `<button class="row-link" type="button" data-feature-detail="${row.uid}" aria-haspopup="dialog" aria-describedby="${noteId}">${row.label}</button>
      <span id="${noteId}" class="visually-hidden">${row.page.name} · ${row.note}</span>`
  }
  if (key === 'source') return row.page.name
  if (key === 'page') return row.page.path
  if (key === 'position') return positionText(row)
  if (key === 'role') return badge(row.role)
  return format(metricValue(row, key))
}

function sorted(rows, sort) {
  const { key, direction } = sort
  if (!key) return rows
  return [...rows].sort((a, b) => direction * (metricValue(a, key) - metricValue(b, key)))
}

function renderTable(target, rows, columns, getCell, { caption, type, empty } = {}) {
  target.scrollTop = 0
  if (!rows.length) {
    target.innerHTML = `<p class="table-empty">${empty || '没有匹配结果，请调整筛选条件。'}</p>`
    return
  }
  const sort = type && state[type + 'Sort']
  const header = columns.map(([key, label]) => {
    const sorting = sort && numeric(key)
    const active = sorting && sort.key === key
    const ariaSort = active ? ` aria-sort="${sort.direction === 1 ? 'ascending' : 'descending'}"` : ''
    const marker = active ? (sort.direction === 1 ? '▴' : '▾') : '↕'
    const text = sorting ? `<button class="sort-button" type="button" data-sort="${type}" data-sort-key="${key}">${label} <span class="sort-indicator" aria-hidden="true">${marker}</span></button>` : label
    return `<th scope="col" class="${numeric(key) ? 'table-number' : ''}"${ariaSort}>${text}</th>`
  }).join('')
  const body = sorted(rows, sort || {}).map(row => `<tr>${columns.map(([key]) =>
    `<td class="${numeric(key) ? 'table-number' : 'field-' + key}">${getCell(row, key)}</td>`
  ).join('')}</tr>`).join('')
  target.innerHTML = `<table><caption class="visually-hidden">${caption}</caption><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`
}

function matches(query, ...fields) {
  const text = fields.join(' ').toLowerCase()
  return query.toLowerCase().trim().split(/\s+/).every(part => text.includes(part))
}

function renderPages() {
  const rows = current.pages.filter(page => matches(state.pageQuery, roles[page.role].label, page.path))
  const total = combine(rows)
  $('#page-count').innerHTML = `<span>共 ${rows.length} 个菜单页面</span><span>访问量 ${format(total.count)} 次</span><span>访客数 ${format(total.actors.size)} 人</span>`
  renderTable($('#all-pages'), rows, pageColumns, pageCell, { caption: '菜单页面访问统计', type: 'page' })
}

function noButtons() {
  return Object.keys(current.totalsByRole).every(role => role === 'student')
    ? '本期学生端仅统计菜单访问。' : '所选菜单本期仅统计页面访问。'
}

function renderFeatureOptions() {
  const options = {
    bank_scope: ['全部题库范围', bankScopes],
    subject: ['全部科目', subjects],
    homework_type: ['全部作业类型', typesFor(state.dimensions.subject)],
    vocabulary_scope: ['全部词库类型', vocabularyScopes]
  }
  for (const select of $$('[data-dim]')) {
    const key = select.dataset.dim
    const [title, values] = options[key]
    const available = current.features.some(row => row.dimensions[key])
    select.parentElement.hidden = !available
    select.replaceChildren(new Option(title, ''), ...values.map(value => new Option(value, value)))
    select.value = state.dimensions[key] || ''
  }
}

function renderFeatures() {
  closeFeatureHelp()
  const { dimensions, featureQuery, mode } = state
  const paths = current.features.filter(row =>
    Object.entries(dimensions).every(([key, value]) => row.dimensions[key] === value) &&
    matches(featureQuery, row.label, row.summaryLabel, row.page.path, positionText(row), ...Object.values(row.dimensions))
  )
  const total = combine(paths)
  const summary = mode === 'summary'
  visibleFeatures = summary ? groupFeatures(paths) : paths
  const scope = summary ? `${visibleFeatures.length} 项功能（${paths.length} 条统计路径）` : `${paths.length} 条统计路径`
  $('#page-description').textContent = current.features.length ? viewNames.features.description : '本期功能分析仅涵盖教师端指定菜单。'
  $('#feature-count').innerHTML = current.features.length
    ? `<span>共 ${scope}</span><span>点击次数 ${format(total.count)} 次</span><span>点击人数 ${format(total.actors.size)} 人</span>`
    : '当前范围无按钮统计项。'
  $('#feature-filters').hidden = $('.feature-mode').hidden = !current.features.length
  $('#clear-feature').disabled = !featureQuery && !Object.keys(dimensions).length
  selectPressed('[data-mode]', 'mode', mode)
  renderFeatureOptions()
  renderTable($('#all-features'), visibleFeatures, featureColumns, featureCell, {
    caption: '教师端功能按钮点击统计', type: 'feature', empty: current.features.length ? '' : noButtons()
  })
}

function renderMenuOptions() {
  const groups = $('#menu-filter')
  const leaf = $('#menu-page')
  groups.replaceChildren(new Option('全部一级菜单', ''))
  leaf.replaceChildren(new Option('全部菜单页面', ''))
  for (const [role, entries] of Object.entries(menus)) {
    if (state.role !== 'all' && role !== state.role) continue
    const optGroup = document.createElement('optgroup')
    optGroup.label = roles[role].label
    for (const [id, name] of entries) {
      const disambiguate = state.role === 'all' && name === '首页'
      optGroup.append(new Option(disambiguate ? roles[role].label + ' · ' + name : name, id))
    }
    groups.append(optGroup)
    const candidates = pages[role].filter(page => !state.group || page.group === state.group)
    if (!candidates.length) continue
    const pageGroup = document.createElement('optgroup')
    pageGroup.label = roles[role].label
    for (const page of candidates) {
      const disambiguate = state.role === 'all' && page.name === '首页'
      pageGroup.append(new Option(disambiguate ? roles[role].label + ' · 首页' : page.name, page.id))
    }
    leaf.append(pageGroup)
  }
  groups.value = state.group
  leaf.value = state.menu
  leaf.parentElement.hidden = !!state.group && leaf.options.length === 2
}

function renderOverview() {
  renderKpis()
  renderChartKey()
  renderChart()
  renderShare()
  const top = rows => [...rows].sort((a, b) => b.count - a.count).slice(0, 5)
  visibleFeatures = top(groupFeatures(current.features))
  $('#view-features').hidden = !current.features.length
  renderTable($('#top-pages'), top(current.pages), pageColumnsCompact, pageCell, { caption: '访问量最高的五个菜单页面' })
  renderTable($('#top-features'), visibleFeatures, featureColumnsCompact, (row, key) => featureCell(row, key, true),
    { caption: '点击次数最高的五个功能', empty: noButtons() })
}

function renderActiveView() {
  closeFeatureHelp()
  for (const view of Object.keys(viewNames)) {
    $('#' + view + '-view').hidden = view !== state.view
  }
  if (state.view === 'pages') renderPages()
  else if (state.view === 'features') renderFeatures()
  else renderOverview()
}

function updateData(announce = true) {
  current = summarize(state.start, state.end, state.role, state.group, state.menu)
  const days = current.trend.length
  previous = summarize(dateAt(state.start, -days), dateAt(state.start, -1), state.role, state.group, state.menu)
  state.selectedDay = null
  if (!current.features.length && state.metric.startsWith('click')) state.metric = 'pv'
  $('#date-label').textContent = shortDate(state.start) + ' – ' + shortDate(state.end)
  $('#date-start').value = state.start
  $('#date-end').value = state.end
  selectPressed('[data-role]', 'role', state.role)
  selectPressed('[data-days]', 'days', state.end === end ? String(days) : '')
  renderMenuOptions()
  renderActiveView()
  if (announce) {
    const roleLabel = state.role === 'all' ? '全部访问端' : roles[state.role].label
    const scope = state.menu ? current.pages[0].path : state.group ? roleLabel + ' / ' + menuNames[state.group] : roleLabel
    $('#filter-announcement').textContent = `${scope}，${state.start} 至 ${state.end}，共 ${format(current.totals.pv)} 次页面访问`
  }
}

function showView(focus) {
  const hash = location.hash.slice(1)
  if (hash === 'main-content') return
  const view = hash === 'content' ? 'pages' : hash
  state.view = Object.hasOwn(viewNames, view) ? view : 'overview'
  for (const link of $$('[data-view]')) {
    if (link.dataset.view === state.view) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
    link.querySelector('[data-icon]').replaceChildren()
    drawIcons(link)
  }
  const { label, title = label, description } = viewNames[state.view]
  $('#breadcrumb-view').textContent = label
  $('#page-title').textContent = title
  $('#page-description').textContent = description
  visitedViews.add(state.view)
  const tabs = $('#workspace-tabs')
  tabs.innerHTML = [...visitedViews].map(view => {
    const tab = viewNames[view]
    const selected = view === state.view ? ' aria-current="page"' : ''
    return `<a class="workspace-tab" href="#${view}"${selected}><span data-icon="${tab.icon}"></span>${tab.label}</a>`
  }).join('')
  drawIcons(tabs)
  renderActiveView()
  if (focus) {
    window.scrollTo(0, 0)
    $('#page-title').focus({ preventScroll: true })
  }
}

const dialog = $('#detail-dialog')
const featureHelp = $('#feature-help')
let helpTrigger = null
let helpCloseTimer

function closeFeatureHelp() {
  clearTimeout(helpCloseTimer)
  if (!helpTrigger) return
  featureHelp.hidePopover()
  helpTrigger = null
}

function showFeatureHelp(trigger) {
  clearTimeout(helpCloseTimer)
  if (trigger === helpTrigger) return
  closeFeatureHelp()
  helpTrigger = trigger
  featureHelp.textContent = trigger.nextElementSibling.textContent
  featureHelp.showPopover()

  const anchor = trigger.getBoundingClientRect()
  const { width, height } = featureHelp.getBoundingClientRect()
  const center = anchor.left + anchor.width / 2
  const left = Math.max(8, Math.min(center - width / 2, innerWidth - width - 8))
  const above = anchor.top >= height + 16
  const top = above ? anchor.top - height - 8 : Math.min(anchor.bottom + 8, innerHeight - height - 8)
  featureHelp.style.left = left + 'px'
  featureHelp.style.top = Math.max(8, top) + 'px'
  featureHelp.style.setProperty('--help-anchor', center - left + 'px')
  featureHelp.classList.toggle('feature-help-above', above)
}

function deferFeatureHelpClose() {
  clearTimeout(helpCloseTimer)
  if (helpTrigger && !helpTrigger.matches(':focus-visible')) {
    helpCloseTimer = setTimeout(closeFeatureHelp, 160)
  }
}

function detailStats(stats) {
  return `<dl class="dialog-stats">${stats.map(([label, value]) =>
    `<div><dt>${label}</dt><dd>${value}</dd></div>`
  ).join('')}</dl>`
}

function showPageDetail(id) {
  const page = current.pages.find(row => row.id === id)
  if (!page) return
  $('#detail-title').textContent = page.name
  $('#detail-context').innerHTML = `${roles[page.role].label} / ${page.path}　<span>${state.start} 至 ${state.end}</span>`
  const action = page.features.length
    ? `<br><a class="text-link" href="#features" data-filter-page="${page.id}">查看此页面的功能使用</a>` : ''
  $('#detail-body').innerHTML = detailStats([['访问量（PV）', format(page.count)], ['访客数（UV）', format(page.actors.size)]]) +
    `<p class="dialog-note">进入、刷新或返回该菜单页面各计 1 次。搜索、筛选、翻页不增加访问量。统计期内同一账号只计 1 人。</p>
    <p class="dialog-note dialog-context">菜单标识 <code>${page.id}</code>${action}</p>`
  dialog.showModal()
}

function showFeatureDetail(uid) {
  const row = visibleFeatures.find(feature => feature.uid === uid)
  if (!row) return
  $('#detail-title').textContent = row.label
  $('#detail-context').innerHTML = `${roles[row.role].label} / ${row.page.path}　<span>${state.start} 至 ${state.end}</span>`
  const paths = row.items || [row]
  const details = paths.flatMap(item => {
    const context = item.id.endsWith('_switch')
      ? [item.dimensions.subject, item.label].filter(Boolean).join(' / ') : item.position
    if (!item.breakdown.size) return [{ ...item, label: context }]
    return [...item.breakdown].map(([entry, stats]) => ({
      label: paths.length === 1 ? entry : context + ' / ' + entry, ...stats
    }))
  })
  const showTable = details.length > 1
  $('#detail-body').innerHTML = `<div class="dialog-feature-note"><b>${positionText(row)}</b><p>${row.note}</p></div>` +
    detailStats([['点击次数', format(row.count)], ['点击人数', format(row.actors.size)]]) +
    (showTable ? '<div id="preview-breakdown" class="table-scroll"></div>' : '') +
    `<p class="dialog-note dialog-context">同一账号多次操作，点击次数累加，点击人数只计 1 人。<br>
      菜单标识 <code>${row.page.id}</code>　功能标识 <code>${row.id}</code></p>`
  if (showTable) {
    renderTable($('#preview-breakdown'), details, [['label', paths.length === 1 ? '入口位置' : '业务场景'], ...clickColumns],
      (item, key) => key === 'label' ? item.label : format(metricValue(item, key)), { caption: '各场景与入口的点击明细' })
  }
  dialog.showModal()
}

function clearFeatures() {
  state.featureQuery = $('#feature-search').value = ''
  state.dimensions = {}
}

function changeScope() {
  state.pageQuery = $('#page-search').value = ''
  clearFeatures()
  updateData()
}

$('#page-search').addEventListener('input', event => {
  state.pageQuery = event.target.value
  renderPages()
})
$('#menu-filter').addEventListener('change', event => {
  state.group = event.target.value
  state.menu = ''
  changeScope()
})
$('#menu-page').addEventListener('change', event => {
  state.menu = event.target.value
  changeScope()
})
$('#feature-search').addEventListener('input', event => {
  state.featureQuery = event.target.value
  renderFeatures()
})
$('#feature-filters').addEventListener('change', event => {
  const key = event.target.dataset.dim
  if (!key) return
  const value = event.target.value
  const dims = state.dimensions
  if (!value) delete dims[key]
  else if (key === 'subject' || key === 'homework_type') {
    delete dims.bank_scope
    delete dims.vocabulary_scope
    dims[key] = value
    if (!typesFor(dims.subject).includes(dims.homework_type)) delete dims.homework_type
  } else state.dimensions = { [key]: value }
  renderFeatures()
})
$('#clear-feature').addEventListener('click', () => {
  clearFeatures()
  renderFeatures()
})
$('#reset-all').addEventListener('click', () => {
  Object.assign(state, { role: 'all', menu: '', group: '', start: dateAt(end, -6), end, metric: 'pv', mode: 'detail' })
  state.pageSort.key = state.featureSort.key = null
  changeScope()
})

const datePanel = $('#date-panel')
const dateStart = $('#date-start')
const dateEnd = $('#date-end')
$('.date-note').textContent = '可选范围为 ' + min + ' 至 ' + end + '，含起止日期。'
for (const input of [dateStart, dateEnd]) {
  input.min = min
  input.max = end
  input.addEventListener('input', () => dateEnd.setCustomValidity(''))
}

datePanel.addEventListener('beforetoggle', event => {
  if (event.newState !== 'open') return
  dateStart.value = state.start
  dateEnd.value = state.end
  dateEnd.setCustomValidity('')
  const box = $('#date-trigger').getBoundingClientRect()
  const panelTop = box.bottom + 268 < innerHeight ? box.bottom + 8 : Math.max(12, box.top - 268)
  datePanel.style.setProperty('--popover-top', panelTop + 'px')
  datePanel.style.setProperty('--popover-right', Math.max(12, innerWidth - box.right) + 'px')
})

$('#date-form').addEventListener('submit', event => {
  event.preventDefault()
  if (dateEnd.value < dateStart.value) {
    dateEnd.setCustomValidity('结束日期需要晚于或等于开始日期')
    dateEnd.reportValidity()
    return
  }
  state.start = dateStart.value
  state.end = dateEnd.value
  datePanel.hidePopover()
  $('#date-trigger').focus()
  updateData()
})

document.addEventListener('pointerover', event => {
  const trigger = event.target.closest('[data-feature-detail]')
  if (event.pointerType === 'mouse' && trigger) showFeatureHelp(trigger)
})

document.addEventListener('pointerout', event => {
  if (event.target === helpTrigger && event.pointerType === 'mouse') deferFeatureHelpClose()
})

featureHelp.addEventListener('pointerenter', () => clearTimeout(helpCloseTimer))
featureHelp.addEventListener('pointerleave', deferFeatureHelpClose)

document.addEventListener('focusin', event => {
  if (event.target.matches('[data-feature-detail]:focus-visible')) showFeatureHelp(event.target)
})

document.addEventListener('focusout', event => {
  if (event.target === helpTrigger) closeFeatureHelp()
})

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !helpTrigger) return
  event.preventDefault()
  closeFeatureHelp()
})

document.addEventListener('scroll', closeFeatureHelp, true)
window.addEventListener('resize', closeFeatureHelp)

document.addEventListener('click', event => {
  if (!featureHelp.contains(event.target)) closeFeatureHelp()

  const button = event.target.closest('button, a')
  if (!button) return
  const { role, days, metric, mode, sort, sortKey, pageDetail, featureDetail, filterPage } = button.dataset
  if (role && state.role !== role) {
    state.role = role
    if (role !== 'all') {
      if (!menus[role].some(([id]) => id === state.group)) state.group = ''
      if (!pages[role].some(page => page.id === state.menu)) state.menu = ''
    }
    changeScope()
  }
  if (mode) {
    state.mode = mode
    renderFeatures()
  }
  if (days) {
    state.start = dateAt(end, 1 - Number(days))
    state.end = end
    datePanel.hidePopover()
    $('#date-trigger').focus()
    updateData()
  }
  if (metric) {
    state.metric = metric
    state.selectedDay = null
    renderChartKey()
    renderChart()
  }
  if (sort) {
    const choice = state[sort + 'Sort']
    choice.direction = choice.key === sortKey ? -choice.direction : -1
    choice.key = sortKey
    renderActiveView()
    $(`[data-sort="${sort}"][data-sort-key="${sortKey}"]`)?.focus()
  }
  if (pageDetail) showPageDetail(pageDetail)
  if (featureDetail) showFeatureDetail(featureDetail)
  if (filterPage) {
    dialog.close()
    state.menu = filterPage
    state.mode = 'detail'
    changeScope()
  }
  if (button.matches('#view-features')) {
    clearFeatures()
    state.mode = 'summary'
  }
  if (button.matches('#overview-view a[href="#pages"]')) state.pageQuery = $('#page-search').value = ''
})

chart.addEventListener('pointermove', event => {
  if (!chartFrame) return
  const { xStart, xEnd, dayCount } = chartFrame
  const x = event.clientX - chart.getBoundingClientRect().left
  const index = Math.round((x - xStart) / (xEnd - xStart) * (dayCount - 1))
  inspectDay(Math.max(0, Math.min(dayCount - 1, index)))
})
chart.addEventListener('pointerleave', () => inspectDay(null))
chart.addEventListener('focus', () => inspectDay(state.selectedDay ?? 0, true))
chart.addEventListener('blur', () => inspectDay(null))
chart.addEventListener('keydown', event => {
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
  if (!direction) return
  event.preventDefault()
  const index = (state.selectedDay ?? 0) + direction
  inspectDay(Math.max(0, Math.min(current.trend.length - 1, index)), true)
})

window.addEventListener('hashchange', () => showView(true))
new ResizeObserver(renderChart).observe($('#trend-plot'))

drawIcons()
updateData(false)
showView(false)
