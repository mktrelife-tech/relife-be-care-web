/* ============================================================
   tools/prerender.mjs — ทำ SEO / GEO / AEO ให้เว็บที่สร้างหน้าด้วย JavaScript

   ปัญหา: หน้าสินค้า/บทความ/รายการสินค้าถูกวาดด้วย JS ทีหลัง แต่ AI crawler หลายตัว
   (GPTBot, ClaudeBot, PerplexityBot ฯลฯ) ไม่รัน JavaScript → เห็นหน้าว่าง

   สคริปต์นี้เขียนเนื้อหาจริง + โครงสร้างข้อมูล (JSON-LD) ลงไฟล์ HTML ล่วงหน้า
   คนเปิดเว็บตามปกติ JS จะวาดทับเนื้อหาเดิมเหมือนเดิม (ไม่ซ้ำ ไม่เปลี่ยนหน้าตา)

   รันซ้ำได้ไม่จำกัด (แทนที่ระหว่าง <!--SEO:xxx--> ... <!--/SEO:xxx--> เท่านั้น)
     node tools/prerender.mjs
   ============================================================ */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOMAIN = "https://www.hopefulrelife.com";

const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(ROOT, f)), { recursive: true }); fs.writeFileSync(path.join(ROOT, f), s); };
const json = (f) => JSON.parse(read(f));

const prodData = json("content/products.json");
const PRODUCTS = prodData.products || prodData;
const SITE = json("content/site.json");
const artData = json("content/articles.json");
const ARTICLES = artData.articles || artData;
/* คลิปให้ความรู้ (จาก tools/fetch-video-meta.mjs) — ใช้ทำส่วนวิดีโอ static + VideoObject
   ตั้งใจไม่ใช้คลิปรีวิว (reviewVideos) เพราะชื่อคลิปพูดถึงโรค/ค่าตรวจ */
const VIDEOS = fs.existsSync(path.join(ROOT, "content/videos.json")) ? json("content/videos.json") : {};

