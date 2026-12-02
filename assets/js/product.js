/* หน้ารายละเอียดสินค้า — อ่าน slug จาก <body data-slug="..."> */
document.addEventListener("site:ready", function (e) {
  var S = e.detail, A = window.App;
  var slug = document.body.dataset.slug;
  var p = S.products.filter(function (x) { return x.slug === slug; })[0];
  if (!p) { A.$("#pdp").innerHTML = "<p>ไม่พบสินค้านี้</p>"; return; }

  document.title = p.name + " — " + p.tagline + " | " + S.site.brand.name;
  var md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute("content", p.short);

  /* ---- โครงสร้างข้อมูลสำหรับ Google (Product + FAQ schema) ---- */
  var DOMAIN = "https://www.hopefulrelife.com";
  var ogImg = (p.sectionImages && p.sectionImages.hero) || p.header || (p.images && p.images[0]);
  var absImg = ogImg ? DOMAIN + "/" + String(ogImg).replace(/^\//, "").split("?")[0] : undefined;
  /* ถ้าหน้าถูก pre-render มีโครงสร้างข้อมูลครบแล้ว (tools/prerender.mjs) ไม่ต้องใส่ซ้ำ */
  var hasStaticLd = !!document.querySelector('script[type="application/ld+json"][data-seo]');
  var ld = document.createElement("script");
  ld.type = "application/ld+json";
  ld.textContent = JSON.stringify({
    "@context": "https://schema.org", "@type": "Product",
    name: p.name, description: p.short, image: absImg,
    brand: { "@type": "Brand", name: "HOPEFUL" },
    url: DOMAIN + "/p/" + p.slug + ".html",
    offers: { "@type": "Offer", price: p.price, priceCurrency: "THB", availability: "https://schema.org/InStock", url: DOMAIN + "/p/" + p.slug + ".html" }
  });
  if (!hasStaticLd) document.head.appendChild(ld);

  if (!hasStaticLd && p.faq && p.faq.length) {
    var faqLd = document.createElement("script");
    faqLd.type = "application/ld+json";
    faqLd.textContent = JSON.stringify({
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: p.faq.map(function (f) {
        return { "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } };
      })
    });
    document.head.appendChild(faqLd);
  }

  /* GA4: ดูหน้าสินค้า */
  A.track("view_item", { currency: "THB", value: p.price, items: [A.gaItem(p.slug, 1, 1)] });

  var imageLed = p.layout === "imageLed";  /* หน้าแบบรูปนำ (เซลเพจ) — ซ่อน gallery viewer + section ที่ซ้ำกับรูป */
  var salepageTpl = p.layout === "salepageTemplate";  /* เทมเพลตเซลเพจ: โชว์กรอบบอกว่าแต่ละจุดต้องใส่ภาพอะไร (ยังไม่มีภาพจริง) */
  var salepage = p.layout === "salepage" || salepageTpl;  /* ฟีลเซลเพจ: จัดลำดับเล่าเรื่องขายของ + CTA กลางหน้า + ย้ายกล่องซื้อไว้หลังรีวิว */
  var salepageImg = p.layout === "salepageImg";  /* เซลเพจภาพ: วางภาพดีไซน์เต็มกว้าง (banners) + รูปรีวิว ซ่อน section ตัวหนังสือที่ซ้ำ */
  var imgs = (p.images && p.images.length) ? p.images : [];
  var mainImg = imgs.length
    ? '<img src="' + A.esc(A.url(imgs[0].replace(/^\//, ""))) + '" alt="' + A.esc(p.name) + '" id="mainImg">'
    : '<div class="ph" style="width:100%;height:100%" data-label="รูปสินค้าหลัก ' + A.esc(p.name) + '\nพื้นหลังขาว 1200×1200px"></div>';
  var thumbs = imgs.map(function (src, i) {
    return '<button data-i="' + i + '"' + (i === 0 ? ' class="is-active"' : "") +
      '><img src="' + A.esc(A.url(src.replace(/^\//, ""))) + '" alt=""></button>';
  }).join("");

  A.$("#crumbName").textContent = p.name;

  /* ---- ตัวเลือกแพ็ก (ราคาโปร 1/4/8/15 กล่อง) ---- */
  var packList = (p.packs && p.packs.length) ? p.packs : [{ qty: 1, price: p.price, image: imgs[0] }];
  var onePrice = packList[0].price;  /* ราคา 1 กล่อง ใช้คำนวณส่วนลด */
  var pu = p.packUnit || "กล่อง";
  var packsHtml = '<div class="packs" id="packs">' + packList.map(function (pk, i) {
    var per = Math.round(pk.price / pk.qty);
    var single = onePrice * pk.qty;
    var save = single - pk.price;
    return '<button type="button" class="pack' + (i === 0 ? " is-on" : "") + '" data-pack="' + pk.qty + '" data-price="' + pk.price + '">' +
      (pk.image ? '<img class="pack__img" src="' + A.esc(A.url(pk.image.replace(/^\//, ""))) + '" alt="">' : '<span class="pack__img"></span>') +
      '<span><span class="pack__name">' + (pk.qty > 1 ? "แพ็ก " + pk.qty + " " + pu : "1 " + pu) + "</span>" +
        '<span class="pack__per">เฉลี่ย ฿' + A.baht(per) + " / " + pu + "</span>" +
        (save > 0 ? '<span class="pack__save">ประหยัด ฿' + A.baht(save) + "</span>" : "") + "</span>" +
      '<span class="pack__price">' + (save > 0 ? "<small>฿" + A.baht(single) + "</small>" : "") + "฿" + A.baht(pk.price) + "</span>" +
      '<span class="pack__radio"></span></button>';
  }).join("") + "</div>";

  if (imageLed || salepageImg) A.$("#pdp").classList.add("pdp--buyonly");
  var galleryBlock = (imageLed || salepageImg) ? "" :
    "<div>" +
      '<div class="gallery__main">' + mainImg + "</div>" +
      '<div class="gallery__thumbs">' + thumbs + "</div>" +
      (imgs.length ? "" : '<p style="font-size:.82rem;color:var(--ink-faint);margin-top:12px">' +
        "📷 ต้องการรูป: รูปกล่องพื้นหลังขาว 1 รูป, รูปฉลากหลังอ่านออก 1 รูป, รูป lifestyle 2 รูป</p>") +
    "</div>";
  A.$("#pdp").innerHTML =
    galleryBlock +
    "<div>" +
      '<span class="eyebrow">เลือกแพ็ก &amp; สั่งซื้อ</span>' +
      "<h2 style='margin:10px 0 4px;font-size:clamp(1.4rem,3vw,1.9rem)'>" + A.esc(p.name) + "</h2>" +
      "<p style='color:var(--ink-faint);font-size:.86rem;margin:2px 0 14px'>อย. " + A.esc(p.fda) + " · " + A.esc(p.unit) + " · เลือกแพ็กที่คุ้มที่สุด</p>" +
      (p.searchNames ? "<p style='color:var(--ink-faint);font-size:.8rem;margin:-8px 0 14px'>ค้นหาได้ทั้ง: " + A.esc(p.searchNames.join(", ")) + "</p>" : "") +
      A.giftBox(p.slug) +
      packsHtml +
      '<div class="pdp__buy" style="margin-top:18px">' +
        '<div class="qty"><button id="qDec">−</button><input id="qVal" value="1" readonly aria-label="จำนวน"><button id="qInc">+</button></div>' +
        '<button class="btn btn--primary btn--lg" id="addBtn">ใส่ตะกร้า</button>' +
        '<a class="btn btn--line btn--lg" href="' + A.esc(S.site.contact.lineUrl) + '" target="_blank" rel="noopener">ถามก่อนซื้อ</a>' +
      "</div>" +
      '<div style="background:var(--sage-wash);border-radius:var(--r-md);padding:16px 18px;font-size:.9rem">' +
        "<b>🚚 " + (S.site.shipping.fee === 0 ? "ส่งฟรีทั่วไทย" : "ค่าส่ง ฿" + A.baht(S.site.shipping.fee)) + "</b><br>" +
        A.esc(S.site.shipping.carriers) + " · ส่งภายใน " + A.esc(S.site.shipping.leadTime) +
        (S.site.shipping.cod ? "<br>💵 เก็บเงินปลายทางได้" : "") +
      "</div>" +
      ((S.site.payment && S.site.payment.installment) ?
        '<a class="pdp-installment" href="' + A.esc(S.site.contact.lineUrl) + '" target="_blank" rel="noopener">' +
          '<span class="pdp-installment__ico">💳</span>' +
          '<span class="pdp-installment__txt"><b>อยากผ่อน 0%?</b> แอดไลน์แจ้งแอดมิน ผ่อนได้สูงสุด 10 เดือน</span>' +
          '<span class="pdp-installment__arr">→</span></a>' : "") +
    "</div>";

  /* แกลเลอรี */
  A.$$("#pdp .gallery__thumbs button").forEach(function (b) {
    b.addEventListener("click", function () {
      A.$$("#pdp .gallery__thumbs button").forEach(function (x) { x.classList.remove("is-active"); });
      b.classList.add("is-active");
      A.$("#mainImg").src = A.url(imgs[+b.dataset.i].replace(/^\//, ""));
    });
  });

  /* เลือกแพ็ก */
  var selPack = packList[0].qty;
  A.$$("#packs .pack").forEach(function (b) {
    b.addEventListener("click", function () {
      A.$$("#packs .pack").forEach(function (x) { x.classList.remove("is-on"); });
      b.classList.add("is-on");
      selPack = +b.dataset.pack;
    });
  });

  /* จำนวน + ใส่ตะกร้า */
  var qty = 1;
  A.$("#qInc").addEventListener("click", function () { qty++; A.$("#qVal").value = qty; });
  A.$("#qDec").addEventListener("click", function () { if (qty > 1) { qty--; A.$("#qVal").value = qty; } });
  A.$("#addBtn").addEventListener("click", function () { A.addToCart(p.slug, selPack, qty); });

  /* ---- เซลเพจ long-scroll (compliant) ---- */
  var onePrice = packList[0].price;
  var lineUrl = A.esc(S.site.contact.lineUrl);
  var biz = S.site.business || {};

  /* แบนเนอร์สินค้า (บนสุด) */
  var boxImg = imgs[0];
  var headerImg = p.header ? A.esc(A.url(p.header.replace(/^\//, ""))) : "";
  var heroText =
    '<div class="pdp-hero__text">' +
      '<span class="pdp__fda">✓ ' + (/^[0-9]/.test(p.fda) ? "อย. " : "") + A.esc(p.fda) + "</span>" +
      "<h1>" + A.esc(p.name) + "</h1>" +
      "<p class='pdp-hero__tag'>" + A.esc(p.tagline) + "</p>" +
      ((p.benefits && p.benefits.length)
        ? '<ul class="card__benefits" style="margin:14px 0 22px">' + p.benefits.map(function (b) { return "<li>" + A.esc(b) + "</li>"; }).join("") + "</ul>"
        : "") +
      '<div class="pdp-hero__cta">' +
        '<button class="btn btn--primary btn--lg" id="heroBuy">🛒 ดูราคา &amp; สั่งซื้อ ↓</button>' +
        '<a class="btn btn--line btn--lg" href="' + lineUrl + '" target="_blank" rel="noopener">สอบถาม</a>' +
      "</div>" +
    "</div>";
  var secHero = (salepage || salepageImg)
    ? '<section class="pdp-hero"><div class="wrap">' + heroText + "</div></section>"  /* เซลเพจ: hero ข้อความล้วน (ไม่มีแบนเนอร์ header) */
    : headerImg
    ? '<section class="pdp-hero pdp-hero--bg">' +
        '<div class="pdp-hero__bg"><img src="' + headerImg + '" alt="' + A.esc(p.name) + '"></div>' +
        '<div class="wrap pdp-hero__inner">' + heroText + "</div>" +
      "</section>"
    : '<section class="pdp-hero"><div class="wrap pdp-hero__grid">' +
        heroText +
        '<div class="pdp-hero__media"><div class="hero-show">' +
          (boxImg ? '<img src="' + A.esc(A.url(boxImg.replace(/^\//, ""))) + '" alt="' + A.esc(p.name) + '">' : "") +
        "</div></div>" +
      "</div></section>";

  var secWho = (imageLed || salepageImg) ? "" : (p.forWhoList && p.forWhoList.length) ?
    '<section class="section pdp-sec pdp-sec--who"><div class="wrap" style="max-width:900px">' +
      '<div class="sec-head"><span class="eyebrow">เหมาะกับใคร</span><h2>' + A.esc(p.name) + " เหมาะกับใคร?</h2></div>" +
      '<div class="who-list">' + p.forWhoList.map(function (w) {
        return '<div class="who-list__item reveal"><span class="who-list__ico">✓</span><div class="who-list__tx"><b>' + A.esc(w.t) + "</b><span>" + A.esc(w.d) + "</span></div></div>";
      }).join("") + "</div></div></section>"
    : '<section class="section pdp-sec pdp-sec--who"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">เหมาะกับใคร</span><h2>' + A.esc(p.name) + " เหมาะกับคุณไหม?</h2></div>" +
      '<div class="who-card"><div class="who-card__ico">🎯</div><div>' +
        "<p style='margin:0 0 12px'>" + A.esc(p.forWho) + "</p>" +
        '<a class="btn btn--ghost btn--sm" href="' + A.url("quiz.html") + '">ยังไม่แน่ใจ? ทำแบบประเมิน 1 นาที →</a>' +
      "</div></div></div></section>";

  var secHl = salepageImg ? "" : (p.highlights && p.highlights.length) ?
    '<section class="section pdp-sec"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">จุดเด่น</span><h2>ทำไมถึงเลือก ' + A.esc(p.name) + "</h2></div>" +
      '<div class="hl-grid">' + p.highlights.map(function (h, i) {
        var body = (h && typeof h === "object")
          ? '<div class="hl-item__tx"><b>' + A.esc(h.t) + "</b><span>" + A.esc(h.d) + "</span></div>"
          : "<p>" + A.esc(h) + "</p>";
        return '<div class="hl-item reveal"><span class="hl-item__n">' + (i + 1) + "</span>" + body + "</div>";
      }).join("") + "</div></div></section>" : "";

  /* พื้นที่แบนเนอร์ภาพเซลเพจ (ใส่ภาพเต็มกว้างได้ไม่จำกัด) */
  var secBanners;
  if (imageLed && imgs.length) {
    /* เซลเพจแบบรูปนำ — เอารูปข้อมูล (g1-g7) มาเรียงเต็มกว้าง */
    secBanners = '<section class="section pdp-sec"><div class="wrap">' +
      '<div class="pdp-banners pdp-banners--sale">' +
      imgs.map(function (src) {
        return '<img src="' + A.esc(A.url(src.replace(/^\//, ""))) + '" alt="' + A.esc(p.name) + '" loading="lazy">';
      }).join("") + "</div></div></section>";
  } else if (p.banners && p.banners.length) {
    var bnSale = (salepage || salepageImg) ? " pdp-banners--sale" : "";
    secBanners = '<section class="section pdp-sec"><div class="wrap"><div class="pdp-banners' + bnSale + '">' +
      p.banners.map(function (b) {
        var img = '<img src="' + A.esc(A.url(String(b.image || b).replace(/^\//, ""))) + '" alt="' + A.esc((b && b.alt) || p.name) + '" loading="lazy">';
        return (b && b.link) ? '<a href="' + A.esc(b.link) + '">' + img + "</a>" : img;
      }).join("") + "</div></div></section>";
  } else {
    secBanners = "";  /* ไม่มีแบนเนอร์ = ไม่แสดงอะไร (เลิกโชว์ช่อง placeholder ประๆ) */
  }

  /* รูปรีวิว (การ์ดดีไซน์) สำหรับเซลเพจภาพ */
  var secReviewImages = ((salepageImg || salepage) && p.reviewImages && p.reviewImages.length) ?
    '<section class="section pdp-sec pdp-reviews-img"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">เสียงจากผู้ใช้จริง</span><h2>รีวิวลูกค้า ' + A.esc(p.name) + "</h2></div>" +
      '<div class="pdp-banners pdp-banners--sale">' +
      p.reviewImages.map(function (src) {
        return '<img src="' + A.esc(A.url(String(src).replace(/^\//, ""))) + '" alt="รีวิว ' + A.esc(p.name) + '" loading="lazy">';
      }).join("") + "</div></div></section>"
    : salepageTpl ?
      '<section class="section pdp-sec pdp-reviews-img"><div class="wrap" style="max-width:640px">' +
        '<div class="sec-head"><span class="eyebrow">เสียงจากผู้ใช้จริง</span><h2>รูปรีวิวลูกค้า</h2></div>' +
        '<div class="banner-ph"><b>🖼️ รูปรีวิวลูกค้า (แคปแชต / รูปถือสินค้า)</b><small>แนะนำ 4-6 ใบ · จัตุรัส 1080px หรือ 4:3</small></div></div></section>' : "";

  /* วิดีโอรีวิว (ฝัง YouTube) */
  var secReviewVideos = ((salepage || salepageImg) && p.reviewVideos && p.reviewVideos.length) ?
    '<section class="section pdp-sec"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">วิดีโอรีวิว</span><h2>ดูรีวิว ' + A.esc(p.name) + " จากผู้ใช้จริง</h2></div>" +
      '<div class="pdp-videos">' + p.reviewVideos.map(function (vid) {
        var id = A.esc(String(vid));
        return '<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/' + id + '" title="วิดีโอรีวิว ' + A.esc(p.name) + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>';
      }).join("") + "</div></div></section>"
    : salepageTpl ?
      '<section class="section pdp-sec"><div class="wrap" style="max-width:640px">' +
        '<div class="sec-head"><span class="eyebrow">วิดีโอรีวิว</span><h2>วิดีโอรีวิว</h2></div>' +
        '<div class="banner-ph"><b>🎬 วิดีโอรีวิว (ลิงก์ YouTube)</b><small>1-2 คลิป · ส่งลิงก์ youtu.be มาได้เลย</small></div></div></section>' : "";

  /* คลิปให้ความรู้ (Shorts แนวตั้ง) — explainerVideos ของสินค้า + คลิปซื้อของแท้ที่ใช้ได้ทุกตัว (ตรงกับ VideoObject ที่ prerender ใส่) */
  var exVids = (p.explainerVideos || []).concat(S.site.trustVideo ? [S.site.trustVideo] : []).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
  var secExplainers = exVids.length ?
    '<section class="section pdp-sec"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">วิดีโอแนะนำ</span><h2>วิดีโอเกี่ยวกับ ' + A.esc(p.name) + "</h2></div>" +
      '<div class="pdp-shorts">' + exVids.map(function (vid) {
        return '<div class="video-embed video-embed--short"><iframe src="https://www.youtube-nocookie.com/embed/' + A.esc(String(vid)) + '" title="วิดีโอ ' + A.esc(p.name) + '" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>';
      }).join("") + "</div></div></section>" : "";

  var secIng = salepageImg ? "" : (p.ingredients && p.ingredients.length) ?
    '<section class="section section--sand pdp-sec"><div class="wrap" style="max-width:760px">' +
      '<div class="sec-head"><span class="eyebrow">ส่วนประกอบสำคัญ</span><h2>ในทุกแคปซูล</h2>' +
        "<p>เราแสดงส่วนผสมและปริมาณจริงตามฉลาก ไม่มีปิดบัง</p></div>" +
      '<div class="scroll"><table class="spec"><tbody>' +
        p.ingredients.map(function (i) { return "<tr><th>" + A.esc(i.name) + "</th><td>" + A.esc(i.amount) + "</td></tr>"; }).join("") +
      "</tbody></table></div>" +
      "<p style='font-size:.85rem;color:var(--ink-faint);margin-top:14px;text-align:center'>ข้อมูลตามที่ระบุบนฉลากผลิตภัณฑ์ · ปริมาณต่อ 1 หน่วยบริโภค</p>" +
    "</div></section>" : "";

  var secHow = salepageImg ? "" :
    '<section class="section pdp-sec"><div class="wrap" style="max-width:720px">' +
      '<div class="sec-head"><span class="eyebrow">วิธีรับประทาน &amp; ข้อควรระวัง</span></div>' +
      '<div class="howto-card"><span style="font-size:1.6rem">💊</span><div><b>วิธีรับประทาน</b><br>' + A.esc(p.howto) + "</div></div>" +
      '<div class="warn-card"><b>⚠️ คำเตือน</b><p>' + A.esc(p.warning) + "</p></div>" +
      "<p style='font-size:.92rem'><b>ใครที่ไม่ควรรับประทาน:</b> <span style='color:var(--ink-soft)'>" + A.esc(p.notFor) + "</span></p>" +
    "</div></section>";

  var trust = [
    { i: "✅", t: "มีเลข อย.", d: p.fda },
    { i: "🏭", t: "ผลิตมาตรฐาน GMP", d: "โรงงานได้รับการรับรอง" },
    { i: "🪪", t: "ตัวแทนจำหน่ายแท้", d: "รหัส " + (biz.distributorId || "VIP0083"), link: "where-to-buy.html" },
    { i: "🚚", t: "ส่งฟรี + ปลายทาง", d: "ผ่อน 0% ได้" }
  ];
  var secTrust = salepageImg ? "" :
    '<section class="section section--sage pdp-sec"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">ความมั่นใจ</span><h2>ตรวจสอบได้ทุกอย่าง</h2></div>' +
      '<div class="trust-grid">' + trust.map(function (t) {
        return '<div class="trust-item"><div class="trust-item__i">' + t.i + "</div><b>" + A.esc(t.t) + "</b><span>" + A.esc(t.d) + "</span>" +
          (t.link ? '<a class="art-link" href="' + A.esc(A.url(t.link)) + '">ดูบัตรตัวแทน →</a>' : "") + "</div>";
      }).join("") + "</div></div></section>";

  var secFaq = (p.faq && p.faq.length) ?
    '<section class="section pdp-sec"><div class="wrap" style="max-width:780px">' +
      '<div class="sec-head"><span class="eyebrow">คำถามที่พบบ่อย</span><h2>เรื่องที่ลูกค้าถามบ่อย</h2></div>' +
      '<div class="faq">' + p.faq.map(function (f) {
        return "<details><summary>" + A.esc(f.q) + "<span></span></summary><div class='faq__a'>" + A.esc(f.a) + "</div></details>";
      }).join("") + "</div>" +
      (p.guide ? '<p style="margin:18px 0 0"><a class="art-link" href="' + A.esc(A.url(p.guide.url)) + '">📖 ' + A.esc(p.guide.title) + " →</a></p>" : "") +
      "</div></section>" : "";

  /* เช็กลิสต์กลุ่มเสี่ยง (hook) */
  var secRisk = salepageImg ? "" : (p.riskChecklist && p.riskChecklist.items && p.riskChecklist.items.length) ?
    '<section class="section pdp-sec pdp-sec--risk"><div class="wrap" style="max-width:880px">' +
      '<div class="sec-head"><span class="eyebrow">เช็กด่วน 30 วินาที</span><h2>' + A.esc(p.riskChecklist.title || "คุณใช่กลุ่มที่ควรดูแลไหม?") + "</h2>" +
        (p.riskChecklist.intro ? "<p>" + A.esc(p.riskChecklist.intro) + "</p>" : "") + "</div>" +
      '<div class="risk-grid">' + p.riskChecklist.items.map(function (it) {
        return '<label class="risk-item"><input type="checkbox"><span class="risk-item__box">✓</span><span class="risk-item__t">' + A.esc(it) + "</span></label>";
      }).join("") + "</div>" +
      '<p class="risk-note" id="riskNote">ติ๊กข้อที่ตรงกับคุณ — ถ้ามี <b>3 ข้อขึ้นไป</b> ' + A.esc(p.name) + " คือตัวช่วยที่คุณควรมีติดบ้าน</p>" +
    "</div></section>" : "";

  /* รางวัล & การรับรอง */
  var secAwards = imageLed ? "" : (p.awards && p.awards.length) ?
    '<section class="section section--sand pdp-sec"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">การันตีคุณภาพ</span><h2>รางวัลและการรับรองระดับสากล</h2>' +
        "<p>นวัตกรรมที่ได้รับการยอมรับจากเวทีระดับโลก</p></div>" +
      '<div class="award-grid">' + p.awards.map(function (a) {
        return '<div class="award-item reveal"><div class="award-item__ico">🏅</div><b>' + A.esc(a.title) + "</b>" + (a.detail ? "<span>" + A.esc(a.detail) + "</span>" : "") + "</div>";
      }).join("") + "</div></div></section>" : "";

  /* รีวิวต่อสินค้า (ดึงจาก reviews.json ตามชื่อสินค้า) */
  var normP = function (s) { return String(s || "").replace(/\s/g, "").toUpperCase(); };
  var pReviews = (S.reviews || []).filter(function (r) { return normP(r.product) === normP(p.name); });
  var secReviews = pReviews.length ?
    '<section class="section pdp-sec"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">เสียงจากผู้ใช้จริง</span><h2>ลูกค้าใช้ ' + A.esc(p.name) + " แล้วเป็นอย่างไร</h2></div>" +
      '<div class="preview-grid">' + pReviews.map(function (r) {
        return '<figure class="preview-card reveal">' +
          (r.photo ? '<img src="' + A.esc(A.url(r.photo.replace(/^\//, ""))) + '" alt="' + A.esc(r.name) + '" loading="lazy">' : "") +
          '<div class="preview-card__body"><div class="preview-card__stars">★★★★★</div>' +
          "<blockquote>" + A.esc(r.text) + "</blockquote>" +
          "<figcaption><b>" + A.esc(r.name) + "</b>" + (r.age ? " · อายุ " + A.esc(r.age) + " ปี" : "") + (r.duration ? " · ทาน " + A.esc(r.duration) : "") + "</figcaption></div>" +
        "</figure>";
      }).join("") + "</div></div></section>" : "";

  var secCta =
    '<section class="pdp-cta"><div class="wrap"><div class="pdp-cta__box">' +
      "<div><h2 style='margin:0 0 4px'>พร้อมเริ่มดูแลสุขภาพวันนี้</h2>" +
        "<p style='margin:0;opacity:.92'>🚚 ส่งฟรีทั่วไทย · 💵 เก็บเงินปลายทาง · " +
          "<a href='" + lineUrl + "' target='_blank' rel='noopener' style='color:#fff;text-decoration:underline;font-weight:600'>💳 ผ่อน 0% — ทักไลน์</a></p></div>" +
      '<div class="pdp-cta__act">' +
        "<div class='pdp-cta__price'>เริ่มต้น ฿" + A.baht(onePrice) + " <small>/ กล่อง</small></div>" +
        '<button class="btn btn--lg" id="ctaAdd" style="background:#fff;color:var(--brand-dark)">🛒 สั่งซื้อเลย</button>' +
        '<a class="btn btn--line btn--lg" href="' + lineUrl + '" target="_blank" rel="noopener">ถามก่อนซื้อ</a>' +
      "</div>" +
    "</div></div></section>";

  /* แทรกภาพดีไซน์ต่อท้าย section ตัวหนังสือ (โหมด salepage) — เก็บตัวอักษรไว้เพื่อ SEO */
  var SLOT_LABELS = {
    hero: "ภาพ Hero (เปิดหน้า) — กระแทกปัญหา/ความกลัว + สินค้า",
    risk: "ภาพความเสี่ยง/ผลกระทบ ถ้าปล่อยไว้",
    highlights: "ภาพจุดเด่น ทำไมต้องเลือก (ข้อดี 5-6 ข้อ)",
    who: "ภาพเหมาะกับใคร (กลุ่มเป้าหมาย)",
    ingredients: "ภาพส่วนผสมสำคัญ + เลข อย.",
    howto: "ภาพวิธีรับประทาน",
    awards: "ภาพรางวัล / การรับรอง",
    trust: "ภาพ อย. ตรวจสอบได้"
  };
  var imgFor = function (key) {
    var si = p.sectionImages || {};
    if (si[key]) {
      return '<section class="section pdp-sec" style="padding-block:6px"><div class="wrap"><div class="pdp-banners pdp-banners--sale">' +
        '<img src="' + A.esc(A.url(String(si[key]).replace(/^\//, ""))) + '" alt="' + A.esc(p.name) + '" loading="lazy"></div></div></section>';
    }
    if (salepageTpl) {  /* โชว์กรอบบอกตำแหน่งภาพ */
      return '<section class="section pdp-sec" style="padding-block:6px"><div class="wrap" style="max-width:640px">' +
        '<div class="banner-ph"><b>🖼️ ' + A.esc(SLOT_LABELS[key] || key) + "</b><small>จัตุรัส 1080×1080px · .jpg</small></div></div></section>";
    }
    return "";
  };

  /* H1 ซ่อนไว้เพื่อ SEO เมื่อใช้เซลเพจภาพ (ไม่มี hero ตัวหนังสือ) */
  var secH1 = (salepage || salepageImg) ? '<h1 style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0">' + A.esc(p.name) + " " + A.esc(p.tagline) + "</h1>" : "";

  /* CTA แทรกกลางหน้า (เฉพาะโหมดเซลเพจ) */
  var secMidCta = (salepage || salepageImg) ?
    '<section class="pdp-sec" style="padding-block:4px"><div class="wrap center">' +
      '<button class="btn btn--primary btn--lg" id="midBuy">🛒 สนใจแล้ว · ดูราคา &amp; สั่งซื้อ ↓</button>' +
    "</div></section>" : "";

  /* ช่วงเล่าเรื่อง ปัญหา/ความเร่งด่วน (เฉพาะเซลเพจ) */
  var secStory = (salepage && p.story && p.story.length) ?
    p.story.map(function (s) {
      return '<section class="section pdp-sec pdp-sec--story"><div class="wrap" style="max-width:720px">' +
        '<div class="sec-head">' + (s.eyebrow ? '<span class="eyebrow">' + A.esc(s.eyebrow) + "</span>" : "") +
        "<h2>" + A.esc(s.title) + "</h2></div>" +
        '<p class="story-lead">' + A.esc(s.body) + "</p>" +
      "</div></section>";
    }).join("") : "";

  /* แถบตัวเลข social proof — mock ไว้เป็นช่อง "รอตัวเลขจริง" (เฉพาะเซลเพจ) */
  var secStats = ((salepage || salepageImg) && p.stats && p.stats.length) ?
    '<section class="section section--sage pdp-sec"><div class="wrap">' +
      '<div class="sec-head"><span class="eyebrow">ความไว้วางใจ</span><h2>ทำไมคนถึงเลือก ' + A.esc(p.name) + "</h2></div>" +
      '<div class="stat-band">' + p.stats.map(function (st) {
        return st.placeholder
          ? '<div class="stat-item stat-item--ph"><div class="stat-item__num">🔧 รอตัวเลขจริง</div><div class="stat-item__label">' + A.esc(st.label) + "</div></div>"
          : '<div class="stat-item"><div class="stat-item__num">' + A.esc(st.num) + '</div><div class="stat-item__label">' + A.esc(st.label) + "</div></div>";
      }).join("") + "</div></div></section>" : "";

  var disc =
    '<div class="wrap"><p class="pdp-disc">' + A.esc(S.site.disclaimer) + "</p></div>";

  A.$("#pdpSections").innerHTML = salepageImg
    ? secH1 + secBanners + secMidCta + secReviewVideos + secReviewImages + secExplainers + secFaq + secCta + disc
    : imageLed
    ? secHero + secRisk + secBanners + secHl + secIng + secHow + secTrust + secReviews + secExplainers + secFaq + secCta + disc
    : salepage
    ? secH1 + imgFor("hero") + secReviewVideos + secReviewImages + secReviews + secStory + imgFor("risk") + secRisk + imgFor("highlights") + secHl + imgFor("who") + secWho + secMidCta + imgFor("ingredients") + secIng + imgFor("howto") + secHow + imgFor("awards") + secAwards + imgFor("trust") + secTrust + secExplainers + secFaq + secCta + disc
    : secHero + secRisk + secWho + secHl + secAwards + secBanners + secIng + secHow + secTrust + secReviews + secExplainers + secFaq + secCta + disc;

  /* ตัวนับเช็กลิสต์กลุ่มเสี่ยง — ครบ 3 ข้อ ไฮไลต์ */
  var riskBoxes = A.$$(".pdp-sec--risk input[type=checkbox]");
  if (riskBoxes.length) {
    var riskNote = A.$("#riskNote");
    var updRisk = function () {
      var n = 0; riskBoxes.forEach(function (b) { if (b.checked) n++; });
      if (riskNote) riskNote.classList.toggle("is-hot", n >= 3);
    };
    riskBoxes.forEach(function (b) { b.addEventListener("change", updRisk); });
  }

  A.$("#ctaAdd").addEventListener("click", function () {
    A.addToCart(p.slug, selPack, qty);
  });
  /* ปุ่ม CTA (หัวหน้า + กลางหน้า) → เลื่อนไปส่วนซื้อ */
  var scrollToBuy = function () {
    var b = A.$("#pdp").closest("section");
    if (b) b.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  var heroBuyBtn = A.$("#heroBuy");
  if (heroBuyBtn) heroBuyBtn.addEventListener("click", scrollToBuy);
  var midBuyBtn = A.$("#midBuy");
  if (midBuyBtn) midBuyBtn.addEventListener("click", scrollToBuy);

  /* ย้ายส่วนซื้อ (รูป + เลือกแพ็ก) — เซลเพจภาพ: หลังรูปรีวิว · เซลเพจ: หลังรีวิว · ปกติ: หลังโซนความมั่นใจ */
  var buySection = A.$("#pdp").closest("section");
  var anchorSection = null;
  /* เซลเพจ: รีวิวย้ายขึ้นบนแล้ว → ผูกกล่องซื้อไว้หลัง "ความมั่นใจ" (ท้ายเนื้อหา) */
  if (salepageImg) {
    A.$$("#pdpSections section").forEach(function (sec) { if (sec.classList.contains("pdp-reviews-img")) anchorSection = sec; });
  }
  if (!anchorSection) {
    A.$$("#pdpSections section").forEach(function (sec) { if (sec.querySelector(".trust-grid")) anchorSection = sec; });
  }
  if (buySection && anchorSection) {
    buySection.classList.add("section--sand");
    anchorSection.after(buySection);
  }

  /* สินค้าอื่น */
  A.$("#related").innerHTML = S.products.filter(function (x) { return x.slug !== p.slug; })
    .slice(0, 4).map(A.productCard).join("");
  A.bindAddButtons();
  A.initReveal();
});
