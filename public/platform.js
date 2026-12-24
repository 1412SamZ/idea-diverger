export async function generateChecklist(idea) {
  let response, result;
  try {
    response = await fetch('/api/diverge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idea }),
    });
    result = await response.json();
  } catch {
    throw new Error('无法读取后端响应，请确认服务已启动后重试。');
  }
  if (!response.ok) throw new Error(result.error || '无法生成结果，请重试。');
  return result;
}

export async function copyChecklist(text) {
  await navigator.clipboard.writeText(text);
}