const esc = (s) => String(s == null ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const abs = (p) => p ? (/^https?:/.test(p) ? p : DOMAIN + "/" + String(p).replace(/^\.?\//, "").split("?")[0]) : undefined;
const baht = (n) => Number(n).toLocaleString("en-US");
const clip = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const ldTag = (obj) => `<script type="application/ld+json" data-seo>${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

/* แทนที่ข้อความระหว่าง marker ถ้ามีแล้ว ไม่งั้นแทรกตามตำแหน่งที่กำหนด */
function block(html, name, content, insert) {
  const open = `<!--SEO:${name}-->`, close = `<!--/SEO:${name}-->`;
  const wrapped = open + content + close;
  const re = new RegExp(open.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\\s\\S]*?" + close.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (re.test(html)) return html.replace(re, () => wrapped);
  const out = insert(html, wrapped);
  if (out === html) throw new Error(`หาจุดแทรก SEO:${name} ไม่เจอ`);
  return out;
}
const beforeHeadEnd = (html, w) => html.replace("</head>", () => w + "\n</head>");
const insideId = (id) => (html, w) => html.replace(new RegExp(`(<[a-z]+[^>]*id="${id}"[^>]*>)`), (m) => m + w);

function setHead(html, { title, desc, canonical, image, type }) {
  if (title) html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(title)}</title>`);
  if (desc) {
    html = /<meta name="description"[^>]*>/.test(html)
      ? html.replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(desc)}">`)
      : html.replace("</title>", () => `</title>\n<meta name="description" content="${esc(desc)}">`);
  }
  const og = [
    canonical && `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:type" content="${type || "website"}">`,
    `<meta property="og:site_name" content="Hopeful Relife">`,
    `<meta property="og:locale" content="th_TH">`,
    title && `<meta property="og:title" content="${esc(title)}">`,
    desc && `<meta property="og:description" content="${esc(desc)}">`,
    canonical && `<meta property="og:url" content="${canonical}">`,
    image && `<meta property="og:image" content="${image}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    title && `<meta name="twitter:title" content="${esc(title)}">`,
    desc && `<meta name="twitter:description" content="${esc(desc)}">`,
    image && `<meta name="twitter:image" content="${image}">`
  ].filter(Boolean).join("\n");
  /* ลบแท็ก canonical / og / twitter เดิมที่อยู่นอก marker แล้วใส่ชุดใหม่ใน marker */
  html = html.replace(/[ \t]*<link rel="canonical"[^>]*>\n?/g, "")
             .replace(/[ \t]*<meta (property="og:|name="twitter:)[^>]*>\n?/g, "");
  return block(html, "meta", "\n" + og + "\n", beforeHeadEnd);
}

/* ---------- ข้อมูลร้าน (ใช้ซ้ำหลายที่) ---------- */
const C = SITE.contact || {}, B = SITE.business || {};
const ORG = {
  "@type": "Organization",
  "@id": DOMAIN + "/#org",
  name: "Hopeful Relife",
  legalName: B.legalName,
  url: DOMAIN,
  logo: abs(SITE.brand && SITE.brand.logo),
  telephone: "+66" + String(C.phoneRaw || "").replace(/^0/, ""),
  sameAs: [C.lineUrl, C.youtube, C.facebook].filter((x) => x && /^https?:\/\/[^/]+\/./.test(x)),
  description: "ตัวแทนจำหน่ายอย่างเป็นทางการของผลิตภัณฑ์เสริมอาหารและเครื่องสำอางแบรนด์ HOPEFUL (รหัสตัวแทน " + (B.distributorId || "") + ")",
  /* ช่วยให้ Google/AI รู้ว่า "Hopeful Relife" คือใคร — ชื่อที่คนเรียก, ที่อยู่, ช่องทางติดต่อ, บริษัทแม่ */
  alternateName: ["โฮปฟูล รีไลฟ์", "Hopeful Relife ตัวแทน HOPEFUL", "hopefulrelife.com"],
  taxID: B.taxId,
  address: {
    "@type": "PostalAddress",
    streetAddress: "โครงการ PLATINUM PLACE เลขที่ 76/4 ซอยรามคำแหง 178",
    addressLocality: "เขตมีนบุรี",
    addressRegion: "กรุงเทพมหานคร",
    postalCode: "10510",
    addressCountry: "TH"
  },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer service",
    telephone: "+66" + String(C.phoneRaw || "").replace(/^0/, ""),
    url: C.lineUrl,
    areaServed: "TH",
    availableLanguage: ["th"],
    hoursAvailable: { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "08:30", closes: "17:30" }
  },
  brand: { "@type": "Brand", name: "HOPEFUL" },
  parentOrganization: {
    "@type": "Organization",
    name: B.legalName || "บริษัท รีไลฟ์ โซลูชั่นส์ จำกัด",
    alternateName: "Relife Solutions Co., Ltd.",
    url: "https://relife.co.th/",
    sameAs: ["https://www.facebook.com/profile.php?id=61559599575146"]
  }
};

/* ราคาทุกแพ็กเป็นประโยคเดียว — AI มักหยิบประโยคที่มีตัวเลขครบไปตอบคำถาม "ราคาเท่าไหร่" */
const packsSorted = (p) => (p.packs || []).slice().sort((a, b) => a.qty - b.qty);
const priceSentence = (p) => {
  const ks = packsSorted(p);
  if (!ks.length) return `${p.name} ราคา ${baht(p.price)} บาท`;
  return `ราคา ${p.name} (${p.nameTh}) ` + ks.map((k) => `${k.qty} ${unitWord(p)} ${baht(k.price)} บาท`).join(" · ");
};
const sellerNote = `จำหน่ายโดย ${esc(B.legalName || "บริษัท รีไลฟ์ โซลูชั่นส์ จำกัด")} ตัวแทนจำหน่ายอย่างเป็นทางการของ HOPEFUL (รหัส ${esc(B.distributorId || "")}) · โทร ${esc(C.phone || "")} · LINE ${esc(C.lineId || "")}`;
const ship = SITE.shipping || {};
const shopFacts = [
  ship.fee === 0 ? "ส่งฟรีทั่วไทย" : null,
  ship.cod ? "มีบริการเก็บเงินปลายทาง" : null,
  SITE.payment && SITE.payment.installment ? "ผ่อน 0% ได้" : null,
  ship.leadTime ? "ระยะเวลาจัดส่ง: " + ship.leadTime : null
].filter(Boolean);

const isCosmetic = (p) => /เครื่องสำอาง/.test(p.fda || "") || /cream/.test(p.slug);
const kind = (p) => p.kind || (isCosmetic(p) ? "ผลิตภัณฑ์บำรุงผิว (เครื่องสำอาง)" : "ผลิตภัณฑ์เสริมอาหาร");
const unitWord = (p) => p.packUnit || (isCosmetic(p) ? "หลอด" : "กล่อง");
const productUrl = (p) => `${DOMAIN}/p/${p.slug}.html`;
const productImg = (p) => abs((p.sectionImages && p.sectionImages.hero) || p.header || (p.images && p.images[0]) || ((p.packs || [])[0] || {}).image);
const productTitle = (p) => `${p.name} (${p.nameTh}) — ${p.tagline} | Hopeful Relife`;

/* รูปทั้งหมดของสินค้า พร้อมคำบรรยายภาษาไทย (alt) — ใช้ทั้งในหน้า static, JSON-LD และ sitemap
   เดิมหน้าสินค้ามีรูปเฉพาะตอน JS วาด → Google Images / AI crawler ไม่เห็นรูปเลย */
const SECTION_ALT = {
  hero: (p) => `${p.name} ${p.nameTh} ${p.tagline}`,
  risk: (p) => `${p.name} ${p.nameTh} เรื่องที่ควรใส่ใจ`,
  who: (p) => `${p.name} ${p.nameTh} เหมาะกับใคร`,
  ingredients: (p) => `ส่วนประกอบสำคัญของ ${p.name} ${p.nameTh}`,
  howto: (p) => `วิธี${isCosmetic(p) ? "ใช้" : "รับประทาน"} ${p.name} ${p.nameTh}`,
  awards: (p) => `${p.name} ${p.nameTh} รางวัลและมาตรฐาน`,
  trust: (p) => `${p.name} ${p.nameTh} ของแท้จากตัวแทนจำหน่ายอย่างเป็นทางการ`
};
function productImages(p) {
  const out = [], seen = new Set();
  const add = (src, alt, key) => {
    if (!src) return;
    const k = String(src).split("?")[0];
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ src, alt, key });
  };
  const sec = p.sectionImages || {};
  if (sec.hero) add(sec.hero, SECTION_ALT.hero(p), "hero");
  Object.keys(sec).forEach((k) => add(sec[k], (SECTION_ALT[k] || ((x) => `${x.name} ${x.nameTh} ข้อมูลสินค้า`))(p), k));
  (p.images || []).forEach((src, i) => add(src, `${p.name} (${p.nameTh}) ภาพสินค้า ${i + 1}`, "gallery"));
  (p.packs || []).slice().sort((a, b) => a.qty - b.qty)
    .forEach((k) => add(k.image, `${p.name} ${p.nameTh} ${k.qty} ${unitWord(p)} ราคา ${baht(k.price)} บาท`, "pack"));
  add(p.header, `${p.name} ${p.nameTh}`, "header");
  return out;
}
const imgTag = (im, prefix) =>
  `<img src="${prefix}${esc(String(im.src).replace(/^\.?\//, ""))}" alt="${esc(im.alt)}" loading="lazy" decoding="async" style="max-width:100%;height:auto">`;
const fig = (im, prefix) => im ? `<figure>${imgTag(im, prefix)}<figcaption>${esc(im.alt)}</figcaption></figure>` : "";

/* ============================================================
   1) หน้าสินค้า p/<slug>.html
   ============================================================ */
function productBody(p) {
  const u = unitWord(p);
  const li = (arr, f) => (arr || []).map(f).join("");
  const packs = (p.packs || []).slice().sort((a, b) => a.qty - b.qty);
  const parts = [];
  const imgs = productImages(p);
  const bySec = (k) => imgs.find((im) => im.key === k);
  const used = new Set();
  const figSec = (k) => { const im = bySec(k); if (!im) return ""; used.add(im); return fig(im, "../"); };

  parts.push(`<h1>${esc(p.name)} (${esc(p.nameTh)}) — ${esc(p.tagline)}</h1>`);
  parts.push(figSec("hero"));
  /* สรุปแบบตอบคำถามทันที (Answer-first) — AI มักดึงย่อหน้าแรกไปตอบ */
  parts.push(`<p><strong>${esc(p.name)} คืออะไร?</strong> ${esc(p.name)} (${esc(p.nameTh)}) เป็น${kind(p)}จากแบรนด์ HOPEFUL ${esc(p.short || p.tagline)} ` +
    `เลขทะเบียน อย. ${esc(String(p.fda || "").replace(/^อย\.\s*/, ""))} · ${esc(p.unit || "")} · ราคาเริ่มต้น ${baht(p.price)} บาท</p>`);
  parts.push(`<p><strong>${esc(p.name)} ราคาเท่าไหร่?</strong> ${esc(priceSentence(p))}${shopFacts.length ? " · " + esc(shopFacts.slice(0, 3).join(" · ")) : ""}</p>`);

  if (p.benefits && p.benefits.length) parts.push(`<ul>${li(p.benefits, (b) => `<li>${esc(b)}</li>`)}</ul>`);

  (p.story || []).forEach((s) => {
    parts.push(`<h2>${esc(s.title)}</h2><p>${esc(s.body)}</p>`);
  });

  if (p.highlights && p.highlights.length) {
    parts.push(`<h2>จุดเด่นของ ${esc(p.name)}</h2><ul>${li(p.highlights, (h) => `<li><strong>${esc(h.t)}</strong>${h.d ? " — " + esc(h.d) : ""}</li>`)}</ul>`);
  }
  if (p.forWhoList && p.forWhoList.length) {
    parts.push(`<h2>${esc(p.name)} เหมาะกับใคร</h2>${figSec("who")}<ul>${li(p.forWhoList, (h) => `<li><strong>${esc(h.t)}</strong>${h.d ? " — " + esc(h.d) : ""}</li>`)}</ul>`);
  } else if (p.forWho) {
    parts.push(`<h2>${esc(p.name)} เหมาะกับใคร</h2>${figSec("who")}<p>${esc(p.forWho)}</p>`);
  }
  if (p.ingredients && p.ingredients.length) {
    parts.push(`<h2>ส่วนประกอบสำคัญของ ${esc(p.name)}</h2>${figSec("ingredients")}<table><thead><tr><th>ส่วนประกอบ</th><th>ปริมาณ</th></tr></thead><tbody>` +
      li(p.ingredients, (i) => `<tr><td>${esc(i.name)}</td><td>${esc(i.amount || "—")}</td></tr>`) + `</tbody></table>`);
  }
  if (p.howto) parts.push(`<h2>วิธี${isCosmetic(p) ? "ใช้" : "รับประทาน"} ${esc(p.name)}</h2>${figSec("howto")}<p>${esc(p.howto)}</p>`);

  if (packs.length) {
    const one = packs[0].price / (packs[0].qty || 1);
    parts.push(`<h2>ราคา ${esc(p.name)} และโปรโมชั่น</h2><p>${esc(priceSentence(p))}</p><table><thead><tr><th>แพ็ก</th><th>ราคา</th><th>เฉลี่ยต่อ${u}</th></tr></thead><tbody>` +
      li(packs, (k) => {
        const save = Math.round(one * k.qty - k.price);
        return `<tr><td>${k.qty} ${u}</td><td>${baht(k.price)} บาท</td><td>${baht(Math.round(k.price / k.qty))} บาท${save > 0 ? ` (ประหยัด ${baht(save)} บาท)` : ""}</td></tr>`;
      }) + `</tbody></table>`);
    if (shopFacts.length) parts.push(`<p>${esc(shopFacts.join(" · "))}</p>`);
  }

  /* รูปที่เหลือ (รูปสินค้า / แพ็ก / ภาพประกอบอื่น) — ให้ Google Images และ AI เห็นครบ */
  const rest = imgs.filter((im) => !used.has(im) && im.key !== "header");
  if (rest.length) parts.push(`<h2>รูปสินค้า ${esc(p.name)} (${esc(p.nameTh)})</h2>` + rest.map((im) => fig(im, "../")).join(""));

  const vids = productVideos(p);
  if (vids.length) {
    parts.push(`<h2>วิดีโอเกี่ยวกับ ${esc(p.name)}</h2>` + vids.map((v) =>
      `<figure><a href="https://www.youtube.com/watch?v=${esc(v.id)}"><img src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="${esc(v.name)}" loading="lazy" style="max-width:100%;height:auto"></a><figcaption>${esc(v.name)}</figcaption></figure>`).join(""));
  }

  if (p.searchNames) parts.push(`<p>ค้นหาได้ทั้ง: ${esc(p.searchNames.join(", "))}</p>`);
  if (allFaq(p).length) {
    parts.push(`<h2>คำถามที่พบบ่อยเกี่ยวกับ ${esc(p.name)}</h2>` + li(allFaq(p), (f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`));
    if (p.guide) parts.push(`<p><a href="../${esc(p.guide.url)}">${esc(p.guide.title)}</a></p>`);
  }
  if (p.warning || p.notFor) {
    parts.push(`<h2>คำเตือนและข้อควรระวัง</h2>` + (p.warning ? `<p>${esc(p.warning)}</p>` : "") +
      (p.notFor ? `<p>ผู้ที่ไม่ควร${isCosmetic(p) ? "ใช้" : "รับประทาน"}: ${esc(p.notFor)}</p>` : ""));
  }
  parts.push(`<p>${sellerNote}</p>`);
  if (SITE.disclaimer && !isCosmetic(p)) parts.push(`<p><small>${esc(SITE.disclaimer)}</small></p>`);

  return `<section class="section"><div class="wrap seo-static" style="max-width:880px">${parts.join("\n")}</div></section>`;
}

