export const MAX_IDEA_LENGTH = 400;
const SAMPLE_COUNTS = {
  response: 100, task: 5, notifications: 20, search: 20, reconnect: 20, review: 30, external: 3 * 3,
};
const countUnits = new Set(['次', '条', '个', '笔', '项', '最小货币单位']);
const metric = (name, unit, target, definition, condition = '', signed = false) => ({
  name, unit, target, definition, condition,
  control: { kind: 'number', step: countUnits.has(unit) ? 1 : 'any', min: signed ? null : 0 },
});
const rate = (name, target, definition, numeratorLabel, denominatorLabel, samples = null) => ({
  name, unit: '%', target, definition, condition: '',
  control: { kind: 'ratio', numeratorLabel, denominatorLabel, samples },
});

// Keep the original text summary available to API consumers.
const summarize = (metrics, conditions) => [conditions, ...metrics.map(({ name, target, unit, condition }) =>
  `${name}：${target ?? `待定（${unit}）`}${condition ? `（${condition}）` : ''}`)].filter(Boolean).join('；');

// The generated checklist is a draft for the proposed feature, never a test report.
const point = (priority, title, result, metrics, method, evidence, conditions = '') => ({
  priority, title, result, metrics, method, evidence, conditions,
  standard: summarize(metrics, conditions),
  status: '待确认 · 未测量',
});

const common = [
  point(1, '功能正确性', '用户能完成核心任务。输入无效或操作中断时，不报成功。',
    [rate('核心用例通过率', '100%', '通过用例数 ÷ 约定用例总数', '通过数', '用例总数'),
      metric('静默失败次数', '次', '0 次', '操作失败但没有错误提示的次数'),
      metric('错误结果次数', '次', '0 次', '实际结果与预期不一致的次数')],
    '和需求方选 1 条核心路径、至少 3 个用例（正常、边界、失败）。先写预期，再逐条核对实际结果。',
    '测试报告：输入、预期、实际结果、通过数/总数。'),
  point(2, '响应速度', '用户操作后能及时拿到可用结果。',
    [metric('端到端响应 P95', 'ms', null, '从操作开始到结果可用的耗时，按成功样本取 P95'),
      rate('操作成功率', `≥ 99/${SAMPLE_COUNTS.response}`, '正确返回可用结果的次数 ÷ 发起次数', '成功数', '发起次数', SAMPLE_COUNTS.response)],
    `固定设备、网络、版本、输入大小和负载。发起 ${SAMPLE_COUNTS.response} 次操作，以成功样本数 n 为基数，按耗时升序取第 ⌈0.95 × n⌉ 个值；失败另计，不作耗时样本。`,
    '每次操作的耗时或失败记录，附运行条件、成功样本数和 P95。'),
  point(2, '存储占用', '分开核算安装内容、持久化数据和缓存。',
    [metric('安装占用增量', 'MiB', null, '安装后占用 − 安装前占用', '', true),
      metric('数据和缓存占用增量', 'MiB', null, '载入约定数据量后的占用 − 刚安装时的占用', '', true),
      metric('只读操作新增业务记录', '条', '0 条', '预热后重复读取同一数据 100 次，比较前后记录数', '若支持只读操作')],
    '在干净环境测 3 个时点：安装前、安装后、载入约定数据量后。若有只读路径，预热后每 10 次记录占用和条数，直到第 100 次。网页按源看，应用或服务测实际目录。',
    '三次存储快照、字节差值和数据量；有只读路径时附缓存曲线和记录条数。'),
  point(1, '平台兼容', '只承诺实测通过的平台和版本。',
    [rate('每个平台的核心用例通过率', '100%', '该平台通过的核心用例数 ÷ 约定核心用例数', '通过数', '用例总数'),
      metric('阻断问题数', '个', '0 个', '各目标环境中让核心任务无法完成的缺陷数')],
    '确定交付形态，列出目标设备及系统、浏览器或运行时的最低版本。每个环境跑同一组用例。',
    '含版本、设备及通过数/总数的兼容矩阵。'),
  point(2, '失败与恢复', '中断后，用户知道操作是否生效，还能重试或恢复。',
    [rate('中断用例通过率', '100%', '符合预期的中断用例数 ÷ 约定中断用例数', '通过数', '用例总数'),
      metric('已保存数据丢失数', '条', '0 条', '中断及恢复后缺失的已确认保存记录数', '若有写入'),
      metric('重复结果数', '条', '0 条', '恢复或重试多产生的结果数', '若有写入')],
    '在核心操作前、中、后各中断一次（关闭、刷新或超时）。重开或重试后核对结果。',
    '失败提示、重试记录和前后状态对照。'),
  point(3, '用户任务完成率', '目标用户不用开发者提示就能完成典型任务。',
    [rate('独立任务完成率', `≥ 4/${SAMPLE_COUNTS.task}`, '未获提示且正确完成的人数 ÷ 参与人数', '完成人数', '参与人数', SAMPLE_COUNTS.task)],
    `让 ${SAMPLE_COUNTS.task} 位目标用户各做一次同一任务。读完说明后，独立提交正确结果才算完成。`,
    '匿名试用记录、独立完成人数/总人数、卡点和复现步骤。'),
];

