// 菜单仅列出 P0 树的末级页面。同一按钮的多个入口属于同一条统计路径。
const OPS_CATALOG = (() => {
  const menus = {
    teacher: [
      ['teacher_home', '首页'], ['teacher_dashboard', '数据看板'], ['teacher_bank', '题库管理'],
      ['teacher_homework', '作业管理'], ['teacher_entrance', '入学测试'],
      ['teacher_students', '学员管理'], ['teacher_resources', '教学资料']
    ],
    student: [
      ['student_home', '首页'], ['student_homework', '作业'], ['student_bank', '题库'], ['student_wrong', '错题']
    ]
  }
  const menuNames = Object.fromEntries(Object.values(menus).flat())
  const bankScopes = ['系统题库', '分校题库']
  const subjects = ['雅思', '托福', 'SAT', '留预', 'GRE']
  const assignmentTypes = ['题型训练', '题库作业', '整套模考', '自定义作业', '单词作业']
  const typesFor = subject => assignmentTypes.filter(type => subject !== '留预' || type !== '整套模考')
  const vocabularyScopes = ['系统词库', '自定义词库']

  function button(id, label, position, note, dimensions = {}, entries = [], summaryLabel = label) {
    return { id, label, position, note, dimensions, entries, summaryLabel }
  }

  function bankFeatures(workbench) {
    return bankScopes.flatMap(bank_scope => {
      const scope = { bank_scope }
      const preview = workbench ? '机考预览 / 预览' : '预览'
      const buttons = [
        button('bank_scope_switch', '切换至' + bank_scope, '题库切换栏',
          '主动切换到「' + bank_scope + '」时记录。默认选中和重复选择不计。', scope, [], '切换题库范围'),
        button('bank_exam_preview', preview, bank_scope,
          '在' + bank_scope + '点击工具栏的「' + (workbench ? '机考预览' : '预览') + '」或行内「预览」，查看答题界面。两个入口合并统计，可查看各自明细。',
          scope, ['工具栏', '行内']),
        button('bank_result_preview', '结果页预览', bank_scope,
          '在' + bank_scope + '点击「结果页预览」，查看答题结束后的结果界面。与普通预览分开计数。', scope),
        button('bank_question_manage', '题目管理', bank_scope,
          '点击' + bank_scope + '中对应题库的「题目管理」，进入题目列表。', scope)
      ]
      if (workbench) buttons.push(button('bank_recording_edit', '修改录题', bank_scope,
        '在' + bank_scope + '从题库列表或题目管理点击「修改录题」，编辑已有题库。按入口分别记录。', scope, ['题库列表', '题目管理']))
      return buttons
    })
  }

  const assignmentButtons = [
    ['homework_publish', '发布', '提交当前作业。发布失败仍保留这次点击。'],
    ['homework_answer_preview', '预览', '查看学生的作答界面。'],
    ['homework_result_preview', '结果页预览', '查看学生提交后的结果或报告界面。'],
    ['homework_draft_save', '保存草稿', '将当前布置内容保存为草稿。']
  ]
  const homework = [
    button('homework_detail_open', '详情', '作业列表 · 行内', '点击作业行末的「详情」，查看这份作业。'),
    button('homework_grade_open', '查看作业详情报告', '详情 / 参与学生', '点击「参与学生」列表中某位学生的「查看作业详情报告」。'),
    button('homework_reassign_open', '再次布置', '详情 / 页首', '点击作业详情顶部的「再次布置」，复用这份作业。'),
    button('homework_reassign_submit', '确定', '详情 / 再次布置', '在「再次布置」流程中点击底部的「确定」。'),
    button('homework_assign_open', '布置作业', '作业列表 · 工具栏', '点击「全部作业」上方的「布置作业」。默认选中的作业类型不计切换。'),
    ...subjects.flatMap(subject => typesFor(subject).flatMap(homework_type => {
      const dimensions = { subject, homework_type }
      const context = '布置作业 / ' + subject
      return [
        button('homework_type_switch', '切换至' + homework_type, context + ' / 类型栏',
          '在' + subject + '下主动切换到「' + homework_type + '」时记录。默认选中和重复选择不计。',
          dimensions, [], '切换作业类型'),
        ...assignmentButtons.map(([id, label, explanation]) =>
          button(id, label, context + ' / ' + homework_type,
            '在' + subject + '「' + homework_type + '」中点击「' + label + '」，' + explanation, dimensions))
      ]
    }))
  ]

  const system = { vocabulary_scope: vocabularyScopes[0] }
  const custom = { vocabulary_scope: vocabularyScopes[1] }
  const uploadEntries = ['行内', '页面内']
  const vocabulary = [
    button('vocabulary_scope_switch', '切换至系统词库', '词库切换栏', '主动切换至「系统词库」时记录，首次默认打开不计。', system, [], '切换词库类型'),
    button('vocabulary_library_confirm', '新建词库确认', '系统词库 / 新建词库', '在系统词库新建词库时点击「确认」。仅打开表单不计。', system),
    button('vocabulary_scope_switch', '切换至自定义词库', '词库切换栏', '主动切换至「自定义词库」时记录，重复点击当前类型不计。', custom, [], '切换词库类型'),
    button('vocabulary_list_confirm', '新建单词表确认', '自定义词库 / 新建单词表', '在自定义词库新建单词表时点击「确认」。', custom),
    button('vocabulary_upload_open', '批量上传', '自定义词库', '点击「批量上传」，区分列表行内与单词表页面内两个入口。', custom, uploadEntries),
    button('vocabulary_upload_confirm', '上传确认', '自定义词库 / 批量上传', '在批量上传时点击「确认」，沿用发起上传的入口，取消不计。', custom, uploadEntries),
    button('vocabulary_word_create', '新建单词', '自定义词库 / 页面内', '在单词表页面内点击「新建单词」，打开新建表单。', custom),
    button('vocabulary_word_confirm', '新建单词确认', '自定义词库 / 新建单词', '在新建单词表单中点击「确认」。与打开表单分开记录。', custom)
  ]

  function pathKey(menu, feature, dims) {
    return [menu, feature, dims.bank_scope, dims.subject, dims.homework_type, dims.vocabulary_scope].join(':')
  }

  function menu(id, name, group, reach, features = []) {
    const path = menuNames[group] === name ? name : menuNames[group] + ' / ' + name
    const role = group.split('_')[0]
    return { id, name, path, group, role, reach, features: features.map(feature => ({
      ...feature, uid: pathKey(id, feature.id, feature.dimensions)
    })) }
  }

  const pages = {
    teacher: [
      menu('t_home', '首页', 'teacher_home', 125),
      menu('t_dashboard', '数据看板', 'teacher_dashboard', 57),
      menu('t_bank_ielts', '雅思题库', 'teacher_bank', 79, bankFeatures(true)),
      menu('t_bank_toefl', '托福题库', 'teacher_bank', 63, bankFeatures(true)),
      menu('t_bank_lxyb', '留学预备题库', 'teacher_bank', 34, bankFeatures(false)),
      menu('t_bank_sat', 'SAT题库', 'teacher_bank', 29, bankFeatures(false)),
      menu('t_bank_category', '分类管理', 'teacher_bank', 11),
      menu('t_homework_all', '全部作业', 'teacher_homework', 144, homework),
      menu('t_homework_grading', '我的批改', 'teacher_homework', 89),
      menu('t_homework_assigned', '我布置的', 'teacher_homework', 68),
      menu('t_homework_collected', '我的收藏', 'teacher_homework', 26),
      menu('t_homework_drafts', '我的草稿', 'teacher_homework', 33),
      menu('t_classroom_push', '课中推题', 'teacher_homework', 28),
      menu('t_class_learning', '学情数据', 'teacher_homework', 33),
      menu('t_entrance_paper', '试卷管理', 'teacher_entrance', 28, [
        button('entrance_paper_open', '组卷', '试卷列表 · 工具栏', '点击试卷管理列表上方的「组卷」，打开组卷表单。'),
        button('entrance_invite', '发起测试', '试卷列表 · 行内', '在已启用的试卷行末点击「发起测试」，打开邀请窗口。'),
        button('entrance_preview', '预览', '试卷列表 · 行内', '点击试卷行末的「预览」，查看试卷。')
      ]),
      menu('t_entrance_attempt', '考试记录', 'teacher_entrance', 24, [
        button('entrance_report_open', '查看报告', '考试记录 · 行内', '点击考试记录行末的「查看报告」，查看该学员的测试报告。')
      ]),
      menu('t_student_list', '学员列表', 'teacher_students', 47, [
        button('student_learning_open', '学情', '学员列表 · 行内', '点击学员行末的「学情」，查看学员的学习情况。'),
        button('student_score_open', '学员成绩', '学员列表 · 行内', '点击学员行末的「学员成绩」，查看成绩。')
      ]),
      menu('t_student_scores', '成绩管理', 'teacher_students', 27, [
        button('score_create_open', '新增成绩', '成绩列表 · 工具栏', '点击成绩管理上方的「新增成绩」，打开成绩录入表单。')
      ]),
      menu('t_resource_shared', '共享资料', 'teacher_resources', 35),
      menu('t_resource_personal', '个人资料', 'teacher_resources', 23),
      menu('t_vocabulary', '单词库', 'teacher_resources', 43, vocabulary)
    ],
    student: [
      menu('s_home', '首页', 'student_home', 408),
      menu('s_homework', '作业', 'student_homework', 531),
      menu('s_bank', '题库', 'student_bank', 325),
      menu('s_wrong', '错题', 'student_wrong', 137)
    ]
  }
  return { menus, menuNames, pages, bankScopes, subjects, assignmentTypes, typesFor, vocabularyScopes, pathKey }
})()
