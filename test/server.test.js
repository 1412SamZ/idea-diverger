import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { createApp } from '../server.js';

let server;
let base;

before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve, reject) => {
  if (!server?.listening) return resolve();
  server.close((err) => err ? reject(err) : resolve());
  server.closeIdleConnections();
}));

function post(body, type = 'application/json') {
  return fetch(`${base}/api/diverge`, { method: 'POST', headers: { 'Content-Type': type }, body });
}

test('网页和脚本、样式从同一个服务提供', async () => {
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  const html = await page.text();
  assert.match(html, /思维发散器/);
  assert.match(html, /功能验收清单/);
  assert.match(html, /模拟菜单/);
  for (const [path, contentType] of [['/app.js', /javascript/], ['/platform.js', /javascript/], ['/metric-editor.js', /javascript/], ['/styles.css', /text\/css/]]) {
    const asset = await fetch(base + path);
    assert.equal(asset.status, 200);
    assert.match(asset.headers.get('content-type'), contentType);
    assert.ok((await asset.text()).length > 0);
  }
});

test('JSON 提交返回预约量化验收项且结果不缓存', async () => {
  const res = await post(JSON.stringify({ idea: '  会议室预约  ' }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const data = await res.json();
  assert.equal(data.topics[0].name, '预约与库存');
  assert.match(data.points[0].result, /最后一个时段/);
  assert.deepEqual(data.points[0].metrics.map(({ name, target }) => [name, target]), [
    ['每轮成功预约数', '恰好 1 次'], ['超卖次数', '0 次'],
  ]);
});

test('接口把菜单验收标准、量化指标和测法分开返回', async () => {
  const res = await post(JSON.stringify({ idea: '我要做模拟菜单' }));
  assert.equal(res.status, 200);
  const { topics, points, assumptions } = await res.json();
  assert.equal(topics[0].name, '菜单交互');
  assert.match(assumptions[0], /不是实测结果/);
  for (const topic of ['菜单响应速度', '菜单存储占用', '菜单平台覆盖']) {
    const point = points.find(p => p.title === topic);
    assert.ok(point?.result && point.standard && point.method && point.evidence && point.metrics.length);
  }
});

test('接口用 null 表示待定的通用响应预算，保留测量口径和单位', async () => {
  const res = await post(JSON.stringify({ idea: '做一个小工具' }));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.topics.length, 0);
  const point = data.points.find(({ title }) => title === '响应速度');
  const latency = point.metrics.find(({ name }) => name === '端到端响应 P95');
  assert.deepEqual([latency.target, latency.unit], [null, 'ms']);
  assert.match(latency.definition, /从操作开始到结果可用/);
  assert.deepEqual(latency.control, {kind: 'number', step: 'any', min: 0});
  const platform = data.points.find(({ title }) => title === '平台兼容');
  assert.equal(platform.metrics[0].control.kind, 'ratio');
  assert.equal(platform.metrics[0].control.samples, null);
});

test('空输入、非字符串和超长输入收到可读错误', async () => {
  for (const idea of ['   ', 123, 'a'.repeat(401)]) {
    const res = await post(JSON.stringify({ idea }));
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /400 字符/);
  }
});

test('格式错误、错误媒体类型及超大请求不会进入规则引擎', async () => {
  const cases = [['{', 'application/json', 400], ['idea=demo', 'text/plain', 415], [JSON.stringify({ idea: 'a'.repeat(8500) }), 'application/json', 413]];
  for (const [body, type, expected] of cases) {
    const res = await post(body, type);
    assert.equal(res.status, expected);
    assert.equal(typeof (await res.json()).error, 'string');
  }
});
