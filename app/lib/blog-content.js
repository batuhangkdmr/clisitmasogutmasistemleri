export const serviceSummaryLimit = 300;

const inlineLinkPattern = /\[([^\]]{1,120})\]\((https:\/\/[^\s)]{1,300})\)/g;

export function articleBlocks(content) {
  return content.replace(/^(## .+)$/gm, "\n\n$1\n\n").split(/\r?\n\s*\r?\n/)
    .map((block) => block.trim()).filter(Boolean)
    .map((text, index) => ({ text, id: `bolum-${index + 1}`, heading: text.startsWith("## ") ? text.slice(3) : "" }));
}

export function inlineParts(text) {
  const parts = [];
  let lastIndex = 0;
  for (const match of text.matchAll(inlineLinkPattern)) {
    if (match.index > lastIndex) parts.push({ type: "text", value: text.slice(lastIndex, match.index) });
    parts.push({ type: "link", href: match[2], label: match[1] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) parts.push({ type: "text", value: text.slice(lastIndex) });
  return parts.length ? parts : [{ type: "text", value: text }];
}
