import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diverge } from '../src/diverge.js';

const findMetric = (item, name) => item.metrics.find((metric) => metric.name === name);

test('综合想法得到按优先级排序的交付标准，保留业务边界', () => {
  const result = diverge('做一个每天早上给团队群发送待办汇总的机器人');
  assert.deepEqual(result.topics.map(({ name }) => name), ['定时与提醒', '共享与访问', '机器人与外部服务']);
  assert.equal(result.points[0].topic, '共享与访问');
  assert.equal(findMetric(result.points[0], '未授权内容暴露').target, '0 条');
  const notification = result.points.find(({ title }) => title.includes('通知'));
  assert.equal(findMetric(notification, '重复送达数').target, '0 条');
  assert.ok(result.points.some(({ title, result }) => title.includes('外部依赖') && result.includes('超时')));
  assert.ok(result.points.every(({ priority }, i, points) => !i || priority >= points[i - 1].priority));
  assert.equal(new Set(result.points.map(({ title }) => title)).size, result.points.length);
});

test('支付和离线想法不会得到一样的优先核查项', () => {
  assert.equal(findMetric(diverge('为应用加支付和退款').points[0], '重复扣款数').target, '0 笔');
  assert.match(diverge('离线记账，多端同步').points[0].method, /两台设备/);
});

test('不同场景的固定比例共用滑条配置，样本数随测法而变', () => {
  const cases = [
    ['离线记账，多端同步', '离线同步正确性', '重连用例通过率', 20, '100%'],
    ['商品搜索', '搜索命中与新鲜度', '前 5 位命中率', 20, '≥ 18/20'],
    ['定时提醒', '通知送达与重复率', '消息送达率', 20, '100%'],
    ['智能助手', '模型输出正确性', '人工评审通过率', 30, '≥ 27/30'],
    ['做小工具', '用户任务完成率', '独立任务完成率', 5, '≥ 4/5'],
  ];
  for (const [idea, title, name, samples, target] of cases) {
    const point = diverge(idea).points.find((p) => p.title === title);
    const metric = findMetric(point, name);
    assert.deepEqual([metric.control.kind, metric.control.samples, metric.target], ['ratio', samples, target]);
    assert.ok(point.method.includes(String(samples)), title);
  }
  const sync = diverge('离线同步').points.find((p) => p.title === '离线同步正确性');
  assert.deepEqual(findMetric(sync, '未解释的数据丢失数').control, {kind: 'number', step: 1, min: 0});
  assert.equal(findMetric(sync, '重复记录数').target, '0 条');
});

test('兼容全角英文并避免把 maintenance 当作 AI 关键词', () => {
  assert.deepEqual(diverge('ＬＬＭ 助手').topics[0].signals, ['llm']);
  assert.equal(diverge('maintenance tool').topics.length, 0);
});

test('没有匹配时不冒称有领域判断', () => {
  const { topics, points } = diverge('做一个小工具');
  assert.deepEqual(topics, []);
  assert.ok(points.every(({ topic }) => topic === '通用验收'));
  for (const dimension of ['平台兼容', '响应速度', '存储占用']) {
    assert.ok(points.some(({ title }) => title === dimension));
  }
  const latency = findMetric(points.find(p => p.title === '响应速度'), '端到端响应 P95');
  assert.equal(latency.target, null);
  assert.equal(latency.unit, 'ms');
  const reads = findMetric(points.find(p => p.title === '存储占用'), '只读操作新增业务记录');
  assert.equal(reads.target, '0 条');
  assert.match(reads.definition, /100 次/);
  assert.match(reads.condition, /若支持只读操作/);
});

