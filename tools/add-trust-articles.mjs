// บทความความน่าเชื่อถือ 2 เรื่อง: รวมรางวัลของสินค้า HOPEFUL + วิธีตรวจสอบตัวแทน (รันซ้ำได้)
//   node tools/add-trust-articles.mjs content/articles.json  แล้ว  npm run prerender
// รางวัลดึงจาก products.json (awards) ซึ่งถอดจากรูปรางวัลของแบรนด์ใน assets/img/salepage/*
import fs from "node:fs";
const FILE = process.argv[2];
const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const PJ = JSON.parse(fs.readFileSync("content/products.json", "utf8"));
const P = Object.fromEntries((PJ.products || PJ).map((p) => [p.slug, p]));
const SITE = JSON.parse(fs.readFileSync("content/site.json", "utf8"));
const DATE = "2026-12-08";
const LINE = "💬 [ทัก LINE @926xrxzj ถามทีมงานได้ฟรี](https://lin.ee/NQia0Bj)\n\n📞 หรือโทร 062-620-7877 (จันทร์–เสาร์ 08:30–17:30 น.)";
const NOTE = "*รางวัลและการรับรองแสดงถึงนวัตกรรมและมาตรฐานการผลิต ไม่ได้หมายความว่าผลิตภัณฑ์ป้องกันหรือรักษาโรคได้ ผลิตภัณฑ์เสริมอาหารไม่ใช่ยา ควรกินอาหารหลากหลายครบ 5 หมู่ในสัดส่วนที่เหมาะสมเป็นประจำ*";
const coverOf = (slug, fb) => fs.existsSync(`assets/img/articles/cover-${slug}.jpg`) ? `assets/img/articles/cover-${slug}.jpg` : fb;
const TH = { "beta-oil": "เบต้าออยล์", "beta-life": "เบต้าไลฟ์", "lab-farm": "แล็บฟาร์ม", "beta-cal-pro-plus": "เบต้าแคล โปร พลัส", "beta-liv-pro-plus": "เบต้าลีฟ โปร พลัส", "betaherb": "เบต้าเฮิร์บ" };
const ORDER = ["beta-oil", "beta-life", "lab-farm", "beta-cal-pro-plus", "beta-liv-pro-plus", "betaherb"];
const awardImg = (s) => (P[s].sectionImages || {}).awards;

const section = (s) => {
  const p = P[s];
  const img = awardImg(s);
  return `## ${TH[s]} (${p.name}) ได้รางวัลอะไรบ้าง

${img ? `![รางวัลของ ${p.name} (${TH[s]}) จากเวทีนวัตกรรมระดับนานาชาติ](${img})\n\n` : ""}| รางวัล | เวที |
|---|---|
${p.awards.map((a) => `| ${a.title} | ${a.detail} |`).join("\n")}

ดูข้อมูลสินค้าและเลข อย. ${p.fda} ได้ที่ [หน้า ${p.name}](p/${s}.html)`;
};

