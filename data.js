// 离线演示。按北京时间生成模拟事件，先去除重传，再按所选范围合并账号集合。
const OPS_DATA = (() => {
  const roles = {
    teacher: { label: '教师端', color: '#409eff', pool: 390, daily: 160, week: [1.02, 1.04, .92, .56, .48, 1.12, 1.16] },
    student: { label: '学生端', color: '#67c23a', pool: 1480, daily: 670, week: [1, 1.08, .88, .69, .83, 1.14, 1.24] }
  }
  const { pages, bankScopes, subjects, typesFor, vocabularyScopes, pathKey } = OPS_CATALOG
  const catalog = Object.values(pages).flat()
  const dateAt = (day, offset) => new Date(Date.parse(day + 'T00:00:00Z') + offset * 86400000).toISOString().slice(0, 10)
  const end = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  const min = dateAt(end, -29)
  const history = new Map()

  function mockEvents(date) {
    // 日期作为种子，改变筛选条件不会重新抽取同一天的样本。
    let seed = Number(date.replaceAll('-', ''))
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    const pick = list => list[Math.floor(random() * list.length)]
    const events = []
    const weekday = (new Date(date).getUTCDay() + 6) % 7

    function visit(page, actor_id) {
      const base = { client: page.role, actor_id, menu_key: page.id }
      const emit = fields => {
        const offset = events.length
        events.push({ ...base, event_id: date + '-' + offset,
          occurred_at: Date.parse(date + 'T08:00:00+08:00') + offset * 1000, ...fields })
      }
      const click = (feature_key, dims = {}, entry_position) =>
        emit({ event_name: 'feature_click', feature_key, ...dims, entry_position })

      emit({ event_name: 'page_view' })
      if (!page.features.length) return

      if (page.group === 'teacher_bank') {
        const scope = { bank_scope: random() < .62 ? bankScopes[0] : bankScopes[1] }
        if (random() < .30) click('bank_scope_switch', scope)
        if (random() < .38) {
          const start = random() < .4 ? '工具栏' : '行内'
          click('bank_exam_preview', scope, start)
          if (random() < .16) click('bank_exam_preview', scope, start === '工具栏' ? '行内' : '工具栏')
        }
        if (random() < .25) click('bank_result_preview', scope)
        const managed = random() < .38
        if (managed) click('bank_question_manage', scope)
        if (page.features.some(f => f.id === 'bank_recording_edit') && random() < .26)
          click('bank_recording_edit', scope, managed ? '题目管理' : '题库列表')
      } else if (page.id === 't_homework_all') {
        if (random() < .46) {
          click('homework_detail_open')
          if (random() < .53) click('homework_grade_open')
          if (random() < .22) {
            click('homework_reassign_open')
            if (random() < .72) click('homework_reassign_submit')
          }
        }
        if (random() >= .55) return
        click('homework_assign_open')
        const subject = pick([...subjects, '雅思', '托福'])
        const types = typesFor(subject)
        const homework_type = random() < .19 ? types[0] : pick(types)
        const dims = { subject, homework_type }
        // 默认打开不产生类型切换。切回第一项前，用户先切到其他项。
        if (homework_type !== types[0]) click('homework_type_switch', dims)
        else if (random() < .26) {
          click('homework_type_switch', { subject, homework_type: pick(types.slice(1)) })
          click('homework_type_switch', dims)
        }
        if (random() < .57) click('homework_answer_preview', dims)
        if (random() < .34) click('homework_result_preview', dims)
        if (random() < .26) click('homework_draft_save', dims)
        else if (random() < .86) click('homework_publish', dims)
      } else if (page.id === 't_vocabulary') {
        const scope = { vocabulary_scope: vocabularyScopes[0] }
        const custom = { vocabulary_scope: vocabularyScopes[1] }
        if (random() < .67) {
          click('vocabulary_scope_switch', custom)
          if (random() < .28) click('vocabulary_list_confirm', custom)
          if (random() < .52) {
            const source = pick(['行内', '页面内'])
            click('vocabulary_upload_open', custom, source)
            if (random() < .75) click('vocabulary_upload_confirm', custom, source)
          }
          if (random() < .40) {
            click('vocabulary_word_create', custom)
            if (random() < .84) click('vocabulary_word_confirm', custom)
          }
          if (random() >= .33) return
          click('vocabulary_scope_switch', scope)
        }
        if (random() < .34) click('vocabulary_library_confirm', scope)
      } else {
        for (const feature of page.features) if (random() < .29) click(feature.id)
      }
    }

    for (const [client, role] of Object.entries(roles)) {
      const scale = role.week[weekday] * (.87 + random() * .25)
      const pool = Array.from({ length: role.pool }, (_, i) => i)
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[pool[j], pool[i]] = [pool[i], pool[j]]
      }
      const active = pool.slice(0, Math.round(role.daily * scale))
      for (const page of pages[client]) {
        const reach = Math.min(active.length, Math.round(page.reach * scale * (.91 + random() * .18)))
        const start = Math.floor(random() * active.length)
        for (let i = 0; i < reach; i++) {
          const actor = active[(start + i) % active.length]
          const repeats = 1 + (random() < .47) + (random() < .14)
          for (let n = 0; n < repeats; n++) visit(page, actor)
        }
      }
    }
    return events
  }

  const blank = () => ({ count: 0, actors: new Set() })
  function merge(target, sample) {
    target.count += sample.count
    for (const actor of sample.actors) target.actors.add(actor)
    return target
  }
  function combine(rows) {
    return rows.reduce(merge, blank())
  }

  function aggregateDay(events) {
    const seen = new Set()
    const byMenu = new Map()
    for (const event of events) {
      if (seen.has(event.event_id)) continue
      seen.add(event.event_id)
      const { client, actor_id, event_name, menu_key, feature_key, entry_position } = event
      if (!byMenu.has(menu_key)) byMenu.set(menu_key, { views: blank(), clicks: new Map() })
      const menu = byMenu.get(menu_key)
      let stats
      if (event_name === 'page_view') stats = menu.views
      else if (event_name === 'feature_click') {
        const key = pathKey(menu_key, feature_key, event)
        if (!menu.clicks.has(key)) menu.clicks.set(key, new Map())
        const entries = menu.clicks.get(key)
        if (!entries.has(entry_position)) entries.set(entry_position, blank())
        stats = entries.get(entry_position)
      } else continue
      stats.count++
      stats.actors.add(client + ':' + actor_id)
    }
    return byMenu
  }

  function dayData(date) {
    if (!history.has(date)) history.set(date, aggregateDay(mockEvents(date)))
    return history.get(date)
  }

  function summarize(start, finish, selectedRole, group = '', menu = '') {
    const matched = catalog.filter(page => (selectedRole === 'all' || page.role === selectedRole)
      && (!group || page.group === group) && (!menu || page.id === menu))
    const activeRoles = [...new Set(matched.map(page => page.role))]
    const totalsByRole = Object.fromEntries(activeRoles.map(role => [role, 0]))
    const contexts = matched.map(page => ({ ...page, ...blank() }))
    const features = contexts.flatMap(page => page.features.map(feature => ({
      ...feature, page, role: page.role, ...blank(),
      breakdown: new Map(feature.entries.map(position => [position, blank()]))
    })))
    const byKey = new Map(features.map(row => [row.uid, row]))
    const trend = []
    for (let date = start; date <= finish; date = dateAt(date, 1)) {
      const samples = dayData(date)
      const daily = Object.fromEntries(activeRoles.map(role => [role, { views: blank(), clicks: blank() }]))
      for (const page of contexts) {
        const day = samples.get(page.id)
        if (!day) continue
        const metrics = daily[page.role]
        merge(page, day.views)
        merge(metrics.views, day.views)
        for (const [key, entries] of day.clicks) {
          const feature = byKey.get(key)
          for (const [position, sample] of entries) {
            merge(feature, sample)
            merge(metrics.clicks, sample)
            if (position) merge(feature.breakdown.get(position), sample)
          }
        }
      }
      for (const role of activeRoles) {
        const { views, clicks } = daily[role]
        totalsByRole[role] += views.count
        daily[role] = { pv: views.count, uv: views.actors.size, click: clicks.count, clickers: clicks.actors.size }
      }
      trend.push({ date, daily })
    }
    const views = combine(contexts)
    const clicks = combine(features)
    const totals = { pv: views.count, uv: views.actors.size, click: clicks.count, clickers: clicks.actors.size }
    return { totals, totalsByRole, trend, pages: contexts, features }
  }

  return { roles, dateAt, min, end, summarize, combine, aggregateDay }
})()