// UI menus and dining menus have different acceptance tests. The bare phrase
// “模拟菜单” uses the UI interpretation provisionally.
const interfaceMenu = [
  point(1, '菜单交互正确性', '菜单能打开、选择、关闭和返回，键盘焦点能恢复。有子菜单时能进入和返回。',
    [rate('核心交互用例通过率', '100%', '符合预期的交互用例数 ÷ 约定交互用例数', '通过数', '用例总数'),
      metric('错误选项触发次数', '次', '0 次', '测试过程中执行非预期选项的次数'),
      metric('焦点丢失次数', '次', '0 次', '关闭菜单后，焦点未回到约定控件的次数', '若支持键盘')],
    '用固定数据测打开、选中、关闭、返回、禁用项和连续点击。有子菜单时加一级进退，逐条记录预期状态。',
    '交互用例通过数/总数、状态断言与失败录屏。'),
  point(1, '菜单响应速度', '点击或按键后，菜单展开、收起和焦点变化及时可见。',
    [metric('展开耗时 P95', 'ms', '≤ 100 ms', '从点击或按键到菜单展开画面可见'),
      metric('收起耗时 P95', 'ms', '≤ 100 ms', '从点击或按键到菜单收起画面可见'),
      metric('未响应操作次数', '次', '0 次', '在约定超时窗口内未见对应画面更新的次数')],
    '在最低配置目标设备上固定版本，加载完 100 项菜单后各测 50 次打开和关闭。全部响应时，每组按耗时升序取第 48 个值；出现未响应，该组不通过。',
    '性能追踪、两组原始耗时和 P95，附版本和设备配置。'),
  point(2, '菜单存储占用', '下载体积、持久化数据和缓存分开算。',
    [metric('新增资源 gzip 体积', 'KiB', '≤ 500 KiB', '新增脚本、样式和图标的 gzip 字节数之和 ÷ 1024', '仅 Web'),
      metric('配置持久化占用', 'MiB/用户', '≤ 1 MiB/用户', '单用户保存 1000 项与 0 项的持久化占用差，缓存另计', '若保存菜单配置'),
      metric('新增持久化条目数', '个', '0 个', '操作菜单前后新增的持久化条目数', '若不保存菜单配置')],
    '统计同一生产构建的压缩体积。在干净环境对比 0 项和 1000 项的持久化条目与占用；若不保存，检查没有新增条目。磁盘占用只能估算时，注明估算范围和口径。',
    '构建清单、压缩字节数、存储快照和字节差值。缓存另列。'),
  point(1, '菜单平台覆盖', '每个承诺支持的平台都能打开、选择和关闭菜单。',
    [rate('每个平台的核心用例通过率', '100%', '该平台通过的核心用例数 ÷ 该平台约定的核心用例数', '通过数', '用例总数'),
      metric('阻断问题数', '个', '0 个', '各目标环境中阻碍打开、选择或关闭菜单的缺陷数')],
    '逐个确认的浏览器和系统版本测核心操作，用适用的触摸、鼠标或键盘。原生应用按系统版本和真机测。',
    '设备、系统/浏览器版本、输入方式及每格用例结果。',
    '若做 Web，可先选桌面 Chrome、Android Chrome、iOS Safari；最低版本和设备待定。'),
  point(2, '菜单布局与无障碍', '窄屏、长标题和多菜单项下仍能选中目标；支持键盘时焦点可见。',
    [rate('各宽度核心操作通过率', '100%', '每个视口通过的核心用例数 ÷ 该视口所测核心用例数', '通过数', '用例总数'),
      metric('不可操作菜单项数', '个', '0 个', '本应可选却无法操作的菜单项数'),
      metric('无名称控件数', '个', '0 个', '无障碍树中缺少可访问名称的菜单控件数')],
    '用 1、10、100 项长短标题混合的数据，在各宽度测滚动和受支持的输入方式。用无障碍树核对控件名称。',
    '视口截图、键盘/触摸操作记录、无障碍树快照与问题清单。',
    'Web 可先测 360、768、1440 CSS px；其他平台测目标设备的最小和最大可用宽度。'),
];

