const OPS_DATA = (() => {
  const roles = {
    teacher: { label: '教师端', color: '#409eff', pool: 390, daily: 160, week: [1.02, 1.04, .92, .56, .48, 1.12, 1.16] },
    student: { label: '学生端', color: '#67c23a', pool: 1480, daily: 670, week: [1.00, 1.08, .88, .69, .83, 1.14, 1.24] }
  }

  const { pages: catalog, menuNames, vocabulary, assignmentTypes, assignmentPreviews, vocabularySections } = OPS_CATALOG

  const dateAt = (start, offset) => {
    const date = new Date(start + 'T00:00:00Z')
    return new Date(date.getTime() + offset * 86400000).toISOString().slice(0, 10)
  }
  const end = '2026-11-24'
  const min = dateAt(end, -29)
  const firstDate = dateAt(end, -59)
  const dates = Array.from({ length: 60 }, (_, index) => dateAt(firstDate, index))

  let seed = 167819
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  function shuffle(items) {
    for (let index = items.length - 1; index > 0; index--) {
      const pick = Math.floor(random() * (index + 1))
      ;[items[index], items[pick]] = [items[pick], items[index]]
    }
    return items
  }

  function sampleAudience(reachEstimate, active, scale) {
    const reach = Math.min(active.length, Math.round(reachEstimate * scale * (.90 + random() * .20)))
    const offset = Math.floor(random() * active.length)
    const visitors = Array.from({ length: reach }, (_, index) => active[(offset + index) % active.length])
    return sampleVisits(visitors)
  }

  function sampleVisits(visitors) {
    const exposedVisitors = []
    let pv = 0
    let exposure = 0

    for (const visitor of visitors) {
      const visits = 1 + (random() < .47 ? 1 : 0) + (random() < .14 ? 1 : 0)
      let seen = false
      pv += visits
      for (let index = 0; index < visits; index++) {
        if (random() < .88) {
          exposure++
          seen = true
        }
      }
      if (seen) exposedVisitors.push(visitor)
    }

    return { visitors, pv, exposure, exposedVisitors }
  }

  function sampleFeature([id, label, visibility, probability, successRate], visitors, assignmentType) {
    const exposed = []
    const clicked = []
    let click = 0
    let success = 0

    for (const visitor of visitors) {
      if (random() >= visibility) continue
      exposed.push(visitor)
      if (random() >= probability) continue
      clicked.push(visitor)
      const attempts = random() < .15 ? 2 : 1
      click += attempts
      if (successRate) {
        for (let attempt = 0; attempt < attempts; attempt++) {
          if (random() < successRate) success++
        }
      }
    }

    return { id, label, successRate, exposed, clicked, click, success, assignmentType }
  }

  function sampleSection([id, label, probability], context, visitors) {
    return { id, label, context, ...sampleVisits(visitors.filter(() => random() < probability)) }
  }

  function samplePage(page, active, scale) {
    const { visitors, pv, exposure, exposedVisitors } = sampleAudience(page.reach, active, scale)
    const features = []
    const sections = []
    const assignmentEntry = page.features.find(([id]) => id === 'homework_assign_open')
    if (assignmentEntry) {
      const assign = sampleFeature(assignmentEntry, exposedVisitors)
      features.push(assign)
      for (const type of assignmentTypes) {
        const section = sampleSection(type, '作业管理 / 全部作业 → 布置作业抽屉', assign.clicked)
        sections.push(section)
        for (const feature of page.features.filter(([id]) => assignmentPreviews.includes(id))) {
          features.push(sampleFeature(feature, section.exposedVisitors, section.id))
        }
      }
      for (const feature of page.features) {
        const [id] = feature
        if (id === assign.id || assignmentPreviews.includes(id)) continue
        const audience = id === 'homework_detail_open' ? exposedVisitors : assign.clicked
        features.push(sampleFeature(feature, audience))
      }
    } else {
      features.push(...page.features.map(feature => sampleFeature(feature, exposedVisitors)))
    }
    if (page.id === vocabulary.id) {
      const context = menuNames[page.groups[0]] + ' / ' + page.name
      sections.push(...vocabularySections.map(section => sampleSection(section, context, visitors)))
    }
    return { page, visitors, pv, exposure, features, sections }
  }

  const history = Object.fromEntries(dates.map((date, index) => {
    const weekday = (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7
    const samples = Object.fromEntries(Object.entries(roles).map(([id, role]) => {
      const scale = role.week[weekday] * (.75 + .24 * (index / 59)) * (.92 + random() * .16)
      const audience = shuffle(Array.from({ length: role.pool }, (_, actor) => id + actor))
      const active = audience.slice(0, Math.round(role.daily * scale))
      return [id, catalog[id].map(page => samplePage(page, active, scale))]
    }))
    return [date, samples]
  }))

  function newPageSummary(page, role) {
    return { ...page, role, visitors: new Set(), pv: 0, exposure: 0, featureStats: new Map() }
  }

  function accumulatePageMetrics(target, sample) {
    target.pv += sample.pv
    target.exposure += sample.exposure
    sample.visitors.forEach(visitor => target.visitors.add(visitor))
  }

  function accumulateFeature(target, sample) {
    target.click += sample.click
    if (target.success !== null) target.success += sample.success
    sample.exposed.forEach(visitor => target.exposed.add(visitor))
    sample.clicked.forEach(visitor => target.clicked.add(visitor))
  }

  function newFeatureSummary(sample) {
    return {
      click: 0, success: sample.successRate ? 0 : null,
      exposed: new Set(), clicked: new Set()
    }
  }

  function summarize(start, end, selectedRole, selectedGroup = '') {
    const days = dates.filter(date => date >= start && date <= end)
    const permittedRoles = selectedRole === 'all' ? Object.keys(roles) : [selectedRole]
    const activeRoles = permittedRoles.filter(role => !selectedGroup ||
      OPS_CATALOG.menus[role].some(([id]) => id === selectedGroup)
    )
    const totals = { pv: 0, uv: 0, exposure: 0, click: 0 }
    const totalsByRole = Object.fromEntries(activeRoles.map(role => [role, 0]))
    const uniqueVisitors = new Set()
    const contexts = new Map()
    const sections = new Map()
    const trend = days.map(date => {
      const daily = {}
      for (const role of activeRoles) {
        const dayVisitors = new Set()
        const metrics = { pv: 0, exposure: 0 }
        for (const sample of history[date][role]) {
          const { page } = sample
          if (selectedGroup && !page.groups.includes(selectedGroup)) continue
          if (!contexts.has(page.id)) contexts.set(page.id, newPageSummary(page, role))
          const summary = contexts.get(page.id)
          accumulatePageMetrics(summary, sample)
          metrics.pv += sample.pv
          metrics.exposure += sample.exposure
          for (const visitor of sample.visitors) {
            dayVisitors.add(visitor)
            uniqueVisitors.add(visitor)
          }
          for (const section of sample.sections) {
            if (!sections.has(section.id)) {
              const isTab = page.id === vocabulary.id
              sections.set(section.id, newPageSummary({
                id: section.id, name: section.label, context: section.context, groups: page.groups,
                kind: isTab ? 'menu' : 'route', sectionKind: isTab ? 'tab' : 'drawer',
                parentId: page.id
              }, role))
            }
            accumulatePageMetrics(sections.get(section.id), section)
          }
          for (const feature of sample.features) {
            if (!summary.featureStats.has(feature.id)) {
              summary.featureStats.set(feature.id, {
                id: feature.id, label: feature.label, page, role,
                ...newFeatureSummary(feature), byAssignmentType: new Map()
              })
            }
            const target = summary.featureStats.get(feature.id)
            accumulateFeature(target, feature)
            if (feature.assignmentType) {
              if (!target.byAssignmentType.has(feature.assignmentType)) {
                target.byAssignmentType.set(feature.assignmentType, newFeatureSummary(feature))
              }
              accumulateFeature(target.byAssignmentType.get(feature.assignmentType), feature)
            }
            totals.click += feature.click
          }
        }
        totals.pv += metrics.pv
        totals.exposure += metrics.exposure
        totalsByRole[role] += metrics.pv
        daily[role] = { ...metrics, uv: dayVisitors.size }
      }
      return { date, daily }
    })
    totals.uv = uniqueVisitors.size
    const scopedContexts = [...contexts.values()]
    return {
      totals, totalsByRole, trend,
      pages: scopedContexts,
      sections: [...sections.values()],
      featureContexts: scopedContexts.filter(page => page.featureStats.size),
      features: scopedContexts.flatMap(page => [...page.featureStats.values()])
    }
  }

  return { roles, catalog, dateAt, min, end, summarize }
})()
