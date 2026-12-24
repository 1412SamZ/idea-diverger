function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

export function metricLine({ name, target, unit, definition, condition }) {
  return `${name}：${target ?? `待定（${unit}）`}${condition ? `（${condition}）` : ''}。${definition}。`;
}

export function ratioReading(numerator, denominator) {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator)
    || numerator < 0 || denominator < 1 || numerator > denominator) return null;
  const rounded = Math.round(numerator / denominator * 1000) / 10;
  const percent = rounded === 100 && numerator < denominator ? '>99.9%'
    : rounded === 0 && numerator > 0 ? '<0.1%' : `${rounded}%`;
  return `${numerator}/${denominator}（${percent}）`;
}

export function numberReading(value, unit, { step, min }) {
  if (!Number.isFinite(value) || (min !== null && value < min)
    || (step === 1 && !Number.isSafeInteger(value))) return null;
  return `${value} ${unit}`;
}

function fixedRatio(metric, id, report) {
  const { samples, numeratorLabel } = metric.control;
  const slider = document.createElement('input');
  Object.assign(slider, { type: 'range', min: '0', max: String(samples), step: '1', value: '0' });
  slider.setAttribute('aria-label', `${metric.name}：${numeratorLabel}`);
  slider.setAttribute('aria-describedby', `${id}-note`);
  slider.setAttribute('aria-valuetext', '未录入');
  const record = () => {
    const value = ratioReading(slider.valueAsNumber, samples);
    slider.setAttribute('aria-valuetext', value);
    report(value);
  };
  slider.addEventListener('input', record);
  slider.addEventListener('click', record);
  slider.addEventListener('keydown', (event) => {
    if (event.key === 'Home' && slider.valueAsNumber === 0) record();
  });
  return slider;
}

function openRatio(metric, id, report) {
  const { numeratorLabel, denominatorLabel } = metric.control;
  const fields = element('div', '', 'metric-ratio-fields');
  function field(title, min) {
    const label = element('label', title);
    const input = document.createElement('input');
    Object.assign(input, { type: 'number', min: String(min), step: '1', inputMode: 'numeric' });
    input.setAttribute('aria-label', `${metric.name}：${title}`);
    input.setAttribute('aria-describedby', `${id}-note`);
    label.append(input);
    fields.append(label);
    return input;
  }
  const numerator = field(numeratorLabel, 0);
  const denominator = field(denominatorLabel, 1);
  const update = () => {
    const a = numerator.valueAsNumber;
    const b = denominator.valueAsNumber;
    const badNumerator = numerator.validity.badInput || (numerator.value !== '' && (!Number.isSafeInteger(a) || a < 0));
    const badDenominator = denominator.validity.badInput || (denominator.value !== '' && (!Number.isSafeInteger(b) || b < 1));
    const exceedsTotal = !badNumerator && !badDenominator && a > b;
    numerator.setAttribute('aria-invalid', String(badNumerator || exceedsTotal));
    denominator.setAttribute('aria-invalid', String(badDenominator));
    if (badNumerator || badDenominator) {
      report(null, `${numeratorLabel}须为非负整数，${denominatorLabel}须大于 0。`);
    } else if (exceedsTotal) {
      report(null, `${numeratorLabel}不能超过${denominatorLabel}。`);
    } else {
      report(ratioReading(a, b));
    }
  };
  numerator.addEventListener('input', update);
  denominator.addEventListener('input', update);
  return fields;
}

function numberField(metric, id, report) {
  const { name, unit, control } = metric;
  const field = element('div', '', 'metric-number-field');
  const input = document.createElement('input');
  Object.assign(input, { type: 'number', step: String(control.step), placeholder: '未录入', inputMode: control.step === 1 && control.min === 0 ? 'numeric' : 'decimal' });
  if (control.min !== null) input.min = String(control.min);
  input.setAttribute('aria-label', `${name}，单位：${unit}`);
  input.setAttribute('aria-describedby', `${id}-note`);
  input.addEventListener('input', () => {
    const value = numberReading(input.valueAsNumber, unit, control);
    const invalid = value === null && (input.value !== '' || input.validity.badInput);
    input.setAttribute('aria-invalid', String(invalid));
    const hint = control.step === 1 ? '请输入非负整数。' : control.min === 0 ? '请输入非负数。' : '请输入数字。';
    report(value, invalid ? hint : '');
  });
  field.append(input, element('span', unit, 'metric-unit'));
  return field;
}

export function metricEditor(metric, id, onReading) {
  const { name, target, definition, condition, control } = metric;
  if (control?.kind !== 'ratio' && control?.kind !== 'number') return element('li', metricLine(metric));

  const item = element('li', '', 'metric-editor');
  const heading = element('div', '', 'metric-heading');
  const row = element('div', '', 'metric-controls');
  const output = element('output', '', 'metric-output');
  const report = (value, error = '') => {
    output.value = error || (control.kind === 'ratio' ? value ?? '未录入' : '');
    output.classList.toggle('metric-error', Boolean(error));
    output.hidden = !output.value;
    onReading(value);
  };

  heading.append(element('strong', name), element('span', target === null ? '门槛待定' : `候选目标 ${target}`, 'metric-goal'));
  if (control.kind === 'ratio') {
    row.append(control.samples === null ? openRatio(metric, id, report) : fixedRatio(metric, id, report));
    output.value = '未录入';
  } else {
    row.append(numberField(metric, id, report));
    output.hidden = true;
  }
  row.append(output);
  const note = element('p', `${definition}${condition ? `（${condition}）` : ''}。`, 'metric-note');
  note.id = `${id}-note`;
  item.append(heading, row, note);
  return item;
}