const diningMenu = [
  point(1, '菜品信息准确率', '菜名、单位、价格和售罄状态与原菜单一致。',
    [rate('菜品信息核对通过率', '100%', '名称、单位、价格和售罄状态均正确的菜品数 ÷ 核对的菜品数', '正确数', '核对总数'),
      metric('价格或售罄状态错误数', '项', '0 项', '价格或售罄状态与原菜单不符的菜品数')],
    '用同一版数据与原菜单核对至少 20 个菜品，不足则全测。覆盖两种规格、临时下架和空分类。点餐另测，不默认需要支付。',
    '菜品数据版本、逐项对照表和截图。'),
];

const diningSignals = ['餐厅菜单', '菜品', '点餐', '餐馆', '菜谱', '餐饮菜单', '电子菜单', 'restaurant'];
const environments = [
  ['Web', ['web', '网页']], ['Chrome', ['chrome']], ['Safari', ['safari']],
  ['Firefox', ['firefox']], ['Edge', ['edge']], ['Windows', ['windows']],
  ['macOS', ['macos']], ['Linux', ['linux']], ['Android', ['android', '安卓']],
  ['iOS', ['ios', 'iphone']], ['iPadOS', ['ipados', 'ipad']], ['鸿蒙', ['鸿蒙', 'harmonyos']],
];