const list = [];
list.push({
  slug: "hopeful-awards", category: "คำถามก่อนซื้อ", date: DATE,
  title: "สินค้า HOPEFUL ได้รางวัลอะไรบ้าง? รวมรางวัลนวัตกรรมระดับนานาชาติ เบต้าออยล์ เบต้าไลฟ์ แล็บฟาร์ม และตัวอื่นๆ",
  excerpt: "รวมรางวัลของสินค้า HOPEFUL ทุกตัวที่ได้จากเวทีนวัตกรรมระดับนานาชาติ ทั้งเจนีวา ซิลิคอนวัลเลย์ โรมาเนีย และโตเกียว พร้อมความหมายของรางวัล และสิ่งที่รางวัลไม่ได้บอก",
  cover: coverOf("hopeful-awards", awardImg("beta-life")),
  body: `
สินค้า HOPEFUL หลายตัวได้รางวัลจากเวทีนวัตกรรมระดับนานาชาติ เช่น **BETA LIFE ได้เหรียญทองจาก Inventions Geneva** (สวิตเซอร์แลนด์) และ Silicon Valley International Invention Festival (สหรัฐอเมริกา), **BETA OIL ได้เหรียญทองจากงานนวัตกรรมนานาชาติที่สหรัฐอเมริกา** และเหรียญเงินจากเจนีวา, **LAB FARM ได้เหรียญทองจาก EUROINVENT 2024** และ **BETA LIV PRO PLUS ได้เหรียญทองจาก JDIE 2025 ที่โตเกียว** รายละเอียดของแต่ละตัวอยู่ด้านล่าง

📌 ข้อมูลรางวัลในบทความนี้ถอดจากเอกสารและภาพรางวัลที่แบรนด์ HOPEFUL เผยแพร่

## สรุปรางวัลทุกตัวในตารางเดียว

| สินค้า | รางวัลเด่น | จำนวนรางวัล |
|---|---|---|
${ORDER.map((s) => `| [${P[s].name}](p/${s}.html) | ${P[s].awards[0].title} · ${P[s].awards[0].detail} | ${P[s].awards.length} |`).join("\n")}

${ORDER.map(section).join("\n\n")}

## รางวัลพวกนี้บอกอะไร และไม่ได้บอกอะไร

เวทีอย่าง Inventions Geneva หรือ EUROINVENT ให้คะแนนจาก **ความใหม่ของแนวคิดและนวัตกรรม** เช่น การพัฒนาสารสกัดหรือกระบวนการผลิต รางวัลจึงช่วยบอกว่าทีมพัฒนาทำงานวิจัยจริงจัง

แต่รางวัลนวัตกรรม**ไม่ใช่การรับรองว่ารักษาโรคได้** และไม่ได้แทนการขึ้นทะเบียนกับ อย. ก่อนซื้อจึงควรดูทั้งสามอย่างประกอบกัน คือ เลข อย. ([รวมเลข อย. ทุกตัว](blog/hopeful-fda-numbers.html)) มาตรฐานโรงงาน และงานวิจัยที่ทำต่อเนื่อง เช่น [ความร่วมมือกับ วว.](blog/hopeful-tistr-mou.html)

## มาตรฐานการผลิตที่ควรรู้ควบคู่กับรางวัล

สินค้า HOPEFUL ผลิตในโรงงานที่ได้มาตรฐาน ${SITE.certs.map((c) => `${c.code} (${c.name})`).join(", ")} ทุกตัวมีเลข อย. หรือเลขจดแจ้งที่ตรวจสอบได้

## คำถามที่พบบ่อย

### เบต้าไลฟ์ได้รางวัลอะไรบ้าง

${P["beta-life"].awards.map((a) => `${a.title} จาก ${a.detail}`).join(" และ ")}

### เบต้าออยล์ได้รางวัลอะไรบ้าง

${P["beta-oil"].awards.map((a) => `${a.title} จาก ${a.detail}`).join(", ")}

### แล็บฟาร์มได้รางวัลอะไรบ้าง

ได้ ${P["lab-farm"].awards.length} รางวัลและเกียรติบัตร ที่เด่นคือ ${P["lab-farm"].awards.slice(0, 2).map((a) => `${a.title} จาก ${a.detail}`).join(" และ ")}

### ได้รางวัลแปลว่ารักษาโรคได้ไหม

ไม่ใช่ รางวัลนวัตกรรมประเมินความใหม่ของงานวิจัยและนวัตกรรม ผลิตภัณฑ์เสริมอาหารไม่ใช่ยาและไม่มีผลในการป้องกันหรือรักษาโรค

${LINE}

${NOTE}
`.trim()
});

