// P0 rows from the priority confirmation table and its explicit additions.
const OPS_CATALOG = (() => {
  const menus = {
    teacher: [
      ['teacher_home', '首页'],
      ['teacher_dashboard', '数据看板'],
      ['teacher_bank', '题库管理'],
      ['teacher_homework', '作业管理'],
      ['teacher_entrance', '入学测试'],
      ['teacher_students', '学员管理'],
      ['teacher_resources', '教学资料']
    ],
    student: [
      ['student_home', '首页'],
      ['student_homework', '作业'],
      ['student_bank', '题库'],
      ['student_wrong', '错题']
    ]
  }

  const menuNames = Object.fromEntries(Object.values(menus).flat())
  const menu = (id, name, group, source, reach, features, path = '') => ({
    id, name, groups: [group], kind: 'menu', source, reach, features, path, parent: ''
  })
  const route = (id, name, group, parent, path, source, reach, features) => ({
    id, name, groups: [group], parent, kind: 'route', path, source, reach, features
  })
  const recordingPage = (id, name, parent, path, reach) => ({
    ...route(id, name, 'teacher_bank', parent, path, 'config/recordingWorkbench.ts', reach, []),
    recordingWorkbench: true
  })

  const bankFeatures = label => [
    ['bank_scope_switch', '切换系统题库 / 分校题库', .94, .29],
    ['bank_exam_preview', label, .61, .19, undefined, 'toolbar'],
    ['bank_exam_preview', label, .81, .24, undefined, 'row']
  ]

  const teacher = [
    menu('t_home', '首页', 'teacher_home', 'Home/Index.vue', 125, [], '/index'),
    menu('t_dashboard', '数据看板', 'teacher_dashboard', 'dashboard/index.vue', 57, [], '/dashboard'),
    menu('t_bank_ielts', '雅思题库', 'teacher_bank', 'questionBank/ielts/index.vue', 47, bankFeatures('机考预览'), '/question-bank/ielts'),
    menu('t_bank_toefl', '托福题库', 'teacher_bank', 'questionBank/toefl/index.vue', 41, bankFeatures('机考预览')),
    menu('t_bank_lxyb', '留学预备题库', 'teacher_bank', 'questionBank/lxyb/index.vue', 24, bankFeatures('预览')),
    menu('t_bank_sat', 'SAT题库', 'teacher_bank', 'questionBank/sat/index.vue', 21, bankFeatures('预览')),
    menu('t_bank_category', '分类管理', 'teacher_bank', 'questionBank/ielts/operationCategory/index.vue', 11, []),
    route('t_question_ielts', '题目管理', 'teacher_bank', '雅思题库', '/question-bank/question-management/:id',
      'questionBank/ielts/questionManagement/index.vue', 16, []),
    route('t_question_toefl', '新托福题目管理', 'teacher_bank', '托福题库', '/question-bank/toefl-question-management/:id',
      'questionBank/toefl/questionManagement/index.vue', 14, []),
    route('t_question_lxyb', '留学预备题目管理', 'teacher_bank', '留学预备题库', '/question-bank/lxyb-question-management/:id',
      'questionBank/lxyb/questionManagement/index.vue', 8, []),
    route('t_question_sat', 'SAT题目管理', 'teacher_bank', 'SAT题库', '/question-bank/sat-question-management/:id',
      'questionBank/sat/questionManagement/index.vue', 7, []),
    recordingPage('t_ielts_recording_edit', '雅思修改录题', '雅思题库', '/diy/4r/puck', 8),
    recordingPage('t_toefl_recording_edit', '新托福修改录题', '托福题库', '/diy/4r/toefl/puck', 7),
    route('t_ielts_preview', '雅思机考预览', 'teacher_bank', '雅思题库', '/exam/ielts/preview',
      'exam/ielts/session/[id].vue', 12, []),
    route('t_toefl_preview', '新托福机考预览', 'teacher_bank', '托福题库', '/exam/toefl/preview',
      'exam/toefl/session/ExamToeflSession.vue', 11, []),
    route('t_lxyb_preview', '留学预备题库预览', 'teacher_bank', '留学预备题库', '/exam/lxyb/preview',
      'exam/lxyb/session/LxybPreviewPage.vue', 6, []),
    route('t_sat_preview', 'SAT题库预览', 'teacher_bank', 'SAT题库', '/exam/sat/preview',
      'exam/sat/session/SatPreviewPage.vue', 5, []),
    menu('t_homework_all', '全部作业', 'teacher_homework', 'homework/list.vue', 129, [
      ['homework_detail_open', '详情', .93, .45],
      ['homework_assign_open', '布置作业', .94, .3],
      ['homework_publish', '发布', .36, .55, .94],
      ['homework_draft_save', '保存草稿', .36, .22, .97],
      ['homework_answer_preview', '预览', .91, .43],
      ['homework_result_preview', '结果页预览', .68, .33]
    ]),
    menu('t_homework_grading', '我的批改', 'teacher_homework', 'homework/GradingList.vue', 89, []),
    menu('t_homework_assigned', '我布置的', 'teacher_homework', 'homework/AssignedList.vue', 68, []),
    menu('t_homework_collected', '我的收藏', 'teacher_homework', 'homework/CollectedList.vue', 26, []),
    menu('t_homework_drafts', '我的草稿', 'teacher_homework', 'homework/DraftList.vue', 33, []),
    menu('t_classroom_push', '课中推题', 'teacher_homework', 'classroomPush/index.vue', 28, []),
    menu('t_class_learning', '学情数据', 'teacher_homework', 'homework/semesterData/index.vue', 33, []),
    route('t_homework_detail', '作业详情', 'teacher_homework', '', '/homework/detail/:id',
      'homework/HomeworkDetail.vue', 72, [
      ['homework_grade_open', '查看作业详情报告', .56, .43],
      ['homework_reassign_open', '再次布置', .76, .18],
      ['homework_reassign_submit', '确定（再次布置）', .2, .48, .95]
    ]),
    menu('t_entrance_paper', '试卷管理', 'teacher_entrance', 'entranceTest/paper/index.vue', 28, [
      ['entrance_paper_open', '组卷', .82, .32],
      ['entrance_invite', '发起测试', .77, .37],
      ['entrance_preview', '预览', .79, .29]
    ]),
    menu('t_entrance_attempt', '考试记录', 'teacher_entrance', 'entranceTest/attempt/index.vue', 24, [
      ['entrance_report_open', '查看报告', .72, .38]
    ]),
    route('t_entrance_grading', '入学测试批改', 'teacher_entrance', '考试记录', '/entrance-test/attempt/grading',
      'entranceTest/attempt/EntranceTestAttemptGradingPage.vue', 10, []),
    menu('t_student_list', '学员列表', 'teacher_students', 'student-management/student/index.vue', 47, [
      ['student_learning_open', '学情', .83, .37],
      ['student_score_open', '学员成绩', .81, .31]
    ]),
    menu('t_student_scores', '成绩管理', 'teacher_students', 'student-service/care/fs-exam-score/index.vue', 27, [
      ['score_create_open', '新增成绩', .72, .39]
    ]),
    menu('t_resource_shared', '共享资料', 'teacher_resources', 'teachingResource/shared/index.vue', 35, []),
    menu('t_resource_personal', '个人资料', 'teacher_resources', 'teachingResource/personal/index.vue', 23, [])
  ]
  const student = [
    menu('s_home', '首页', 'student_home', 'student/home/index.vue', 408, [], '/student/home'),
    menu('s_homework', '作业', 'student_homework', 'student/homework/index.vue', 531, [], '/student/homework'),
    menu('s_bank', '题库', 'student_bank', 'student/question-bank/index.vue', 325, [], '/student/question-bank'),
    menu('s_wrong', '错题', 'student_wrong', 'student/wrong-question/index.vue', 137, [], '/student/wrong-questions')
  ]

  const vocabulary = menu('t_vocabulary', '单词库', 'teacher_resources', '', 43, [
    ['vocabulary_library_create', '新建词库', .78, .24],
    ['vocabulary_upload_open', '批量上传', .72, .32],
    ['vocabulary_upload_confirm', '上传确认', .38, .54, .91],
    ['vocabulary_word_create', '新建单词', .81, .35],
    ['vocabulary_word_confirm', '确认', .44, .6, .96]
  ])

  const assignmentTypes = [
    ['group', '题型训练', .76], ['bank', '题库作业', .43],
    ['mock', '整套模考', .25], ['custom', '自定义作业', .30]
  ]
  const assignmentPreviews = ['homework_answer_preview', 'homework_result_preview']
  const bankPreviewEntries = [['toolbar', '工具栏'], ['row', '行内']]
  const supplementalFeatures = new Set([...assignmentPreviews, ...vocabulary.features.map(([id]) => id)])
  const vocabularySections = [
    ['vocabulary_system', '系统词库', .89],
    ['vocabulary_custom', '自定义词库', .60]
  ]

  const featureNotes = {
    bank_scope_switch: '点击题库列表上方的「系统题库」或「分校题库」。',
    homework_detail_open: '点击作业列表行末的「详情」，进入这份作业的详情页。',
    homework_assign_open: '点击作业列表上方的「布置作业」，打开布置作业抽屉。',
    homework_publish: '在布置作业抽屉底部点「发布」。后端确认发布后计成功。',
    homework_draft_save: '在布置作业抽屉底部点「保存草稿」。草稿保存完成后计成功。',
    homework_grade_open: '点击作业详情「参与学生」表格行末的「查看作业详情报告」，进入阅卷。',
    homework_reassign_open: '点击作业详情顶部的「再次布置」，打开复用这份作业的抽屉。',
    homework_reassign_submit: '在「再次布置」打开的抽屉底部点「确定」。布置完成后计成功。',
    entrance_paper_open: '点击试卷管理列表上方的「组卷」，打开入学测试组卷表单。',
    entrance_invite: '点击已启用试卷行末的「发起测试」，打开邀请弹窗。',
    entrance_preview: '点击试卷管理行末的「预览」，打开这份试卷的预览。',
    entrance_report_open: '点击考试记录行末的「查看报告」，打开该学员的入学测试批改页。',
    student_learning_open: '点击学员列表行末的「学情」，打开这位学员的学情抽屉。',
    student_score_open: '点击学员列表行末的「学员成绩」，打开这位学员的成绩弹窗。',
    score_create_open: '点击成绩管理列表上方的「新增成绩」，打开录入表单。',
    bank_exam_preview: '原表按一个预览功能确认。勾选后可点击工具栏的「机考预览」或「预览」，也可点行内「预览」。详情分别展示工具栏和行内数据。',
    homework_answer_preview: '点击布置作业抽屉底部的「预览」，查看学生作答界面。按当前作业类型统计。',
    homework_result_preview: '点击布置作业抽屉底部的「结果页预览」，查看结果或报告界面。按当前作业类型统计。',
    vocabulary_library_create: '点击单词库列表上方的「新建词库」。',
    vocabulary_upload_open: '点击词库列表行末「操作」列中的「批量上传」，进入该词库的上传流程。',
    vocabulary_upload_confirm: '在批量上传流程中确认上传。上传成功以业务响应为准，确认按钮位置待核实。',
    vocabulary_word_create: '在单词列表点击「新建单词」。',
    vocabulary_word_confirm: '在新建单词流程中点击「确认」。创建成功以业务响应为准，确认按钮位置待核实。'
  }

  function describeFeature(featureId) {
    return featureNotes[featureId]
  }

  return {
    menus, menuNames, vocabulary, assignmentTypes, assignmentPreviews, bankPreviewEntries,
    supplementalFeatures, vocabularySections, describeFeature,
    pages: { teacher: [...teacher, vocabulary], student }
  }
})()
