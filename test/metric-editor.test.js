import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numberReading, ratioReading } from '../public/metric-editor.js';

test('比例口径按实际分母计算，拒绝越界和无效分母', () => {
  assert.equal(ratioReading(18, 20), '18/20（90%）');
  assert.equal(ratioReading(0, 20), '0/20（0%）');
  assert.equal(ratioReading(20, 20), '20/20（100%）');
  assert.equal(ratioReading(1999, 2000), '1999/2000（>99.9%）');
  for (const pair of [[21, 20], [0, 0], [-1, 20], [1.5, 20], [1, 2.5], [NaN, 20]]) {
    assert.equal(ratioReading(...pair), null);
  }
});

test('数字录入区分计数、可带小数的测量和有符号差值', () => {
  assert.equal(numberReading(0, '条', {step: 1, min: 0}), '0 条');
  assert.equal(numberReading(1.5, '条', {step: 1, min: 0}), null);
  assert.equal(numberReading(-1, '条', {step: 1, min: 0}), null);
  assert.equal(numberReading(81.4, 'ms', {step: 'any', min: 0}), '81.4 ms');
  assert.equal(numberReading(-81.4, 'ms', {step: 'any', min: 0}), null);
  assert.equal(numberReading(-0.25, 'MiB', {step: 'any', min: null}), '-0.25 MiB');
  assert.equal(numberReading(NaN, 'ms', {step: 'any', min: 0}), null);
});
