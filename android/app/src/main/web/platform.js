import { diverge, MAX_IDEA_LENGTH } from './diverge.js';

export function generateChecklist(input) {
  const idea = input.trim();
  if (!idea || idea.length > MAX_IDEA_LENGTH) {
    throw new Error(`请输入 1–${MAX_IDEA_LENGTH} 字符的开发想法。`);
  }
  return diverge(idea);
}

export function copyChecklist(text) {
  if (!globalThis.AndroidClipboard?.copy(text)) throw new Error('复制失败');
}