test('模拟菜单按界面理解，候选标准覆盖速度、存储和平台且不重复', () => {
  const { points, assumptions } = diverge('我要做模拟菜单');
  assert.match(assumptions.join(''), /暂按界面交互菜单/);
  const dimension = term => {
    const items = points.filter(p => p.title.includes(term));
    assert.equal(items.length, 1, term);
    return items[0];
  };
  const latency = dimension('响应速度');
  for (const name of ['展开耗时 P95', '收起耗时 P95']) {
    const metric = findMetric(latency, name);
    assert.equal(metric.target, '≤ 100 ms');
    assert.match(metric.definition, /点击或按键.*画面可见/);
  }
  assert.equal(findMetric(latency, '未响应操作次数').target, '0 次');
  assert.match(latency.method, /各测 50 次.*第 48 个值/);
  const storage = dimension('存储占用');
  assert.equal(findMetric(storage, '新增资源 gzip 体积').target, '≤ 500 KiB');
  assert.equal(findMetric(storage, '配置持久化占用').target, '≤ 1 MiB/用户');
  assert.equal(findMetric(storage, '配置持久化占用').condition, '若保存菜单配置');
  assert.equal(findMetric(storage, '新增持久化条目数').target, '0 个');
  assert.equal(findMetric(storage, '新增持久化条目数').condition, '若不保存菜单配置');
  assert.match(storage.method, /持久化条目/);
  const platform = dimension('平台');
  assert.match(platform.conditions, /Chrome.*Safari/);
  assert.equal(findMetric(platform, '每个平台的核心用例通过率').target, '100%');
  assert.ok(points.some(p => p.title.includes('交互正确性')));
  assert.ok(points.some(p => p.title.includes('布局')));
  assert.ok(points.some(p => p.title.includes('任务完成率')));
});

test('菜单不会因其他主题过多而被过滤，导航栏不等于位置导航', () => {
  const result = diverge('模拟菜单带导航栏、离线同步、登录注册、支付退款、搜索筛选');
  assert.ok(result.points.some(p => p.title === '菜单响应速度'));
  assert.ok(result.points.some(p => p.title === '离线同步正确性'));
  assert.ok(!result.topics.some(t => t.name === '地图与位置'));
});

test('区分菜品和界面，输入提到的平台优先于默认示例', () => {
  const restaurant = diverge('餐厅菜单，展示菜品和售价');
  assert.ok(restaurant.points.some(p => p.title === '菜品信息准确率'));
  assert.ok(!restaurant.points.some(p => p.topic === '菜单交互' || p.topic === '支付与订单'));
  const platform = diverge('模拟菜单只支持 Windows').points.find(p => p.title.includes('平台'));
  assert.match(platform.conditions, /Windows/);
  assert.doesNotMatch(platform.conditions, /iOS|Android/);
});

test('每个验收项都有独立指标，指标有量化口径和单位，门槛缺失时不冒充实测', () => {
  const ideas = ['模拟菜单', '餐厅菜单', '支付预约', '定时提醒', '分享文档', '登录', '上传',
    '搜索', '离线同步', '智能助手', '报表', '地图', '机器人', '迁移', '小工具'];
  for (const idea of ideas) {
    const { points, assumptions } = diverge(idea);
    assert.match(assumptions.join(''), /不是实测结果/);
    for (const point of points) {
      for (const key of ['result', 'standard', 'method', 'evidence']) {
        assert.ok(point[key]?.trim(), `${idea}: ${point.title} 缺少 ${key}`);
      }
      assert.ok(point.metrics.length > 0, point.title);
      assert.equal(new Set(point.metrics.map(({ name }) => name)).size, point.metrics.length);
      for (const { name, unit, target, definition, control } of point.metrics) {
        assert.ok(name.trim() && unit.trim() && definition.trim());
        assert.ok(target === null || /\d/.test(target), name);
        assert.ok(point.standard.includes(`${name}：${target ?? `待定（${unit}）`}`));
        assert.equal(control.kind, unit === '%' ? 'ratio' : 'number');
        if (control.kind === 'ratio') {
          assert.ok(control.numeratorLabel && control.denominatorLabel);
          assert.ok(control.samples === null || (Number.isSafeInteger(control.samples) && control.samples > 0));
        } else {
          assert.ok(control.step === 1 || control.step === 'any');
          assert.ok(control.min === 0 || control.min === null);
        }
      }
      assert.equal(point.status, '待确认 · 未测量');
    }
  }
});

test('搜索命中率和数据更新延迟分别量化，不编造索引预算', () => {
  const search = diverge('给商品列表做搜索').points.find(({ title }) => title === '搜索命中与新鲜度');
  assert.equal(findMetric(search, '前 5 位命中率').target, '≥ 18/20');
  for (const name of ['新建索引延迟', '删除索引延迟']) {
    const metric = findMetric(search, name);
    assert.equal(metric.target, null);
    assert.equal(metric.unit, 's');
    assert.match(metric.definition, /从.*到/);
  }
});