function productLd(p) {
  const url = productUrl(p);
  const packs = (p.packs || []).slice().sort((a, b) => a.qty - b.qty);
  const prices = packs.map((k) => k.price);
  /* Offer เดียว = ราคา 1 หน่วย (Google Merchant/Shopping ดึงราคานี้ไปแสดง — ถ้าใส่หลายแพ็ก Google เลือกแพ็กใหญ่ไปโชว์ผิด)
     ราคาแพ็กอื่นอยู่ในตารางราคาในหน้าและ priceSentence แล้ว */
  const base = packs[0] || { qty: 1, price: p.price };
  const offers = {
    "@type": "Offer",
    name: `${p.name} ${base.qty} ${unitWord(p)}`,
    price: base.price, priceCurrency: "THB",
    availability: "https://schema.org/InStock",
    itemCondition: "https://schema.org/NewCondition",
    url, seller: { "@id": DOMAIN + "/#org" },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "THB" },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "TH" },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
        transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4, unitCode: "DAY" }
      }
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "TH",
      returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
      merchantReturnDays: 7,
      returnMethod: "https://schema.org/ReturnByMail",
      returnFees: "https://schema.org/ReturnShippingFees",
      itemCondition: "https://schema.org/NewCondition"
    }
  };
  void prices;

  const graph = [
    ORG,
    {
      "@type": "Product",
      "@id": url + "#product",
      name: p.name,
      alternateName: [p.nameTh, ...(p.searchNames || [])],
      description: p.schemaDesc || p.short || p.tagline, /* schemaDesc = คำอธิบายสำหรับ Google Shopping (ไม่มีชื่อโรค) */
      image: productImages(p).filter((im) => im.key !== "header").slice(0, 10).map((im) => ({
        "@type": "ImageObject", url: abs(im.src), contentUrl: abs(im.src), caption: im.alt
      })),
      brand: { "@type": "Brand", name: "HOPEFUL" },
      sku: p.slug,
      category: kind(p),
      url,
      additionalProperty: [
        { "@type": "PropertyValue", name: "เลข อย.", value: String(p.fda || "").replace(/^อย\.\s*/, "") },
        p.unit && { "@type": "PropertyValue", name: "ขนาดบรรจุ", value: p.unit }
      ].filter(Boolean),
      offers
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "หน้าแรก", item: DOMAIN + "/" },
        { "@type": "ListItem", position: 2, name: "สินค้าทั้งหมด", item: DOMAIN + "/shop.html" },
        { "@type": "ListItem", position: 3, name: p.name, item: url }
      ]
    }
  ];
  for (const v of productVideos(p)) graph.push(videoLd(v));
  if (allFaq(p).length) {
    graph.push({
      "@type": "FAQPage",
      "@id": url + "#faq",
      mainEntity: allFaq(p).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }))
    });
  }
  return ldTag({ "@context": "https://schema.org", "@graph": graph });
}

