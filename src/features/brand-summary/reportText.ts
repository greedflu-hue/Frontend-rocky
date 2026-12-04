export function reportContent(report: string): string {
  const fenced = report.match(/^\s*```(?:markdown|md)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i);
  return fenced && /^\s*#{1,6}\s/m.test(fenced[1]) ? fenced[1] : report;
}

function plainText(value: string): string {
  return value
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<\/?[A-Za-z][^>]*>/g, '')
    .replace(/[*`]/g, '')
    .replace(/(?<![A-Za-z0-9])_+|_+(?![A-Za-z0-9])/g, '')
    .replace(/^\s*[-+>]\s*/, '')
    .replace(/\s+/g, ' ').trim();
}

function truncate(value: string, limit: number): string {
  const characters = Array.from(value);
  return characters.length > limit ? characters.slice(0, limit).join('').trimEnd() + '…' : value;
}

export function reportExcerpt(report: string): string {
  const lines = reportContent(report).split(/\r?\n/);
  const overview = lines.findIndex((line) => /^#{1,6}\s+(?:สรุปภาพรวม|สรุป 3 บรรทัด)/.test(line));
  const paragraph: string[] = [];
  for (const line of lines.slice(overview >= 0 ? overview + 1 : 0)) {
    if (/^#{1,6}\s/.test(line)) {
      if (paragraph.length || overview >= 0) break;
      continue;
    }
    if (!line.trim()) {
      if (paragraph.length) break;
      continue;
    }
    if (/^\s*(?:\||```|---)/.test(line)) continue;
    paragraph.push(line.trim());
  }
  const text = plainText(paragraph.join(' '));
  if (!text) return 'ไม่พบข้อความย่อในส่วนสรุปภาพรวม กรุณาเปิดรายงานฉบับเต็ม';
  return truncate(text, 200);
}

export interface ReportRecommendation { title: string; change: string }

// Reads "### ข้อเสนอแนะที่ N: …" headings and their "สิ่งที่จะเปลี่ยน" line; returns [] when the report uses another layout.
export function reportRecommendations(report: string, limit = 3): ReportRecommendation[] {
  const lines = reportContent(report).split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+ข้อเสนอแนะ/.test(line));
  if (start < 0) return [];
  const items: ReportRecommendation[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,2}\s/.test(line)) break;
    const heading = line.match(/^###\s+(.+?)\s*$/);
    if (heading) {
      if (items.length === limit) break;
      const title = plainText(heading[1].replace(/^ข้อเสนอแนะ(?:ที่)?\s*\d+\s*[:：.\-–]?\s*/, ''));
      items.push({ title, change: '' });
      continue;
    }
    const current = items[items.length - 1];
    const change = line.match(/^\s*[*-]\s+\*{0,2}สิ่งที่จะเปลี่ยน\s*[:：]?\*{0,2}\s*[:：]?\s*(.+)$/);
    if (current && change && !current.change) current.change = truncate(plainText(change[1]), 140);
  }
  return items.filter((item) => item.title);
}

export interface LineDraft { title: string; period: string; teaser: string; idea: string; action: string }

export function lineDraft(report: string, brandNames: string[], dateRange?: string): LineDraft {
  const lines = reportContent(report).split(/\r?\n/);
  const start = lines.findIndex((line) => /^##\s+ข้อความชวนอ่านสำหรับ LINE\s*$/.test(line));
  const paragraph: string[] = [];
  if (start >= 0) {
    for (const line of lines.slice(start + 1)) {
      if (/^#{1,6}\s/.test(line)) break;
      if (!line.trim()) {
        if (paragraph.length) break;
        continue;
      }
      paragraph.push(line.trim());
    }
  }
  const names = brandNames.slice(0, 3).map((name) => truncate(name, 32)).join(' · ');
  const more = brandNames.length > 3 ? ` +${brandNames.length - 3} แบรนด์` : '';
  return {
    title: names ? `ส่องคลิปและไอเดีย · ${names}${more}` : 'ส่องคลิปและไอเดีย',
    period: dateRange || 'ไม่ระบุช่วงข้อมูล',
    teaser: truncate(plainText(paragraph.join(' ')) || reportExcerpt(report), 150),
    idea: /^##\s+สรุป 3 บรรทัด\s*$/m.test(reportContent(report)) ? '' : reportRecommendations(report, 1)[0]?.change ?? '',
    action: 'เปิดบทวิเคราะห์ฉบับเต็ม',
  };
}

export function lineCopyText(draft: LineDraft, reportUrl?: string): string {
  return [
    draft.title, `ช่วงข้อมูล: ${draft.period}`, draft.teaser, draft.idea ? `ลองกับทีม: ${draft.idea}` : '',
    reportUrl ? `${draft.action} (ต้องลงชื่อเข้าใช้): ${reportUrl}` : 'ยังไม่แนบลิงก์ เพราะเว็บไม่ได้ใช้ HTTPS ที่เข้าถึงได้',
  ].filter(Boolean).join('\n\n');
}

export function comparisonShareUrl(origin: string, reportId: string): string | undefined {
  const url = new URL('/brand-comparisons', origin);
  if (url.protocol !== 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return undefined;
  url.searchParams.set('report', reportId);
  return url.href;
}

export function lineFlexMessage(draft: LineDraft, reportUrl: string) {
  const text = (value: string, properties: { [key: string]: string | boolean } = {}) => ({
    type: 'text', text: value, wrap: true, ...properties,
  });
  return {
    type: 'flex',
    altText: truncate(`${draft.title} · ${draft.teaser}`, 399),
    contents: {
      type: 'bubble',
      body: {
        type: 'box', layout: 'vertical', spacing: 'md',
        contents: [
          text('CLIP INSIGHT · FOR YOUR TEAM', { size: 'xs', color: '#666666' }),
          text(draft.title, { weight: 'bold', size: 'lg' }),
          text(`ช่วงข้อมูล: ${draft.period}`, { size: 'sm', color: '#666666' }),
          text(draft.teaser, { size: 'sm' }),
          ...(draft.idea ? [text(`ลองกับทีม: ${draft.idea}`, { size: 'sm' })] : []),
          text('ต้องลงชื่อเข้าใช้เพื่ออ่านรายงาน', { size: 'xs', color: '#666666' }),
        ],
      },
      footer: {
        type: 'box', layout: 'vertical',
        contents: [{ type: 'button', style: 'primary', action: { type: 'uri', label: draft.action, uri: reportUrl } }],
      },
    },
  };
}

export function selectedReportIds(value: string | null, maxCount: number | null = 50): number[] {
  if (value === null) return [];
  const values = value.split(',');
  if ((maxCount !== null && values.length > maxCount) || values.some((id) => !/^[1-9]\d*$/.test(id))) {
    throw new Error(maxCount === null ? 'ลิงก์ต้องระบุรหัสแบรนด์เป็นจำนวนเต็มบวก' : `ลิงก์รวมรายงานต้องระบุรหัสแบรนด์ 1–${maxCount} รายการ`);
  }
  const ids = values.map(Number);
  if (ids.some((id) => !Number.isSafeInteger(id)) || new Set(ids).size !== ids.length) {
    throw new Error('ลิงก์รวมรายงานมีรหัสแบรนด์ไม่ถูกต้องหรือซ้ำกัน');
  }
  return ids;
}