list.push({
  slug: "hopeful-check-authorized-agent", category: "คำถามก่อนซื้อ", date: DATE,
  title: "วิธีตรวจสอบตัวแทน HOPEFUL ก่อนซื้อ: เช็กรหัสตัวแทน บัตรตัวแทน และบัญชีรับโอน ใน 4 ขั้นตอน",
  excerpt: "ก่อนโอนเงินซื้อ BETA OIL หรือสินค้า HOPEFUL ตัวไหน เช็กตัวแทนให้ชัวร์ใน 4 ขั้นตอน: ค้นรหัสในเว็บแบรนด์ ดูบัตรตัวแทน เช็กชื่อบัญชี และเช็กเลข อย. บนกล่อง",
  cover: coverOf("hopeful-check-authorized-agent", SITE.business.authorizedProof),
  body: `
ตรวจสอบตัวแทน HOPEFUL ได้ด้วยตัวเองใน 4 ขั้นตอน: **ขอรหัสตัวแทน** แล้ว**ค้นในหน้า "พันธมิตร" ของ hopeful.co.th**, **ดูบัตรตัวแทน**ให้ชื่อและรหัสตรงกัน, **เช็กชื่อบัญชีรับโอน**ว่าเป็นชื่อบริษัทหรือชื่อเดียวกับตัวแทน และ**เช็กเลข อย. บนกล่อง**เมื่อได้รับสินค้า ถ้าข้อไหนไม่ตรง ให้หยุดก่อนโอนเงิน

## ขั้นที่ 1: ขอรหัสตัวแทน แล้วค้นในเว็บแบรนด์

ตัวแทนที่แบรนด์แต่งตั้งมีรหัสประจำตัว เช่น VIP0083 ของร้านเรา

1. เข้าเว็บ hopeful.co.th ไปที่เมนู "เกี่ยวกับเรา" > "พันธมิตร"
2. พิมพ์ชื่อร้านหรือรหัสตัวแทนในช่องค้นหา
3. ชื่อ โลโก้ และรหัสที่ขึ้น ต้องตรงกับร้านที่คุณกำลังคุยด้วย

ร้าน Hopeful Relife ค้นด้วยคำว่า "รีไลฟ์" จะเจอโลโก้ RELIFE รหัส **${SITE.business.distributorId}**

## ขั้นที่ 2: ดูบัตรตัวแทนและหนังสือแต่งตั้ง

![บัตรตัวแทนจำหน่าย HOPEFUL ของบริษัท รีไลฟ์ โซลูชั่นส์ จำกัด รหัส ${SITE.business.distributorId}](${SITE.business.authorizedProof})

ขอดูบัตรตัวแทนหรือหนังสือแต่งตั้ง แล้วเทียบ 3 จุด คือ ชื่อบริษัทหรือชื่อบุคคล รหัสตัวแทน และวันหมดอายุของบัตร (ถ้ามี) ร้านที่เป็นตัวแทนจริงส่วนใหญ่ยินดีให้ดู

## ขั้นที่ 3: เช็กชื่อบัญชีรับโอน

ชื่อบัญชีควรเป็นชื่อบริษัทหรือชื่อเดียวกับตัวแทนบนบัตร ถ้าร้านขอให้โอนเข้าบัญชีบุคคลอื่นที่ไม่เกี่ยวข้อง ควรถามให้ชัดก่อน

บัญชีของร้านเรา: ${SITE.payment.bankName} ชื่อบัญชี "${SITE.payment.bankAccountName}" เลขที่ ${SITE.payment.bankAccountNo} หรือเลือกเก็บเงินปลายทางก็ได้

## ขั้นที่ 4: เช็กกล่องเมื่อได้รับสินค้า

- เลข อย. บนกล่องตรงกับเลขที่แบรนด์จดไว้ ([ดูเลขทุกตัว](blog/hopeful-fda-numbers.html))
- ฉลากภาษาไทยพิมพ์ชัด ไม่สะกดผิด มีวันผลิตและวันหมดอายุ
- กล่องและซีลไม่ฉีกขาด

ตัวอย่างการดูกล่องของแท้แบบละเอียด: [เบต้าออยล์ของแท้ ของปลอม ดูยังไง](blog/beta-oil-real-vs-fake.html)

## สัญญาณที่ควรระวัง

- ราคาต่ำกว่าราคาแพ็กมาตรฐานมาก ([ดูราคามาตรฐานทุกตัว](blog/hopeful-price-list.html))
- ไม่ยอมบอกรหัสตัวแทน หรือรหัสค้นในเว็บแบรนด์ไม่เจอ
- อ้างว่าเป็น "ของหิ้ว" "ล้างสต๊อก" หรือ "ล็อตพิเศษ"
- ติดต่อได้ทางแชตช่องทางเดียว ไม่มีชื่อบริษัทหรือที่อยู่

## คำถามที่พบบ่อย

### ตรวจสอบตัวแทน HOPEFUL ได้ที่ไหน

ที่หน้า "พันธมิตร" ในเว็บ hopeful.co.th ค้นด้วยชื่อร้านหรือรหัสตัวแทน

### Hopeful Relife เป็นตัวแทนจริงไหม

เป็นตัวแทนจำหน่ายอย่างเป็นทางการ รหัส ${SITE.business.distributorId} ดำเนินการโดย ${SITE.business.legalName} มีหน้าร้านที่ออฟฟิศ เขตมีนบุรี กรุงเทพฯ เปิด ${SITE.contact.openHours.replace(/\s+/g, " ")}

### ซื้อจากร้านที่ไม่ใช่ตัวแทนเสี่ยงอะไร

เสี่ยงได้สินค้าปลอม สินค้าหมดอายุ หรือเก็บรักษาไม่ถูกวิธี และไม่มีทีมงานดูแลเรื่องวิธีกินหรือการเคลมสินค้า

อ่านต่อ: [ซื้อ HOPEFUL ของแท้ที่ไหน](blog/hopeful-where-to-buy-genuine.html)

${LINE}
`.trim()
});

const slugs = new Set(list.map((a) => a.slug));
data.articles = [...list, ...data.articles.filter((a) => !slugs.has(a.slug))];
fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log("articles:", data.articles.length, "added/updated:", list.length);