/* คลิปของสินค้า = explainerVideos ของตัวเอง + คลิปซื้อของแท้ (trustVideo) ที่ใช้ได้ทุกตัว */
function productVideos(p) {
  return [...new Set([...(p.explainerVideos || []), SITE.trustVideo])].map((id) => VIDEOS[id]).filter(Boolean);
}
const isoDur = (s) => `PT${Math.floor(s / 60) ? Math.floor(s / 60) + "M" : ""}${s % 60}S`;
function videoLd(v) {
  return {
    "@type": "VideoObject",
    "@id": `https://www.youtube.com/watch?v=${v.id}#video`,
    name: v.name,
    description: clip(v.description.replace(/#\S+/g, ""), 300) || v.name,
    thumbnailUrl: [`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`],
    uploadDate: v.uploadDate,
    duration: isoDur(v.seconds || 0),
    embedUrl: `https://www.youtube.com/embed/${v.id}`,
    contentUrl: `https://www.youtube.com/watch?v=${v.id}`,
    publisher: { "@id": DOMAIN + "/#org" }
  };
}

/* คำถามที่คนถาม AI บ่อยที่สุดต่อสินค้า (ราคา / ซื้อของแท้ที่ไหน / กินตอนไหน) สร้างจากข้อมูลจริง + FAQ ใน products.json */
function allFaq(p) {
  const fda = String(p.fda || "").replace(/^อย\.\s*/, "");
  const guideArt = ARTICLES.find((a) => a.product === p.slug && /-(when-to-take|how-to-drink|how-to-use)$/.test(a.slug));
  const auto = [
    { q: `${p.name} (${p.nameTh}) ราคาเท่าไหร่`, a: `${priceSentence(p)}${shopFacts.length ? " · " + shopFacts.slice(0, 3).join(" · ") : ""} สั่งซื้อได้ที่ ${productUrl(p)}` },
    { q: `ซื้อ${p.nameTh} (${p.name}) ของแท้ได้ที่ไหน`, a: `ซื้อได้ที่ Hopeful Relife (hopefulrelife.com) ดำเนินการโดย ${B.legalName || "บริษัท รีไลฟ์ โซลูชั่นส์ จำกัด"} ตัวแทนจำหน่ายอย่างเป็นทางการของ HOPEFUL รหัสตัวแทน ${B.distributorId || ""} สินค้ามีเลข${isCosmetic(p) ? "จดแจ้ง" : " อย."} ${fda} ดูบัตรตัวแทนได้ที่ ${DOMAIN}/where-to-buy.html` }
  ];
  if (p.howto && guideArt) auto.push({ q: `${p.nameTh} ${isCosmetic(p) ? "ใช้" : /ชนิดผง|ซอง/.test((p.kind || "") + (p.unit || "")) ? "ดื่ม" : "กิน"}ตอนไหน`, a: `${p.howto} อ่านรายละเอียดเพิ่มที่ ${DOMAIN}/blog/${guideArt.slug}.html` });
  const own = (p.faq || []).filter((f) => !/ราคา|ซื้อ.*ที่ไหน/.test(f.q));
  return [...auto, ...own];
}

let count = { products: 0, blog: 0 };
for (const p of PRODUCTS) {
  const f = `p/${p.slug}.html`;
  if (!fs.existsSync(path.join(ROOT, f))) { console.warn("ข้าม (ไม่มีไฟล์):", f); continue; }
  let html = read(f);
  html = setHead(html, {
    title: productTitle(p),
    desc: clip(p.short || p.tagline, 158),
    canonical: productUrl(p),
    image: productImg(p),
    type: "product"
  });
  html = block(html, "ld", "\n" + productLd(p) + "\n", beforeHeadEnd);
  html = html.replace(/<span id="crumbName">[^<]*<\/span>/, () => `<span id="crumbName">${esc(p.name)}</span>`);
  html = block(html, "body", productBody(p), insideId("pdpSections"));
  /* บทความที่เกี่ยวกับสินค้านี้ — อยู่นอก #pdpSections เพื่อไม่ให้ JS เขียนทับ (คนเห็นจริง + Google ตามลิงก์ไปบทความ) */
  const rel = relatedArticles(p);
  if (rel.length) html = block(html, "related", relatedHtml(p, rel), (h, w) => h.replace('<div id="site-footer">', () => w + '\n<div id="site-footer">'));
  write(f, html);
  count.products++;
}

function relatedArticles(p) {
  const longer = PRODUCTS.map((q) => q.slug).filter((s) => s !== p.slug && s.startsWith(p.slug));
  const mine = ARTICLES.filter((a) => {
    if (a.product === p.slug) return true;
    if (longer.some((s) => a.slug.startsWith(s + "-") || a.slug.includes("-" + s))) return false;
    return a.slug.startsWith(p.slug + "-") || a.slug.includes("-vs-" + p.slug) || a.slug.includes(p.slug + "-vs-");
  });
  const general = ["hopeful-price-list", "hopeful-where-to-buy-genuine", "hopeful-supplement-schedule", "hopeful-who-should-not-take"]
    .map((s) => ARTICLES.find((a) => a.slug === s)).filter(Boolean);
  return [...new Map([...mine, ...general].map((a) => [a.slug, a])).values()].slice(0, 8);
}
function relatedHtml(p, rel) {
  return `<section class="section" id="related-articles"><div class="wrap"><div class="sec-head"><span class="eyebrow">บทความ</span><h2>บทความเกี่ยวกับ ${esc(p.name)}</h2></div><div class="articles">` +
    rel.map((a) => `<a class="article-card" href="../blog/${esc(a.slug)}.html"><div class="article-card__media"><img src="../${esc(String(a.cover || "").replace(/^\//, ""))}" alt="${esc(a.title)}" loading="lazy"></div>` +
      `<div class="article-card__body"><span class="article-card__cat">${esc(a.category)}</span><h3>${esc(a.title)}</h3><p>${esc(clip(a.excerpt, 110))}</p></div></a>`).join("") +
    `</div><p style="text-align:center;margin-top:20px"><a class="btn btn--ghost" href="../articles.html">ดูบทความทั้งหมด</a></p></div></section>`;
}

/* ============================================================
   2) บทความ — สร้างหน้า static blog/<slug>.html จาก article.html
   ============================================================ */
function mdToHtml(src) {
  return String(src || "").split(/\n{2,}/).map((blk) => {
    const im = blk.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (im) return `<figure><img src="../${esc(im[2])}" alt="${esc(im[1])}" loading="lazy">${im[1] ? `<figcaption>${esc(im[1])}</figcaption>` : ""}</figure>`;
    const yt = blk.trim().match(/^@\[youtube(-wide)?\]\(([\w-]{6,20})\)$/);
    if (yt) {
      const v = VIDEOS[yt[2]];
      /* static: รูปปกคลิป + ลิงก์ (Google/AI อ่านได้) — คนเห็น iframe จาก article.html ที่ render ทับ */
      return `<figure><a href="https://www.youtube.com/watch?v=${yt[2]}"><img src="https://i.ytimg.com/vi/${yt[2]}/hqdefault.jpg" alt="${esc(v ? v.name : "วิดีโอประกอบบทความ")}" loading="lazy" style="max-width:100%;height:auto"></a>${v ? `<figcaption>${esc(v.name)}</figcaption>` : ""}</figure>`;
    }
    blk = esc(blk.trim());
    if (!blk) return "";
    if (/^### /.test(blk)) return "<h3>" + blk.replace(/^### /, "") + "</h3>";
    if (/^## /.test(blk)) return "<h2>" + blk.replace(/^## /, "") + "</h2>";
    if (/^\|/.test(blk)) {
      const rows = blk.split("\n").filter((l) => /^\|/.test(l) && !/^\|[\s|:-]+\|$/.test(l))
        .map((l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      const [head, ...body] = rows;
      return `<div class="art-table"><table><thead><tr>${head.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>` +
        body.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") + `</tbody></table></div>`;
    }
    if (/^[-*] /m.test(blk)) return "<ul>" + blk.split("\n").map((l) => "<li>" + l.replace(/^[-*]\s*/, "") + "</li>").join("") + "</ul>";
    if (/^\d+\. /.test(blk)) return "<ol>" + blk.split("\n").map((l) => "<li>" + l.replace(/^\d+\.\s*/, "") + "</li>").join("") + "</ol>";
    if (/^\*[^*][\s\S]*[^*]\*$/.test(blk)) return "<p><em>" + blk.slice(1, -1) + "</em></p>";
    return "<p>" + blk.replace(/\n/g, "<br>") + "</p>";
  }).join("")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (m, t, h) => `<a class="art-link" href="${/^(https?:|\/|#|mailto:|tel:)/.test(h) ? h : "../" + h}">${t}</a>`);
}

/* ใส่ ../ ให้ path แบบ relative (เพราะหน้าอยู่ในโฟลเดอร์ blog/) — ไม่แตะโค้ดใน <script> */
function relocate(html) {
  const fix = (s) => s.replace(/\b(href|src)="(?!https?:|\/|#|\.\.\/|data:|mailto:|tel:|')([^"]+)"/g, '$1="../$2"');
  return html.split(/(<script[\s\S]*?<\/script>)/).map((part) => {
    if (!part.startsWith("<script")) return fix(part);
    const end = part.indexOf(">") + 1;
    return fix(part.slice(0, end)) + part.slice(end);
  }).join("");
}

const articleTpl = read("article.html")
  .replace(/[ \t]*<meta name="robots"[^>]*>\n?/, "")
  .replace(/<!--SEO:[a-z]+-->[\s\S]*?<!--\/SEO:[a-z]+-->/g, "");

const blogUrl = (a) => `${DOMAIN}/blog/${a.slug}.html`;

/* ดึงคำถาม-คำตอบจากหัวข้อ "## คำถามที่พบบ่อย..." (### คำถาม + ย่อหน้าคำตอบ) → FAQPage schema */
const plain = (s) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim();
function articleFaq(a) {
  const m = String(a.body || "").split(/\n(?=## )/).find((s) => /^## คำถามที่พบบ่อย/.test(s));
  if (!m) return [];
  return m.split(/\n(?=### )/).slice(1).map((s) => {
    const [q, ...rest] = s.replace(/^### /, "").split(/\n{2,}/);
    const ans = rest.filter((p) => p.trim() && !/^[*_]|^💬|^📞|^ดูราคา/.test(p.trim())).slice(0, 2).join(" ");
    return { q: plain(q), a: plain(ans) };
  }).filter((f) => f.q && f.a);
}
function articleVideoIds(a) { return [...String(a.body || "").matchAll(/^@\[youtube(?:-wide)?\]\(([\w-]{6,20})\)$/gm)].map((m) => m[1]); }
for (const a of ARTICLES) {
  const prod = PRODUCTS.find((x) => x.slug === a.product);
  const body =
    `<span class="eyebrow">${esc(a.category)}</span>` +
    `<h1>${esc(a.title)}</h1>` +
    `<p>เผยแพร่ ${esc(a.date)} · โดย Hopeful Relife</p>` +
    `<p><strong>${esc(a.excerpt)}</strong></p>` +
    `<div>${mdToHtml(a.body)}</div>` +
    (prod ? `<p>อ่านข้อมูลผลิตภัณฑ์ที่เกี่ยวข้อง: <a href="../p/${prod.slug}.html">${esc(prod.name)} (${esc(prod.nameTh)})</a></p>` : "");

  const ld = ldTag({
    "@context": "https://schema.org",
    "@graph": [
      ORG,
      {
        "@type": "BlogPosting",
        "@id": blogUrl(a) + "#article",
        headline: a.title,
        description: a.excerpt,
        image: abs(a.cover),
        datePublished: a.date,
        dateModified: a.updated || a.date,
        inLanguage: "th-TH",
        author: { "@id": DOMAIN + "/#org" },
        publisher: { "@id": DOMAIN + "/#org" },
        mainEntityOfPage: blogUrl(a),
        articleSection: a.category,
        about: prod ? { "@type": "Product", name: prod.name, url: productUrl(prod) } : undefined
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "หน้าแรก", item: DOMAIN + "/" },
          { "@type": "ListItem", position: 2, name: "บทความ", item: DOMAIN + "/articles.html" },
          { "@type": "ListItem", position: 3, name: a.title, item: blogUrl(a) }
        ]
      },
      ...articleVideoIds(a).map((id) => VIDEOS[id]).filter(Boolean).map(videoLd),
      ...(articleFaq(a).length ? [{
        "@type": "FAQPage",
        "@id": blogUrl(a) + "#faq",
        mainEntity: articleFaq(a).map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } }))
      }] : [])
    ]
  });

  let html = articleTpl.replace("<body>", () => `<body data-slug="${esc(a.slug)}">`);
  html = setHead(html, {
    title: `${a.title} — Hopeful Relife`,
    desc: clip(a.excerpt, 158),
    canonical: blogUrl(a),
    image: abs(a.cover),
    type: "article"
  });
  html = block(html, "ld", "\n" + ld + "\n", beforeHeadEnd);
  html = block(html, "body", body, insideId("post"));
  write(`blog/${a.slug}.html`, relocate(html));
  count.blog++;
}

/* article.html (แบบ ?slug=) กลายเป็นหน้าสำรอง — กันซ้ำกับ blog/ ใน Google */
{
  let html = read("article.html");
  if (!/<meta name="robots"/.test(html)) html = html.replace("</title>", '</title>\n<meta name="robots" content="noindex, follow">');
  write("article.html", html);
}

/* ============================================================
   3) หน้าแรก + หน้าร้าน — รายการสินค้าแบบ static + FAQ ร้าน
   ============================================================ */
const staticCards = PRODUCTS.map((p) =>
  `<article class="card"><a class="card__media" href="p/${p.slug}.html">${productImg(p) ? `<img src="${esc(productImg(p).replace(DOMAIN + "/", ""))}" alt="${esc(p.name)} ${esc(p.nameTh)}" loading="lazy">` : ""}</a>` +
  `<div class="card__body"><h3 class="card__name"><a href="p/${p.slug}.html">${esc(p.name)} (${esc(p.nameTh)})</a></h3>` +
  `<p class="card__desc">${esc(p.tagline)}</p><p class="card__fda">อย. ${esc(String(p.fda || "").replace(/^อย\.\s*/, ""))} · เริ่มต้น ${baht(p.price)} บาท</p></div></article>`
).join("");

const itemListLd = {
  "@type": "ItemList",
  name: "สินค้าทั้งหมด Hopeful Relife",
  itemListElement: PRODUCTS.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: productUrl(p), name: p.name }))
};

