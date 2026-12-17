export function reportContent(report: string): string {
  const fenced = report.match(/^\s*```(?:markdown|md)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i);
  return fenced && /^\s*#{1,6}\s/m.test(fenced[1]) ? fenced[1] : report;
}

const fieldNames: Record<string, string> = {
  field_values: 'ข้อมูลของคลิป', source_analyses: 'บทวิเคราะห์รายคลิป', saved_report: 'รายงานแบรนด์เดิม',
  product_sales: 'ยอดขายสินค้า', sales_period: 'ช่วงเวลาของยอดขาย', selling_points: 'จุดขายสินค้า',
  revenue_thb_per_item_sold: 'รายได้ต่อชิ้น (บาท)', 'run.created_at': 'วันที่ดึงข้อมูล', created_at: 'วันที่ดึงข้อมูล',
  sales_per_1000_views: 'ยอดขายต่อ 1,000 วิว', revenue_thb_per_1000_views: 'รายได้ต่อ 1,000 วิว (บาท)',
  selection_date_range: 'ช่วงข้อมูล', period_status: 'สถานะช่วงเวลา', outside_count: 'คลิปนอกช่วงเวลา', clip_rank: 'Clip Rank',
};
const fieldName = Object.keys(fieldNames).map((name) => name.replace('.', '\\.')).join('|');
const fieldAside = new RegExp(`[ \\t]*\\((?:ตาม[ \\t]*)?\`?(?:${fieldName})\`?\\)`, 'g');
const fieldWord = new RegExp(`\`?(?<![\\w.@/])(${fieldName})(?!\\w)\`?`, 'g');

/** The report as people read it on screen: Gemini sometimes quotes the names of our data fields. */
export function readableReport(report: string): string {
  return reportContent(report).replace(fieldAside, '').replace(fieldWord, (_, name: string) => fieldNames[name]);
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

export interface LineDraft { title: string; period: string; teaser: string; reason?: string; idea: string; action: string }

function clipInsight(lines: string[], teaser: string): { reason: string; idea: string } {
  const match = teaser.match(/^คลิปของ (.+) มีรายได้ ([\d,.]+) บาทต่อ 1,000 วิว$/);
  if (!match) return { reason: '', idea: '' };
  let inClips = false;
  let inBrand = false;
  const matches: string[][] = [];
  for (const line of lines) {
    if (/^##\s+/.test(line)) {
      inClips = /^##\s+คลิปเด่นของแต่ละแบรนด์\s*$/.test(line);
      inBrand = false;
    } else if (inClips && line.startsWith('### ')) {
      const heading = line.match(/^###\s+Brand ID\s+\d+\s+[—–:-]\s+(.+?)\s*$/);
      inBrand = !!heading && plainText(`คลิปของ ${heading[1]} มีรายได้ ${match[2]} บาทต่อ 1,000 วิว`) === teaser;
    } else if (inClips && inBrand && line.startsWith('|')) {
      const cells = line.split(/(?<!\\)\|/).map((cell) => cell.trim());
      if (cells.length !== 11 || !/^\d+$/.test(cells[1]) || !/\]\(\/clips\/\d+\)/.test(cells[2])
        || cells[5].replace(/,/g, '') !== match[2].replace(/,/g, '')) continue;
      matches.push(cells);
    }
  }
  if (matches.length !== 1) return { reason: 'ไม่พบข้อสังเกตของคลิปเด่นที่ตรวจสอบได้', idea: '' };
  const reason = plainText(matches[0][8]);
  if (!reason || /ข้อมูลไม่พอ|ข้อมูลไม่เพียงพอ|ไม่มีบทวิเคราะห์|ไม่มีหลักฐาน|ไม่พบ|ไม่ทราบ/.test(reason)) {
    return { reason: 'ข้อมูลคลิปไม่เพียงพอสำหรับตั้งสมมติฐาน', idea: '' };
  }
  return { reason: truncate(reason, 150), idea: truncate(plainText(matches[0][9]), 150) };
}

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
  const teaser = plainText(paragraph.join(' ')) || reportExcerpt(report);
  const insight = clipInsight(lines, teaser);
  return {
    title: names ? `ส่องคลิปและไอเดีย · ${names}${more}` : 'ส่องคลิปและไอเดีย',
    period: dateRange || 'ไม่ระบุช่วงข้อมูล',
    teaser: truncate(teaser, 150),
    reason: insight.reason,
    idea: /^##\s+สรุป 3 บรรทัด\s*$/m.test(reportContent(report)) ? insight.idea : reportRecommendations(report, 1)[0]?.change ?? '',
    action: 'เปิดบทวิเคราะห์ฉบับเต็ม',
  };
}

export function lineCopyText(draft: LineDraft, reportUrl?: string): string {
  return [
    draft.title, `ช่วงข้อมูล: ${draft.period}`, draft.teaser,
    draft.reason ? `ทำไมอาจเด่น: ${draft.reason}` : '', draft.idea ? `ลองกับทีม: ${draft.idea}` : '',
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
  const text = (value: string, properties: { [key: string]: string | boolean | number } = {}) => ({
    type: 'text', text: value, wrap: true, ...properties,
  });
  const alt = `${draft.title} · ${draft.teaser}`;
  let altText = '';
  for (const character of alt) {
    if (altText.length + character.length > 400) break;
    altText += character;
  }
  return {
    type: 'flex',
    altText,
    contents: {
      type: 'bubble', size: 'mega',
      header: {
        type: 'box', layout: 'horizontal', backgroundColor: '#FFD541', paddingAll: '16px',
        contents: [
          text('● ●', { size: 'lg', color: '#006B75', flex: 1 }),
          text(draft.period, { size: 'xs', weight: 'bold', color: '#29251F', align: 'end', flex: 4 }),
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'md', backgroundColor: '#F8EBD0',
        borderColor: '#29251F', borderWidth: '2px',
        contents: [
          text('CLIP INSIGHT · FOR YOUR TEAM', { size: 'xxs', color: '#006B75' }),
          text(draft.title, { weight: 'bold', size: 'lg', color: '#29251F' }),
          text(draft.teaser, { size: 'sm', color: '#29251F' }),
          ...(draft.reason ? [text(`ทำไมอาจเด่น: ${draft.reason}`, { size: 'sm', color: '#29251F' })] : []),
          ...(draft.idea ? [text(`ลองกับทีม: ${draft.idea}`, { size: 'sm' })] : []),
          text('ข้อสังเกตจาก AI ไม่ใช่ข้อพิสูจน์เหตุและผล', { size: 'xxs', color: '#655D50' }),
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', backgroundColor: '#F8EBD0', spacing: 'sm',
        contents: [
          { type: 'button', style: 'primary', color: '#D94E17', action: { type: 'uri', label: draft.action, uri: reportUrl } },
          text('รายงานฉบับเต็มต้องเข้าสู่ระบบ', { size: 'xxs', color: '#655D50', align: 'center' }),
        ],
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
