/** How each brand presents itself, noted from its own website and packaging in December 2026. The scenes and lettering are drawn by us; no logo files are used. */
export type Identity = {
  key: string; background: string; dark?: boolean;
  /** Buttons and marks (white text sits on it), the 3D block under the chosen product, and the shelf. */
  accent: string; block: string; shelf: string;
  motto: string; look: [label: string, text: string][]; colors: [name: string, value: string][]; source: string;
};
const identities: [match: string, identity: Identity][] = [
  ['round lab', { key: 'roundlab', background: '#f3f9fc', accent: '#1f4e79', block: '#3f78a8', shelf: '#ffffff', motto: 'ทะเลลึกรอบเกาะด็อกโด ในขวดสีขาว',
    look: [['ภาพ', 'พื้นขาวสะอาด เกาะด็อกโดสองลูกกลางทะเลสีฟ้าบนฉลาก'], ['ตัวอักษร', 'โลโก้ตัวพิมพ์ใหญ่หนาเว้นช่องกว้าง ชื่อสินค้าภาษาเกาหลีเรียงแนวตั้ง'], ['วิธีเล่า', 'พาไปรู้จักแหล่งวัตถุดิบ แต่ละไลน์มีที่มาและสีของตัวเอง']],
    colors: [['ขาว', '#ffffff'], ['ฟ้าน้ำทะเล', '#bcd9ea'], ['น้ำเงินเกาะ', '#2f5277']], source: 'https://roundlab.co.kr/shopinfo/company.html' }],
  ['celimax', { key: 'celimax', background: '#f4f6ee', accent: '#48660f', block: '#c3d82e', shelf: '#ffffff', motto: 'แล็บที่แยกแฟ้มตามปัญหาผิว',
    look: [['ภาพ', 'แล็บสีขาว หลอดทดลอง และฉลากสีเขียวมะนาว'], ['ตัวอักษร', 'โลโก้ตัวพิมพ์เล็กทั้งหมด ทรงกลมอ่านง่าย ฉลากเหมือนใบข้อมูลในแล็บ'], ['วิธีเล่า', 'พูดตรง ๆ ว่าไลน์ไหนแก้ปัญหาอะไร และเล่าว่าฟังเสียงลูกค้าก่อนทำสินค้า']],
    colors: [['ขาว', '#ffffff'], ['เขียวมะนาว', '#c3d82e'], ['ดำ', '#262626']], source: 'https://celimax.us/pages/brand-story' }],
  ['bioheal', { key: 'bioheal', background: '#e6e3ec', accent: '#54278a', block: '#6a35a8', shelf: '#eceaf1', motto: 'ดูแลผิวแบบไบโอเทค ตรงจุดที่ผิวต้องการ',
    look: [['ภาพ', 'ผนังโลหะเป็นลอน แสงเย็น และกระปุกสีม่วงใส'], ['ตัวอักษร', 'BOH ตัวใหญ่เว้นช่องกว้าง มี BIO HEAL ตัวเล็กอยู่ข้างใต้'], ['วิธีเล่า', 'เริ่มจากอาการของผิว แล้วอธิบายเทคโนโลยีที่ดูแลจุดนั้น']],
    colors: [['ม่วงเข้ม', '#54278a'], ['เทาโลหะ', '#aaa7b3'], ['ขาว', '#ffffff']], source: 'https://corp.oliveyoung.com/en/business/brand/boh' }],
  ['laka', { key: 'laka', background: '#191516', dark: true, accent: '#b3283a', block: '#b3283a', shelf: '#3b3334', motto: 'ความสวยไม่มีกรอบ ใครก็ใช้ได้',
    look: [['ภาพ', 'พื้นดำ ภาพใกล้แบบนิตยสาร และรอยปาดเนื้อลิปสติก'], ['ตัวอักษร', 'ตัวหนังสือสีขาวทรงคลาสสิก ปลายเส้นผายเล็กน้อย'], ['วิธีเล่า', 'ชวนทุกคนหาสีของตัวเอง ไม่แบ่งเพศ']],
    colors: [['ดำ', '#191516'], ['แดงลิป', '#b3283a'], ['ชมพูหม่น', '#c9838a']], source: 'https://laka.co.kr/brand.html' }],
  ['dinto', { key: 'dinto', background: '#eee3d5', accent: '#6b3f2a', block: '#7d3a34', shelf: '#b98e68', motto: 'เครื่องสำอางที่เล่าเรื่องจากหนังสือ',
    look: [['ภาพ', 'กองหนังสือเก่า กรอบรูปไม้ และดอกไม้ โทนน้ำตาลอบอุ่น'], ['ตัวอักษร', 'ตัวมีเชิงเส้นหนาบางตัดกันแบบปกหนังสือ มีเส้นบางแบ่งหน้าเหมือนหน้ากระดาษ'], ['วิธีเล่า', 'หนึ่งคอลเลกชันคือหนึ่งเรื่อง เช่น Peter & Wendy, Snow White และ Gumiho']],
    colors: [['กระดาษ', '#eee3d5'], ['น้ำตาลปกหนัง', '#6b3f2a'], ['หมึกดำ', '#1d1816']], source: 'https://dinto.co.kr/about.html' }],
  ['eqqualberry', { key: 'eqqualberry', background: '#ffe788', accent: '#bf1722', block: '#e23a34', shelf: '#fff6d8', motto: 'ความงามที่เท่าเทียม สดเหมือนผลไม้',
    look: [['ภาพ', 'สีสดฉ่ำ เชอร์รี ราสป์เบอร์รี และกระปุกใสสีผลไม้'], ['ตัวอักษร', 'โลโก้ตัวพิมพ์ใหญ่ทรงกลมหนา ชื่อไลน์ใช้ตัวมีเชิง'], ['วิธีเล่า', 'ชื่อมาจาก Equal + Quest + Berry และพิมพ์อักษรเบรลล์บนกล่องเพื่อให้ทุกคนใช้ได้']],
    colors: [['เหลือง', '#fbd130'], ['แดงเชอร์รี', '#d3202c'], ['ชมพู', '#f4a3b5']], source: 'https://eqqualberry.com' }],
  ['shugar', { key: 'shugar', background: '#f8d5d3', accent: '#b01820', block: '#c41e26', shelf: '#fffaf8', motto: 'ร้านรวม K-Beauty ของแท้ หยิบง่ายเหมือนน้ำตาลก้อน',
    look: [['ภาพ', 'ถุงสีแดงของร้านกับน้ำตาลก้อน'], ['ตัวอักษร', 'โลโก้ SHU GAR ตัวมีเชิงหนา ซ้อนสองบรรทัด'], ['วิธีเล่า', 'เป็นกันเอง เล่นมุก และเรียกตัวเองว่า "พี่ก้า"']],
    colors: [['แดง', '#c41e26'], ['ชมพู', '#f8d5d3'], ['ขาว', '#ffffff']], source: 'https://www.youtube.com/@Shugarshugarth' }],
];
export const brandIdentity = (name: string): Identity | undefined => identities.find(([match]) => name.toLowerCase().includes(match))?.[1];