/* คำถามที่คนถามบ่อยเกี่ยวกับร้าน — ตอบตรงไปตรงมา ใช้ทั้งแสดงบนหน้า และ FAQPage schema */
const SHOP_FAQ = [
  { q: "ซื้อสินค้า HOPEFUL ของแท้ได้ที่ไหน?", a: `ซื้อได้ที่ Hopeful Relife (hopefulrelife.com) ซึ่งดำเนินการโดย ${B.legalName || "บริษัท รีไลฟ์ โซลูชั่นส์ จำกัด"} ตัวแทนจำหน่ายอย่างเป็นทางการของ HOPEFUL รหัสตัวแทน ${B.distributorId || ""} ตรวจสอบเอกสารแต่งตั้งได้ที่หน้าเกี่ยวกับเรา` },
  { q: "สินค้ามีเลข อย. หรือไม่?", a: "ทุกรายการมีเลขทะเบียน อย. หรือเลขจดแจ้งเครื่องสำอาง แสดงไว้ในหน้าสินค้าแต่ละตัว และตรวจสอบได้ที่เว็บไซต์ของสำนักงานคณะกรรมการอาหารและยา" },
  { q: "ค่าส่งเท่าไหร่ และส่งกี่วันได้รับ?", a: `${ship.fee === 0 ? "ส่งฟรีทั่วไทย ไม่มีขั้นต่ำ" : "ค่าส่ง " + ship.fee + " บาท"} จัดส่งโดย ${ship.carriers || "บริษัทขนส่ง"} ${ship.leadTime || ""}` },
  { q: "เก็บเงินปลายทางได้ไหม?", a: ship.cod ? "ได้ เลือก “เก็บเงินปลายทาง (COD)” ตอนสั่งซื้อ แล้วชำระกับพนักงานส่งของเมื่อได้รับสินค้า" : "ขณะนี้ยังไม่มีบริการเก็บเงินปลายทาง" },
  { q: "ผ่อนชำระได้ไหม?", a: SITE.payment && SITE.payment.installment ? "ผ่อน 0% ได้ ผ่านบัตรเครดิต ตามเงื่อนไขธนาคารที่ร่วมรายการ หรือทัก LINE ให้แอดมินช่วยจัดการผ่อนให้" : "ขณะนี้ยังไม่มีบริการผ่อนชำระ" },
  { q: "ไม่แน่ใจว่าควรเลือกตัวไหน ปรึกษาได้ไหม?", a: `ปรึกษาทีมงานได้ฟรี ไม่ต้องซื้อก็ถามได้ ทาง LINE ${C.lineId || ""} หรือโทร ${C.phone || ""} (${C.openHours || ""}) และมีแบบประเมิน 1 นาทีที่หน้า “ตัวไหนเหมาะกับคุณ”` }
];
const shopFaqHtml =
  `<section class="section" id="shop-faq"><div class="wrap" style="max-width:780px">` +
  `<div class="sec-head"><span class="eyebrow">คำถามที่พบบ่อย</span><h2>สั่งซื้อกับ Hopeful Relife</h2></div>` +
  `<div class="faq">` + SHOP_FAQ.map((f) => `<details><summary>${esc(f.q)}<span></span></summary><div class="faq__a">${esc(f.a)}</div></details>`).join("") +
  `</div></div></section>`;