const rules = [
  ['菜单交互', ['模拟菜单', '菜单', '下拉', '导航栏', '侧边栏', 'menu', 'navigation', 'sidebar'], interfaceMenu],
  ['菜品菜单', diningSignals, diningMenu],
  ['支付与订单', ['支付', '退款', '下单', '订单', '结算', '扣款', 'payment', 'checkout', 'refund'], [
    point(1, '支付幂等性', '扣款成功但确认超时时，重试不会重复扣款或下单。',
      [metric('重复扣款数', '笔', '0 笔', '同一支付请求在首次成功后新增的扣款笔数'),
        metric('重复有效订单数', '笔', '0 笔', '同一请求多创建的有效订单数')],
      '用支付沙箱模拟扣款成功但响应丢失。重复点击并触发服务端重试，测 50 次异常重试，核对交易和订单。',
      '测试流水、重试日志和订单对账结果。'),
    point(2, '退款与对账', '页面、订单和支付平台的金额与状态一致。',
      [rate('退款用例通过率', '100%', '状态和金额均正确的用例数 ÷ 退款用例总数', '通过数', '用例总数'),
        metric('逐笔金额差', '最小货币单位', '0 个最小货币单位', '各方金额与预期金额的绝对差')],
      '用固定账单逐笔对账，记录货币单位、时区、舍入和各状态的计算口径。',
      '测试账单、预期和实际状态/金额。', '覆盖全额、部分、失败和重复退款这 4 类用例。'),
  ]],
  ['预约与库存', ['预约', '预订', '订座', '库存', '抢票', '名额', '排班', 'booking', 'inventory'], [
    point(1, '并发预约', '两名用户争抢最后一个时段或名额时，只有一个成功。',
      [metric('每轮成功预约数', '次', '恰好 1 次', '同一轮内实际生效的预约数'),
        metric('超卖次数', '次', '0 次', '成功预约数超过可用名额的轮数')],
      '测 50 轮，每轮只留 1 个名额，让两个会话同时提交。核对接口、页面和最终余量。',
      '每轮成功数、最终余量及冲突返回结果。'),
    point(2, '取消与过期释放', '取消或过期后，名额可以再订；重复取消不多放名额。',
      [rate('状态转换通过率', '100%', '状态与预期相符的用例数 ÷ 状态转换用例总数', '通过数', '用例总数'),
        metric('余量差', '个', '0 个', '取消或过期后实际可用名额与预期的绝对差')],
      '测主动取消、重复取消和超时过期，逐条核对时段状态和余量。',
      '状态机测试与库存前后快照。'),
  ]],
  ['定时与提醒', ['每天', '每周', '定时', '提醒', '通知', '推送', '发群', '群发', '日报', '汇总', 'notification', 'reminder', 'scheduler'], [
    point(2, '通知送达与重复率', '通知按约定时区发送，确认超时不重复发。',
      [rate('消息送达率', '100%', '可见的不同消息数 ÷ 应发消息数', '已送达数', '应发总数', SAMPLE_COUNTS.notifications),
        metric('重复送达数', '条', '0 条', '同一消息首次送达后重复出现的条数'),
        metric('逐条送达延迟', 's', '≤ 60 s', '首次可见时间 − 计划发送时间', '', true)],
      `在测试群测 ${SAMPLE_COUNTS.notifications} 条消息，记录计划和可见时间，覆盖一次确认丢失后的重试。若跨区，就把样本分到两个时区。`,
      '计划、发送、可见时间戳和唯一消息计数。'),
  ]],
  ['共享与访问', ['分享', '共享', '协作', '文档', '权限', '公开链接', '私有', '团队群', '工作区', 'sharing', 'permission', 'workspace'], [
    point(1, '授权边界', '没有权限的人通过链接、预览或群摘要都看不到私有内容。',
      [rate('权限用例通过率', '100%', '可见性符合预期的用例数 ÷ 权限用例总数', '通过数', '用例总数'),
        metric('未授权内容暴露', '条', '0 条', '无权限账号可见的受限内容条数')],
      '用有权限、没权限和已撤权的账号查看同一内容的页面、预览和群摘要，记录谁应当看见。',
      '账号×入口矩阵及脱敏截图。'),
  ]],
  ['账号与身份', ['登录', '注册', '账号', '账户', '验证码', '单点', 'login', 'signup', 'sso'], [
    point(1, '账号恢复与会话回收', '凭证失效后能找回账号；账号停用后旧会话失效。',
      [rate('恢复用例通过率', '100%', '按预期恢复的用例数 ÷ 约定恢复用例数', '通过数', '用例总数'),
        metric('停用后旧会话成功读写次数', '次', '0 次', '账号停用后旧会话仍能读写的次数')],
      '用两个会话测原登录方式失效、账号恢复和停用，逐次核对访问结果。',
      '恢复记录、会话状态和读写结果。'),
  ]],
  ['文件与导入', ['上传', '附件', '图片', '相片', '视频', '导入', '导出', '表格', 'excel', 'csv', 'upload', 'import', 'export'], [
    point(2, '文件处理正确性', '有效文件完整处理；文件有误时说明原因，重试不重复写入。',
      [rate('文件用例通过率', '100%', '处理结果符合预期的用例数 ÷ 文件用例总数', '通过数', '用例总数'),
        metric('重复写入数', '条', '0 条', '同一文件重试产生的额外记录数')],
      '固定文件大小上限和样本。处理中断后重试，核对条数、错误提示和残留文件。',
      '样本文件、错误报告及处理前后记录。', '覆盖正常、空文件、超限、字段无效和中途取消这 5 类用例。'),
  ]],
  ['搜索与筛选', ['搜索', '检索', '筛选', '全文', '关键词', 'search', 'filter'], [
    point(2, '搜索命中与新鲜度', '常见查询能找到正确记录；删除后，旧记录不会一直出现。',
      [rate('前 5 位命中率', `≥ 18/${SAMPLE_COUNTS.search}`, '前 5 位含预期结果的查询数 ÷ 标注查询总数', '命中数', '查询总数', SAMPLE_COUNTS.search),
        metric('新建索引延迟', 's', null, '从新建成功到记录首次可搜索的时间'),
        metric('删除索引延迟', 's', null, '从删除成功到记录不再出现在结果中的时间')],
      `用同一索引和数据集跑 ${SAMPLE_COUNTS.search} 个标注查询，分别测从新建、删除到搜索结果变化的时间。`,
      '标注查询、排名列表、命中数/总数与更新日志。'),
  ]],
  ['同步与离线', ['同步', '离线', '断网', '多端', '冲突', '实时编辑', 'offline', 'sync'], [
    point(1, '离线同步正确性', '断网能保存，重连后两端数据一致；冲突不能悄悄丢数据。',
      [rate('重连用例通过率', '100%', '两端结果一致且符合冲突规则的用例数 ÷ 总用例数', '通过数', '用例总数', SAMPLE_COUNTS.reconnect),
        metric('未解释的数据丢失数', '条', '0 条', '未按约定处理却消失的记录数'),
        metric('重复记录数', '条', '0 条', '同步后多出的重复记录数')],
      `用两台设备断网编辑同一条记录，换不同顺序重连，测 ${SAMPLE_COUNTS.reconnect} 组用例。核对待同步状态和约定的冲突结果。`,
      '版本快照、同步状态与冲突日志。'),
  ]],
  ['模型功能', ['大模型', '聊天机器人', '自动摘要', '自动生成', '智能助手', 'llm', 'gpt', 'ai助手', 'ai assistant'], [
    point(2, '模型输出正确性', '模型输出能完成任务，缺资料时不编造关键事实。',
      [rate('人工评审通过率', `≥ 27/${SAMPLE_COUNTS.review}`, '符合预设评分规则的样本数 ÷ 人工标注样本总数', '达标数', '样本总数', SAMPLE_COUNTS.review),
        metric('编造关键事实数', '条', '0 条', '评审确认的虚构关键事实条数')],
      `固定模型版本，正常、缺资料和失败降级各取 ${SAMPLE_COUNTS.review / 3} 条，共 ${SAMPLE_COUNTS.review} 条。由人按预先写好的规则评分。`,
      '脱敏输入、模型输出、人工评分与版本。'),
  ]],
  ['数据与报表', ['报表', '统计', '仪表盘', '指标', '看板', '埋点', 'dashboard', 'analytics'], [
    point(2, '报表口径一致性', '页面和导出对相同样本计算出一致结果。',
      [metric('逐项对账差', '各指标原单位', '0', '页面或导出数值与手算结果之差', '先约定舍入规则', true),
        rate('边界用例通过率', '100%', '计算正确的跨天、重复、补录用例数 ÷ 边界用例总数', '通过数', '用例总数')],
      '手算同一份账本，再逐项对照。账本覆盖跨时区日期边界、重复事件和迟到数据。',
      '样本账本、计算口径、计算表与输出差异。'),
  ]],
  ['地图与位置', ['定位', '地图', '路线导航', '附近', '轨迹', 'location', 'gps', 'map'], [
    point(2, '定位与授权降级', '拒绝定位或定位不准时，用户能核对或手动填写位置。',
      [rate('定位用例通过率', '100%', '定位或替代操作符合预期的用例数 ÷ 总用例数', '通过数', '用例总数'),
        metric('未授权采集精确位置次数', '次', '0 次', '无定位授权时采集精确位置的次数')],
      '切换三种授权/信号配置，检查定位显示、替代操作与位置记录。',
      '真机录屏、测试设备、设置与数据记录。', '覆盖授权、拒绝和信号不足这 3 类用例。'),
  ]],
  ['机器人与外部服务', ['机器人', 'webhook', '第三方', '回调', '自动化', '集成', 'integration', 'bot'], [
    point(2, '外部依赖失败识别', '没有数据、无权限和下游超时，提示不能混用。',
      [rate('状态识别正确率', `${SAMPLE_COUNTS.external}/${SAMPLE_COUNTS.external}`, '提示与接口状态相符的次数 ÷ 测试总次数', '正确数', '测试总数', SAMPLE_COUNTS.external)],
      `让测试接口返回空数据、拒绝访问或超时，各测 ${SAMPLE_COUNTS.external / 3} 次，核对页面状态和重试提示。`,
      '下游响应、用户提示与测试日志。'),
  ]],
  ['删除与迁移', ['删除', '清空', '迁移', '备份', '升级', '恢复', 'migration', 'backup', 'delete'], [
    point(1, '迁移回退与数据完整性', '测试副本中断或误操作后，能恢复到约定版本和状态。',
      [metric('缺失记录数', '条', '0 条', '快照中有但恢复后缺失的记录数'),
        metric('关联差异数', '条', '0 条', '恢复前后不一致的记录关联数'),
        metric('恢复耗时', 'min', null, '从启动恢复到约定版本和数据可用的时间')],
      '给固定测试数据做快照。模拟中途失败，计时恢复，对比前后的记录数和关联。',
      '备份记录、恢复耗时和完整性对账。'),
  ]],
];

