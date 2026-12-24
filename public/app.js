import { metricEditor, metricLine } from './metric-editor.js';
import { copyChecklist, generateChecklist } from './platform.js';

const form = document.querySelector('#idea-form');
const idea = document.querySelector('#idea');
const submit = document.querySelector('#submit');
const counter = document.querySelector('#counter');
const error = document.querySelector('#form-error');
const status = document.querySelector('#status');
const context = document.querySelector('#context');
const assumptions = document.querySelector('#assumptions');
const list = document.querySelector('#points');
const copy = document.querySelector('#copy');
const outputHeading = document.querySelector('#output-heading');

const priorityNames = { 1: '优先确认', 2: '建议验收', 3: '补充验证' };
const fields = [['method', '测法'], ['evidence', '证据']];
let copyText = () => '';

function updateCounter() {
  counter.textContent = `${idea.value.length} / ${idea.maxLength}`;
  error.hidden = true;
}

idea.addEventListener('input', updateCounter);
document.querySelectorAll('[data-idea]').forEach((button) => {
  button.addEventListener('click', () => {
    idea.value = button.dataset.idea;
    updateCounter();
    idea.focus();
    idea.setSelectionRange(idea.value.length, idea.value.length);
  });
});

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function labeledLine(label, value, className) {
  const line = element('p', '', className);
  line.append(element('strong', `${label}：`), value);
  return line;
}

function render(result, submittedIdea) {
  status.textContent = `${result.points.length} 项${result.topics.length ? '' : '通用'}验收建议`;
  context.textContent = `功能：${submittedIdea}`;
  context.hidden = false;
  assumptions.replaceChildren(...result.assumptions.map((text) => element('li', text)));
  assumptions.hidden = false;
  const readings = new Map();
  list.replaceChildren(...result.points.map((item, index) => {
    const card = document.createElement('li');
    const heading = element('div', '', 'point-heading');
    heading.append(element('h3', item.title), element('span', priorityNames[item.priority], `priority priority-${item.priority}`));
    const details = element('div', '', 'acceptance-fields');
    const metrics = element('ul', '', 'metric-list');
    metrics.append(...item.metrics.map((metric, i) => metricEditor(metric, `metric-${index}-${i}`, (value) => {
      if (value === null) readings.delete(metric);
      else readings.set(metric, value);
      copy.textContent = '复制验收清单';
    })));
    details.append(labeledLine('验收标准', item.result), labeledLine('量化指标', ''), metrics);
    if (item.conditions) details.append(element('p', item.conditions, 'point-conditions'));
    details.append(...fields.map(([key, label]) => labeledLine(label, item[key])));
    card.append(heading, details);
    return card;
  }));
  copyText = () => {
    const items = result.points.map((item, index) => [
      `${index + 1}. ${item.title} [${priorityNames[item.priority]}]`,
      `验收标准：${item.result}`,
      '量化指标：',
      ...item.metrics.map((metric) => {
        const manual = metric.control ? ` 手动记录：${readings.get(metric) ?? '未录入'}。` : '';
        return `- ${metricLine(metric)}${manual}`;
      }),
      item.conditions,
      ...fields.map(([key, label]) => `${label}：${item[key]}`),
    ].filter(Boolean).join('\n'));
    return `功能验收清单\n功能：${submittedIdea}\n\n${result.assumptions.join('\n')}\n\n${items.join('\n\n')}`;
  };
  copy.textContent = '复制验收清单';
  copy.hidden = false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submittedIdea = idea.value.trim();
  if (submit.disabled) return;
  if (!submittedIdea) {
    error.textContent = '请先输入一个待开发功能。';
    error.hidden = false;
    idea.focus();
    return;
  }
  error.hidden = true;
  status.textContent = '正在生成验收清单…';
  submit.disabled = true;
  copy.hidden = true;
  context.hidden = true;
  assumptions.hidden = true;
  list.replaceChildren();
  try {
    render(await generateChecklist(submittedIdea), submittedIdea);
    if (window.matchMedia('(max-width: 720px)').matches) {
      outputHeading.focus({ preventScroll: true });
      outputHeading.scrollIntoView({ block: 'start' });
    }
  } catch (failure) {
    error.textContent = failure.message || '无法生成结果，请重试。';
    error.hidden = false;
    status.textContent = '本次没有生成结果。';
  } finally {
    submit.disabled = false;
  }
});

copy.addEventListener('click', async () => {
  try {
    await copyChecklist(copyText());
    copy.textContent = '已复制';
  } catch {
    copy.textContent = '复制失败，请手动选择文本';
  }
});