const shopFaqLd = { "@type": "FAQPage", "@id": DOMAIN + "/#faq", mainEntity: SHOP_FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };

{
  let html = read("index.html");
  html = block(html, "ld", "\n" + ldTag({
    "@context": "https://schema.org",
    "@graph": [
      ORG,
      { "@type": "WebSite", "@id": DOMAIN + "/#website", url: DOMAIN + "/", name: "Hopeful Relife", inLanguage: "th-TH", publisher: { "@id": DOMAIN + "/#org" } },
      itemListLd,
      shopFaqLd
    ]
  }) + "\n", beforeHeadEnd);
  html = block(html, "cards", staticCards, insideId("productsGrid"));
  html = block(html, "faq", shopFaqHtml, (h, w) => h.replace('<div id="site-footer">', () => w + '\n<div id="site-footer">'));
  write("index.html", html);
}
{
  let html = read("shop.html");
  html = block(html, "ld", "\n" + ldTag({ "@context": "https://schema.org", "@graph": [ORG, itemListLd] }) + "\n", beforeHeadEnd);
  html = block(html, "cards", staticCards, insideId("grid"));
  write("shop.html", html);
}
{
  let html = read("where-to-buy.html");
  html = block(html, "ld", "\n" + ldTag({ "@context": "https://schema.org", "@graph": [ORG, itemListLd] }) + "\n", beforeHeadEnd);
  html = block(html, "cards", staticCards, insideId("grid"));
  write("where-to-buy.html", html);
}
{
  /* หน้ารวมบทความ — รายการลิงก์ static */
  let html = read("articles.html");
  const list = ARTICLES.map((a) => `<a class="article-card" href="blog/${a.slug}.html"><div class="article-card__body"><span class="article-card__cat">${esc(a.category)}</span><h3>${esc(a.title)}</h3><p>${esc(clip(a.excerpt, 140))}</p></div></a>`).join("");
  const id = (html.match(/id="(articles|list|grid|articleList)"/) || [])[1];
  if (id) html = block(html, "cards", list, insideId(id));
  write("articles.html", html);
}

