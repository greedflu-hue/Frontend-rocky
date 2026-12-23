export interface ClipAnalysis {
  summary: string;
  hook: string;
  highlights: string;
  hypothesis: string;
  idea: string;
}

export function themeHookLines(text: string): string[] {
  return text.split(/\r?\n|\s+(?=(?:ภาพ\/เสียง|ภาพ|เสียง|ข้อความบนจอ)\s*[:：])/)
    .map((line) => line.trim()).filter(Boolean);
}

export function splitThemeIdea(text: string): { advice: string; newClipIdea: string } {
  const advice: string[] = [];
  const newClipIdea: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*(?:ไอเดียคลิปใหม่|ตัวอย่างคลิปใหม่|ตัวอย่างประยุกต์)\s*[:：]\s*\S/.test(line)) {
      newClipIdea.push(line);
    } else {
      advice.push(line);
    }
  }
  return { advice: advice.join('\n').trim(), newClipIdea: newClipIdea.join('\n').trim() };
}

export function themeIdeaBlocks(text: string): ({ kind: 'text'; text: string } | { kind: 'steps'; label: string; steps: string[] })[] {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const match = line.match(/^(โครงสร้าง(?:ที่ใช้|คลิป)?)\s*([:：])\s*(.+)$/);
    if (match) {
      const steps = match[3].split(/\s*->\s*/).map((step) => step.trim());
      if (steps.length > 1 && steps.every(Boolean)) {
        return { kind: 'steps' as const, label: match[1] + match[2], steps };
      }
    }
    return { kind: 'text' as const, text: line };
  });
}

/** Report lines often start with their own list mark, which reads as noise inside a cell. */
export const unmarked = (text: string) => text.replace(/^[ \t]*[·•*\-–][ \t]+/gm, '');

export function clipAnalysis(text: string): ClipAnalysis {
  const result: ClipAnalysis = { summary: '', hook: '', highlights: '', hypothesis: '', idea: '' };
  const headings: { key: keyof ClipAnalysis; title: RegExp }[] = [
    { key: 'summary', title: /^สรุปและธีม/ },
    { key: 'hook', title: /^hook\b/i },
    { key: 'highlights', title: /^จุดเด่น/ },
    { key: 'hypothesis', title: /^สิ่งที่อาจดึงคนดู/ },
    { key: 'idea', title: /^ไอเดียต่อยอด/ },
  ];
  // A time range such as (0:00 - 0:03) belongs to the heading; its colon does not start the text.
  const inlineText = /^[^:：(]*(?:\([^)]*\))?[^:：(]*[:：]\s*(.+)$/;
  let current: keyof ClipAnalysis | undefined;
  const sections: Record<keyof ClipAnalysis, string[]> = {
    summary: [], hook: [], highlights: [], hypothesis: [], idea: [],
  };
  for (const line of text.split(/\r?\n/)) {
    const heading = line.match(/^\s*(?:#{1,6}\s*)?(?:\*\*)?\s*([1-6])[.)]\s*(?:\*\*)?\s*(.*)$/);
    const namedHeading = !heading && line.match(/^\s*(?:#{1,6}\s+)?\*\*((?:สรุปและธีม|hook\b|จุดเด่น|สิ่งที่อาจดึงคนดู|ไอเดียต่อยอด|ข้อจำกัด)[^*]*)\*\*\s*(.*)$/i);
    if (heading) {
      const number = Number(heading[1]);
      const title = heading[2].replace(/\*\*/g, '').trim();
      const section = headings[number - 1];
      if (section && section.title.test(title)) {
        current = section.key;
        const inline = title.match(inlineText);
        if (inline) sections[current].push(inline[1]);
        continue;
      }
      if (number === 6 && current === 'idea') {
        current = undefined;
        continue;
      }
    }
    if (namedHeading) {
      const title = namedHeading[1].trim();
      const section = headings.find((item) => item.title.test(title));
      if (section) {
        current = section.key;
        const inline = title.match(inlineText)?.[1] || namedHeading[2].replace(/^[:：]\s*/, '');
        if (inline) sections[current].push(inline);
      } else {
        current = undefined;
      }
      continue;
    }
    if (current && !/^\s*-{3,}\s*$/.test(line)) {
      sections[current].push(line.replace(/\*\*/g, '').trim().replace(/^\*\s+/, '• '));
    }
  }
  for (const section of headings) result[section.key] = sections[section.key].join('\n').trim();
  return result;
}