function includesSignal(text, signal) {
  return /^[a-z]+$/.test(signal) ? new RegExp('\\b' + signal + '\\b').test(text) : text.includes(signal);
}

export function diverge(idea) {
  const normalized = idea.normalize('NFKC').toLowerCase();
  const hasDiningSignals = diningSignals.some((s) => includesSignal(normalized, s));
  const mentioned = environments.filter(([, terms]) => terms.some((term) => includesSignal(normalized, term))).map(([name]) => name);
  const matching = rules
    .map(([name, signals, points]) => ({ name, signals: signals.filter((s) => includesSignal(normalized, s)), points }))
    .filter(({ signals }) => signals.length > 0)
    .filter(({ points }) => points !== interfaceMenu || !hasDiningSignals)
    .sort((a, b) => b.signals.length - a.signals.length);

  const hasMenu = matching.some(({ points }) => points === interfaceMenu);
  const specific = matching.flatMap(({ name, points }) => points.map((item) => ({ ...item, topic: name })));
  // Specific menu criteria replace, rather than duplicate, their generic counterparts.
  const defaults = (hasMenu ? common.slice(4) : common).map((item) => ({ ...item, topic: '通用验收' }));
  const points = [...specific, ...defaults].sort((a, b) => a.priority - b.priority).map((item) => {
    if (mentioned.length === 0 || !['菜单平台覆盖', '平台兼容'].includes(item.title)) return item;
    const conditions = `输入提到：${mentioned.join('、')}。先确认支持范围、最低版本和设备。`;
    return { ...item, conditions, standard: summarize(item.metrics, conditions) };
  });

  return {
    topics: matching.map(({ name, signals }) => ({ name, signals })),
    assumptions: [
      '门槛待确认，不是实测结果。按适用条件选指标；缺门槛或证据时，标为未验证。',
      ...(hasMenu ? ['暂按界面交互菜单处理。Web 条件只适用于网页版。'] : []),
    ],
    points,
  };
}