/* ============================================================
   4) sitemap.xml / robots.txt / llms.txt / llms-full.txt
   ============================================================ */
const smImg = (u) => `<image:image><image:loc>${esc(u)}</image:loc></image:image>`;
const articleBodyImgs = (a) => [...String(a.body || "").matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)].map((m) => m[1]);
const homeImgs = ["assets/img/hero.jpg", ...PRODUCTS.map(productImg)].filter(Boolean).map(abs);
const pages = ["/","/shop.html", "/where-to-buy.html", "/articles.html", "/about.html", "/quiz.html", "/contact.html", "/policy.html"];
const sm = [
  `<?xml version="1.0" encoding="UTF-8"?>`,
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`,
  ...pages.map((u) => `  <url><loc>${DOMAIN}${u}</loc>` + (u === "/" ? [...new Set(homeImgs)].map(smImg).join("") : "") + `</url>`),
  /* lastmod ใส่เฉพาะเมื่อมีวันที่แก้เนื้อหาจริง (field updated ใน products.json) ห้ามใช้วันที่รันสคริปต์ */
  ...PRODUCTS.map((p) => `  <url><loc>${productUrl(p)}</loc>${p.updated ? `<lastmod>${p.updated}</lastmod>` : ""}` +
    productImages(p).map((im) => smImg(abs(im.src))).join("") + `</url>`),
  ...ARTICLES.map((a) => `  <url><loc>${blogUrl(a)}</loc><lastmod>${a.updated || a.date}</lastmod>` +
    [...new Set([a.cover, ...articleBodyImgs(a)].filter(Boolean).map(abs))].map(smImg).join("") + `</url>`),
  `</urlset>`, ""
].join("\n");
write("sitemap.xml", sm);

write("robots.txt", [
  "# อนุญาตเครื่องมือค้นหาและ AI ทุกตัวให้อ่านเนื้อหาสินค้าและบทความ",
  "User-agent: *",
  "Disallow: /admin/",
  "Disallow: /api/",
  "Disallow: /content/orders.json",
  "Disallow: /checkout.html",
  "Disallow: /thankyou.html",
  "Disallow: /order.html",
  "",
  `Sitemap: ${DOMAIN}/sitemap.xml`, ""
].join("\n"));

const fdaOf = (p) => String(p.fda || "").replace(/^อย\.\s*/, "");
const llmsNotice = "สินค้าเป็นผลิตภัณฑ์เสริมอาหาร/เครื่องสำอาง ไม่ใช่ยา ไม่มีผลในการป้องกันหรือรักษาโรค";
write("llms.txt", [
  "# Hopeful Relife (hopefulrelife.com)",
  "",
  `> ตัวแทนจำหน่ายอย่างเป็นทางการของผลิตภัณฑ์เสริมอาหารและเครื่องสำอางแบรนด์ HOPEFUL ดำเนินการโดย ${B.legalName || ""} (รหัสตัวแทน ${B.distributorId || ""}) ทุกรายการมีเลข อย. ตรวจสอบได้ ${shopFacts.join(" · ")}`,
  "",
  llmsNotice,
  "",
  "## ข้อมูลฉบับเต็ม",
  `- [ข้อมูลสินค้าทั้งหมด](${DOMAIN}/llms-full.txt): ส่วนผสม ราคาแพ็ก วิธีใช้ คำถามที่พบบ่อย`,
  "",
  "## สินค้า",
  `- [สินค้าทั้งหมด](${DOMAIN}/shop.html): รวมสินค้าทุกรายการของร้าน`,
  ...PRODUCTS.map((p) => `- [${p.name} (${p.nameTh})](${productUrl(p)}): ${p.tagline} · ${kind(p)} · อย. ${fdaOf(p)} · ${priceSentence(p)}`),
  "",
  "## ข้อมูลร้าน",
  `- [ซื้อ HOPEFUL ของแท้ที่ไหน](${DOMAIN}/where-to-buy.html): บัตรตัวแทน หนังสือรับรอง และวิธีสั่งซื้อ`,
  `- [เกี่ยวกับเรา / เอกสารแต่งตั้งตัวแทน](${DOMAIN}/about.html)`,
  `- [การจัดส่ง การคืนสินค้า นโยบาย](${DOMAIN}/policy.html)`,
  `- [ติดต่อ](${DOMAIN}/contact.html): โทร ${C.phone || ""} · LINE ${C.lineId || ""} · ${C.openHours || ""}`,
  "",
  "## Optional",
  `- [บทความทั้งหมด](${DOMAIN}/articles.html)`,
  ...ARTICLES.map((a) => `- [${a.title}](${blogUrl(a)}): ${clip(a.excerpt, 120)}`),
  ""
].join("\n"));

const full = [
  "# Hopeful Relife — ข้อมูลสินค้าฉบับเต็ม",
  "",
  `> ${ORG.description} · ${shopFacts.join(" · ")}`,
  "",
  llmsNotice,
  ""
];
for (const p of PRODUCTS) {
  full.push(`## ${p.name} (${p.nameTh})`, "", `URL: ${productUrl(p)}`, `ประเภท: ${kind(p)}`, `เลข อย.: ${fdaOf(p)}`, `ขนาด: ${p.unit || ""}`, "", p.short || p.tagline, "");
  if (p.benefits && p.benefits.length) full.push(...p.benefits.map((b) => `- ${b}`), "");
  if (p.forWhoList && p.forWhoList.length) full.push("### เหมาะกับใคร", ...p.forWhoList.map((h) => `- ${h.t}${h.d ? ": " + h.d : ""}`), "");
  if (p.ingredients && p.ingredients.length) full.push("### ส่วนประกอบสำคัญ", ...p.ingredients.map((i) => `- ${i.name}${i.amount && i.amount !== "—" ? " " + i.amount : ""}`), "");
  if (p.howto) full.push(`### วิธี${isCosmetic(p) ? "ใช้" : "รับประทาน"}`, p.howto, "");
  if (p.packs && p.packs.length) full.push("### ราคา", ...p.packs.slice().sort((a, b) => a.qty - b.qty).map((k) => `- ${k.qty} ${unitWord(p)}: ${baht(k.price)} บาท`), "");
  if (p.faq && p.faq.length) full.push("### คำถามที่พบบ่อย", ...p.faq.flatMap((f) => [`**${f.q}**`, f.a, ""]));
  if (p.warning) full.push("### คำเตือน", p.warning, "");
}
full.push("## คำถามที่พบบ่อยเกี่ยวกับการสั่งซื้อ", "", ...SHOP_FAQ.flatMap((f) => [`**${f.q}**`, f.a, ""]));
write("llms-full.txt", full.join("\n"));

/* ============================================================
   5) Google Analytics 4 — ใส่ gtag ทุกหน้า (รหัสอยู่ที่ site.json → analytics.ga4)
      ถ้ายังไม่ใส่รหัส จะไม่ใส่สคริปต์ (เอาออกให้ด้วยถ้าเคยมี)
   ============================================================ */
const GA4 = String((SITE.analytics && SITE.analytics.ga4) || "").trim();
const gaSnippet = /^G-[A-Z0-9]+$/.test(GA4)
  ? `\n<script async src="https://www.googletagmanager.com/gtag/js?id=${GA4}"></script>\n` +
    `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","${GA4}");</script>\n`
  : "";
const gaFiles = [
  ...fs.readdirSync(ROOT).filter((f) => f.endsWith(".html") && !/^(google[a-f0-9]+|checklist|เช็คลิสต์)\.html$/.test(f)),
  ...fs.readdirSync(path.join(ROOT, "p")).filter((f) => f.endsWith(".html")).map((f) => "p/" + f),
  ...fs.readdirSync(path.join(ROOT, "blog")).filter((f) => f.endsWith(".html")).map((f) => "blog/" + f)
];
for (const f of gaFiles) {
  const html = read(f);
  /* ใส่ไว้ต้น <head> เพื่อให้เก็บข้อมูลได้เร็วที่สุด */
  const out = block(html, "ga", gaSnippet, (h, w) => h.replace(/<head>/, () => "<head>" + w));
  if (out !== html) write(f, out);
}
/* อนุญาตให้ Google แสดงรูปใหญ่ / snippet ยาวในผลค้นหา — ใส่เฉพาะหน้าที่ยังไม่มี meta robots ของตัวเอง (เช่น noindex) */
const ROBOTS_META = `\n<meta name="robots" content="max-image-preview:large, max-snippet:-1, max-video-preview:-1">\n`;
for (const f of gaFiles) {
  const html = read(f);
  const own = html.replace(/<!--SEO:robots-->[\s\S]*?<!--\/SEO:robots-->/, "");
  const skip = /<meta name="robots"/.test(own) || /^(checkout|thankyou|order)\.html$/.test(f);
  const out = block(html, "robots", skip ? "" : ROBOTS_META, beforeHeadEnd);
  if (out !== html) write(f, out);
}

/* รูปตอนแชร์ลิงก์หน้าแรก/หน้าร้าน — ใช้ภาพครอบครัว+สินค้า แทนโลโก้ */
for (const f of ["index.html", "shop.html", "where-to-buy.html"]) {
  const html = read(f);
  const out = html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")[^"]*assets\/img\/logo-full\.png(")/g, `$1${DOMAIN}/assets/img/hero.jpg$2`);
  if (out !== html) write(f, out);
}
if (!gaSnippet) console.log("GA4: ยังไม่ได้ใส่รหัส (site.json → analytics.ga4) — ข้ามการใส่ gtag");

console.log(`prerender เสร็จ: สินค้า ${count.products} หน้า · บทความ ${count.blog} หน้า · sitemap ${PRODUCTS.length + ARTICLES.length + pages.length} URL`);
