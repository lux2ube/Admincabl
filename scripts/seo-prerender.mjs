import fs from "node:fs/promises";
import path from "node:path";
import {
  distributeKeywordBank,
  keywordCoverageStats,
  loadKeywordBank,
} from "./seo-keyword-bank.mjs";

const root = process.cwd();
const distDir = path.resolve(root, "dist/public");
const apiBase = (process.env.SEO_PRERENDER_API_URL || "http://127.0.0.1:8080/api").replace(/\/$/, "");
const basePath = (process.env.BASE_PATH || "/").replace(/\/+$/, "");
const siteOrigin = new URL(process.env.PUBLIC_SITE_ORIGIN || "https://cabl.vercel.app").origin;
const storeNameAr = "كابل ستور";
const arabicBrandNames = {
  anker: "أنكر",
  baseus: "بيسوس",
  ugreen: "يوجرين",
  vention: "فينتشن",
  soundcore: "ساوندكور",
  hollyland: "هوليلاند",
};
const seoCategoryNames = {
  chargers: "شواحن",
  "charging-cables": "كابلات الشحن",
  "power-banks": "باور بانك",
  "phone-accessories": "ملحقات الهواتف",
  "travel-adapters": "شواحن السيارة وملحقات السفر",
  "wireless-earbuds": "سماعات أذن لاسلكية",
  "wireless-microphones": "ميكروفونات لاسلكية",
};
const prerenderConcurrency = Math.max(1, Math.min(12, Number.parseInt(process.env.SEO_PRERENDER_CONCURRENCY || "6", 10) || 6));

const guidePages = {
  "/guides/chargers-yemen": {
    title: "شواحن الجوال والشحن السريع في اليمن | CABL",
    h1: "شواحن جوال وشحن سريع في اليمن",
    description: "قارن شواحن الجوال وUSB-C وPD المتاحة في كتالوج CABL داخل اليمن، مع مواصفات المنتج والسعر والتوافر قبل الطلب.",
    terms: "شاحن سريع، شاحن USB-C، شاحن PD، شاحن آيفون، شاحن سامسونج",
  },
  "/guides/charging-cables-yemen": {
    title: "كابلات وتوصيلات الشحن في اليمن | USB-C وLightning | CABL",
    h1: "كابلات وتوصيلات شحن في اليمن",
    description: "استكشف توصيلات الشحن المنشورة في CABL حسب USB-C وLightning والطول ونقل البيانات والقدرة، مع السعر والتوافر الحالي.",
    terms: "كيبل شحن، كابل USB-C، كيبل آيفون، كابل Lightning، وصلة شحن سريعة",
  },
  "/guides/power-banks-yemen": {
    title: "خوازن الطاقة والباور بانك في اليمن | CABL",
    h1: "خوازن طاقة وباور بانك في اليمن",
    description: "قارن خوازن الطاقة والباور بانك المتاحة في اليمن حسب السعة والقدرة والمنافذ والشحن أثناء الاستخدام من كتالوج CABL.",
    terms: "خازن طاقة، باور بانك أصلي، باور بانك سريع، باور بانك USB-C",
  },
  "/guides/hubs-adapters-yemen": {
    title: "وصلات USB-C والمحاور والملحقات في اليمن | CABL",
    h1: "وصلات USB-C ومحاور وملحقات الأجهزة في اليمن",
    description: "تصفح محاور USB-C والوصلات والملحقات المنشورة في CABL، وقارن المنافذ والقدرة والتوافق والسعر قبل الطلب داخل اليمن.",
    terms: "محور USB-C، وصلة USB-C، USB-C hub، وصلة لابتوب، محول جوال",
  },
  "/guides/travel-car-charging-yemen": {
    title: "شواحن السيارة وملحقات السفر في اليمن | CABL",
    h1: "شواحن سيارة وملحقات سفر في اليمن",
    description: "قارن شواحن السيارة وملحقات السفر المنشورة في كتالوج CABL حسب القدرة والمنافذ وتوافق السيارة والتوافر داخل اليمن.",
    terms: "شاحن سيارة، شاحن جوال للسيارة، شاحن سريع للسيارة، محول سفر",
  },
  "/guides/wireless-earbuds-yemen": {
    title: "سماعات الأذن اللاسلكية في اليمن | Soundcore | CABL",
    h1: "سماعات أذن لاسلكية في اليمن",
    description: "قارن سماعات الأذن اللاسلكية المنشورة من Soundcore في اليمن حسب الموديل والاستخدام والمكالمات والخصائص المعلنة.",
    terms: "سماعات بلوتوث، سماعات Soundcore، سماعة أذن للمكالمات، R50i",
  },
  "/guides/wireless-microphones-yemen": {
    title: "الميكروفونات اللاسلكية لصناع المحتوى في اليمن | CABL",
    h1: "ميكروفونات لاسلكية لصناع المحتوى في اليمن",
    description: "استكشف ميكروفونات Hollyland اللاسلكية المنشورة في اليمن، وقارن التكوين والمستقبلات والتوافق قبل الطلب من CABL.",
    terms: "مايك لاسلكي، ميكروفون Hollyland، مايك لصانع محتوى، مايك للجوال",
  },
};

const staticPages = {
  "/": {
    title: "CABL | منتجات الشحن والطاقة والإكسسوارات",
    h1: "شواحن وتوصيلات وخوازن طاقة في اليمن",
    description: "تسوّق شواحن الجوال وتوصيلات الشحن وخوازن الطاقة وإكسسوارات التقنية في اليمن، مع أسعار وتوافر وخيارات شحن واضحة من كتالوج CABL.",
  },
  "/chargers": {
    title: "شواحن سريعة في اليمن | CABL",
    h1: "الشواحن",
    description: "شواحن USB-C وGaN بقدرات ومنافذ مختلفة من كتالوج CABL.",
    canonicalPath: "/category/chargers",
  },
  "/cables": {
    title: "توصيلات شحن ونقل بيانات | CABL",
    h1: "توصيلات الشحن",
    description: "قارن توصيلات USB-C وLightning حسب الطرف والقدرة والطول.",
    canonicalPath: "/category/charging-cables",
  },
  "/power-banks": {
    title: "خوازن الطاقة (Power Bank) في اليمن | CABL",
    h1: "خوازن الطاقة",
    description: "قارن خوازن الطاقة حسب السعة والقدرة والمنافذ والتوافر في اليمن.",
    canonicalPath: "/category/power-banks",
  },
  "/hubs-adapters": {
    title: "ملحقات الهاتف والاتصال | CABL",
    h1: "الملحقات",
    description: "محاور USB-C وكابلات العرض والملحقات من كتالوج CABL.",
    canonicalPath: "/category/phone-accessories",
  },
  "/car-accessories": {
    title: "شواحن السيارة والسفر في اليمن | CABL",
    h1: "السفر والسيارة",
    description: "حلول شحن للسيارة والسفر مع مقارنة القدرة والمنافذ.",
    canonicalPath: "/category/travel-adapters",
  },
  "/search": {
    title: "كتالوج المنتجات | CABL",
    h1: "ابحث عن قطعتك القادمة",
    description: "ابحث في كتالوج CABL عن المنتجات المنشورة حسب الاسم أو العلامة أو القسم.",
    indexable: false,
  },
  "/compare": {
    title: "مقارنة المنتجات | CABL",
    h1: "قارن المنتجات جنباً إلى جنب",
    description: "قارن مواصفات المنتجات المنشورة في كتالوج CABL.",
    indexable: false,
  },
  "/cart": {
    title: "سلة المشتريات | CABL",
    h1: "سلة مشترياتك",
    description: "راجع المنتجات التي اخترتها قبل الانتقال إلى بيانات التوصيل والدفع.",
    indexable: false,
  },
  "/checkout": {
    title: "إتمام الشراء | CABL",
    h1: "البيانات والدفع",
    description: "أدخل بيانات التوصيل واختر الشحن والدفع لإرسال طلب CABL.",
    indexable: false,
  },
  "/orders": {
    title: "تتبع الطلبات | CABL",
    h1: "تتبع طلباتك",
    description: "راجع طلباتك باستخدام رقم الهاتف والبريد الإلكتروني عند توفره.",
    indexable: false,
  },
  "/guides": {
    title: "أدلة شراء الشحن والطاقة والإكسسوارات في اليمن | CABL",
    h1: "أدلة شراء مبنية على الكتالوج",
    description: "أدلة CABL العملية لاختيار الشواحن والتوصيلات وخوازن الطاقة والملحقات والصوتيات من المنتجات المنشورة في اليمن.",
  },
  "/about": { title: "من نحن | CABL", h1: "من نحن", description: "تعرف على CABL وطريقة اختيار المنتجات وخدمة العملاء في اليمن." },
  "/shipping": { title: "الشحن والتوصيل داخل اليمن | CABL", h1: "الشحن والتوصيل داخل اليمن", description: "معلومات الشحن والتوصيل داخل اليمن من CABL، مع مراجعة الرسوم والمدة في checkout." },
  "/return-policy": { title: "سياسة الإرجاع والاستبدال | CABL", h1: "سياسة الإرجاع والاستبدال", description: "راجع شروط الإرجاع والاستبدال في CABL قبل تأكيد طلبك." },
  "/faq": { title: "الأسئلة الشائعة عن CABL والمنتجات | CABL", h1: "الأسئلة الشائعة", description: "إجابات عملية عن المنتجات والأسعار والتوافر والشحن والطلبات في CABL اليمن." },
  "/contact": { title: "تواصل مع CABL في اليمن | CABL", h1: "تواصل معنا", description: "تواصل مع CABL للاستفسار عن المنتجات والطلب والشحن داخل اليمن." },
  "/solutions/slow-car-charging": { title: "حل مشكلة الشحن البطيء في السيارة | CABL", h1: "حل مشكلة الشحن البطيء في السيارة", description: "افهم علاقة الشاحن والكابل والحرارة بسرعة الشحن أثناء التنقل في اليمن." },
  "/lab": { title: "مركز مواصفات المنتجات | CABL", h1: "مركز المواصفات قبل أن تختار", description: "فهرس CABL العملي لبيانات المنتجات المنشورة والحسابات التوضيحية والتوافق قبل الشراء." },
  "/verify": { title: "التحقق من بيانات المنتج | CABL", h1: "تحقق من بيانات المنتج", description: "راجع رقم الموديل والبيانات المنشورة قبل الشراء من CABL." },
};

function mountedPath(routePath) {
  const normalized = routePath.startsWith("/") ? routePath : `/${routePath}`;
  return normalized === basePath || normalized.startsWith(`${basePath}/`)
    ? normalized
    : `${basePath}${normalized === "/" ? "" : normalized}`;
}

function absoluteUrl(routePath) {
  const normalized = String(routePath).replace(/^\/cabl-store(?=\/|$)/, "") || "/";
  return new URL(mountedPath(normalized) || "/", siteOrigin).href;
}

function arabicSeoTitle(value) {
  let title = String(value || "")
    .replace(/\bCABL(?:\s*STORE)?\b/gi, storeNameAr)
    .replace(/\bwireless\s+earbuds?\b/gi, "سماعات أذن لاسلكية")
    .replace(/\bwireless\s+microphones?\b/gi, "ميكروفونات لاسلكية")
    .replace(/\bwireless\b/gi, "لاسلكي")
    .replace(/\bpower\s*bank\b/gi, "باور بانك")
    .replace(/\bfast\s+charge\b/gi, "الشحن السريع")
    .replace(/\bproducts?\b/gi, "منتجات")
    .replace(/\bchargers?\b/gi, "شواحن")
    .replace(/\bcables?\b/gi, "كابلات")
    .replace(/\baccessories\b/gi, "إكسسوارات")
    .replace(/\bin Yemen\b/gi, "في اليمن")
    .replace(/\bNexode\b/gi, "نيكسود")
    .replace(/\bLARK\b/gi, "لارك")
    .replace(/\bCombo\b/gi, "كومبو")
    .replace(/\bAir\b/gi, "إير")
    .replace(/\bUno\b/gi, "أونو")
    .replace(/\bHDMI\b/gi, "إتش دي إم آي")
    .replace(/\bLED\b/gi, "ليد")
    .replace(/\bUSB-C\b/gi, "يو إس بي-سي")
    .replace(/\bUSB-A\b/gi, "يو إس بي-إيه")
    .replace(/\bUSB\b/gi, "يو إس بي")
    .replace(/\bLightning\b/gi, "لايتنينغ")
    .replace(/\bPD\b/gi, "توصيل الطاقة")
    .replace(/(\d+)\s*-\s*in\s*-\s*(\d+)/gi, "$1 في $2")
    .replace(/(\d[\d,.]*)\s*W\b/gi, "$1 وات")
    .replace(/(\d[\d,.]*)\s*mAh\b/gi, "$1 مللي أمبير");

  for (const [slug, arabicName] of Object.entries(arabicBrandNames)) {
    title = title.replace(new RegExp(`\\b${slug}\\b`, "gi"), arabicName);
  }

  const parts = title
    .split(/\s*\|\s*/)
    .map((part) => part.trim())
    .filter((part) => part && !/^(?:CABL|CABL\s*STORE|كابل ستور|متجر كابل ستور)$/iu.test(part));
  return `${parts.join(" | ") || "متجر إلكترونيات في اليمن"} | ${storeNameAr}`;
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function renderBidiHtml(value) {
  return String(value).split(/([A-Za-z0-9][A-Za-z0-9+./:#_-]*)/g).map((part) => (
    /^[A-Za-z0-9]/.test(part)
      ? `<bdi dir="ltr">${escapeHtml(part)}</bdi>`
      : escapeHtml(part)
  )).join("");
}

function absoluteJsonLd(value) {
  if (typeof value === "string") return value.startsWith("/") ? absoluteUrl(value) : value;
  if (Array.isArray(value)) return value.map(absoluteJsonLd);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, absoluteJsonLd(item)]));
  return value;
}

async function fetchJson(endpoint) {
  try {
    const response = await fetch(`${apiBase}${endpoint}`);
    if (!response.ok) {
      return { value: null, error: `HTTP ${response.status} ${response.statusText}` };
    }
    try {
      return { value: await response.json(), error: null };
    } catch (error) {
      return { value: null, error: `invalid JSON (${error instanceof Error ? error.message : String(error)})` };
    }
  } catch (error) {
    return { value: null, error: error instanceof Error ? error.message : String(error) };
  }
}

async function getJson(endpoint) {
  return (await fetchJson(endpoint)).value;
}

async function getRequiredJson(endpoint, routePath) {
  const result = await fetchJson(endpoint);
  if (result.error || result.value === null || result.value === undefined) {
    throw new Error(`Required prerender data unavailable for ${routePath}: ${apiBase}${endpoint} (${result.error || "empty response"})`);
  }
  return result.value;
}

async function mapWithConcurrency(items, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(prerenderConcurrency, items.length);

  async function runWorker() {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      results[index] = await worker(items[index], index);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

function requireProductSeo(value, endpoint, routePath) {
  if (
    !value
    || typeof value !== "object"
    || typeof value.title !== "string"
    || typeof value.h1 !== "string"
    || typeof value.description !== "string"
    || typeof value.canonicalPath !== "string"
  ) {
    throw new Error(`Required prerender data unavailable for ${routePath}: ${apiBase}${endpoint} (response is missing product SEO fields)`);
  }
  return value;
}

function breadcrumbJsonLd(page, canonicalPath) {
  const items = page.breadcrumbs?.length
    ? page.breadcrumbs
    : [{ name: "الرئيسية", path: "/" }, { name: page.h1, path: canonicalPath }];
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

function pageJsonLd(page, canonicalPath, entity = null) {
  const graph = [
    {
      "@type": "WebPage",
      "@id": absoluteUrl(canonicalPath),
      name: page.title,
      description: page.description,
      url: absoluteUrl(canonicalPath),
      inLanguage: "ar-YE",
    },
    ...(page.jsonLd ? [absoluteJsonLd(page.jsonLd)] : []),
    breadcrumbJsonLd(page, canonicalPath),
  ];
  if (entity?.products?.length) {
    graph.push({
      "@type": "ItemList",
      name: `منتجات ${page.h1}`,
      numberOfItems: entity.products.length,
      itemListElement: entity.products.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: product.productName,
        url: absoluteUrl(entity.productPath(product)),
      })),
    });
  }
  if (entity?.type === "brand-category" && entity.brandName) {
    graph.push({ "@type": "Brand", name: entity.brandName, url: absoluteUrl(entity.brandPath) });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

function faqJsonLd(page) {
  return {
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `كيف أختار ${page.h1}؟`,
        acceptedAnswer: { "@type": "Answer", text: "ابدأ من الاستخدام والمنفذ والقدرة، ثم راجع صفحة الموديل المحدد والبيانات المنشورة قبل الطلب." },
      },
      {
        "@type": "Question",
        name: "هل السعر والتوافر ثابتان؟",
        acceptedAnswer: { "@type": "Answer", text: "السعر والتوافر مأخوذان من الكتالوج الحالي ويعاد التحقق منهما عند الإضافة والطلب." },
      },
    ],
  };
}

function renderTextContent(value) {
  return String(value || "")
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph.trim())}</p>`)
    .join("");
}

function publicCategorySlug(slug) {
  return {
    "charging-cables": "cables",
    "travel-adapters": "car-accessories",
    "phone-accessories": "hubs-adapters",
  }[slug] || slug;
}

function productPath(product) {
  return product.brandSlug && product.category?.slug
    ? `/${product.brandSlug}/${publicCategorySlug(product.category.slug)}/${product.slug}`
    : `/product/${product.slug}`;
}

function renderProductList(products) {
  if (!Array.isArray(products)) return "";
  if (!products?.length) return `<p class="empty-state">لا توجد منتجات منشورة في هذه المجموعة حالياً.</p>`;
  return `<section aria-labelledby="published-products"><h2 id="published-products">المنتجات المنشورة</h2><ul class="seo-product-list">${products.map((product) => {
    const path = productPath(product);
    const price = product.discountPrice ?? product.regularPrice;
    const description = product.shortDescription || product.productDescription || "بيانات المنتج المنشورة في كتالوج CABL.";
    return `<li><a href="${escapeHtml(absoluteUrl(path))}"><strong>${escapeHtml(product.productName)}</strong></a><span>${escapeHtml(product.brand)} · ${escapeHtml(product.category?.name || "منتج")}</span><p>${escapeHtml(description)}</p><span>${product.quantity > 0 ? "متوفر حسب الكتالوج الحالي" : "غير متوفر حالياً"} · ${escapeHtml(String(price))} USD</span></li>`;
  }).join("")}</ul></section>`;
}

const protectionDisplayLabels = {
  interference: "الحماية من التشويش الكهربائي",
  "ugreen-interference": "الحماية من التشويش الكهربائي",
  "over-current": "الحماية من زيادة التيار",
  overcurrent: "الحماية من زيادة التيار",
  "ugreen-over-current": "الحماية من زيادة التيار",
  "ugreen-overcurrent": "الحماية من زيادة التيار",
  "over-temperature": "الحماية من ارتفاع الحرارة",
  overtemperature: "الحماية من ارتفاع الحرارة",
  overheating: "الحماية من ارتفاع الحرارة",
  "overtemperature-protection": "الحماية من ارتفاع الحرارة",
  "ugreen-over-temperature": "الحماية من ارتفاع الحرارة",
  "ugreen-overtemperature": "الحماية من ارتفاع الحرارة",
  "ugreen-overheating": "الحماية من ارتفاع الحرارة",
  "ugreen-overtemperature-protection": "الحماية من ارتفاع الحرارة",
  "over-voltage": "الحماية من زيادة الجهد",
  overvoltage: "الحماية من زيادة الجهد",
  "ugreen-over-voltage": "الحماية من زيادة الجهد",
  "ugreen-overvoltage": "الحماية من زيادة الجهد",
  "under-voltage": "الحماية من انخفاض الجهد",
  undervoltage: "الحماية من انخفاض الجهد",
  "ugreen-under-voltage": "الحماية من انخفاض الجهد",
  "ugreen-undervoltage": "الحماية من انخفاض الجهد",
  "short-circuit": "الحماية من قصر الدائرة",
  "short-circuit-protection": "الحماية من قصر الدائرة",
  "ugreen-short-circuit": "الحماية من قصر الدائرة",
  "ugreen-short-circuit-protection": "الحماية من قصر الدائرة",
  overpower: "الحماية من زيادة القدرة",
  "ugreen-overpower": "الحماية من زيادة القدرة",
};

function protectionLabel(protection) {
  const slug = String(protection?.slug || "").toLowerCase();
  const name = String(protection?.name || "").toLowerCase();
  return protectionDisplayLabels[slug] || protectionDisplayLabels[name] || protection.name;
}

function renderProductSpecifications(product) {
  const specifications = product?.specifications;
  if (!specifications) return "";
  const rows = [
    ...(specifications.attributes || []).filter((attribute) => attribute.slug !== "max_power_w").map((attribute) => {
      const value = attribute.value !== null && attribute.value !== undefined
        ? String(attribute.value)
        : attribute.values?.join("، ");
      return value ? `<li><strong>${escapeHtml(attribute.label)}:</strong> ${escapeHtml(value)}${attribute.unit ? ` ${escapeHtml(attribute.unit)}` : ""}</li>` : "";
    }),
    ...(specifications.ports || []).map((port) => `<li><strong>المنفذ ${escapeHtml(port.name)}:</strong> ${escapeHtml(port.type)}${port.maxPowerW ? ` · ${escapeHtml(String(port.maxPowerW))}W` : ""}${port.maxVoltageV ? ` · ${escapeHtml(String(port.maxVoltageV))}V` : ""}${port.maxCurrentA ? ` · ${escapeHtml(String(port.maxCurrentA))}A` : ""}</li>`),
    ...(specifications.protocols || []).map((protocol) => `<li><strong>البروتوكول:</strong> ${escapeHtml(protocol.name)}</li>`),
    ...(specifications.maxPowerW ? [`<li><strong>القدرة القصوى:</strong> ${escapeHtml(String(specifications.maxPowerW))}W</li>`] : []),
    ...(specifications.compatibility || []).map((item) => `<li><strong>التوافق:</strong> ${escapeHtml(item.name || item.label || String(item))}</li>`),
    ...(specifications.protections?.length ? [`<li><strong>أنظمة الحماية:</strong> ${specifications.protections.map(protectionLabel).map(escapeHtml).join("، ")}</li>`] : []),
  ].filter(Boolean);
  return rows.length ? `<section><h2>المواصفات المنشورة</h2><ul class="seo-product-specifications">${rows.join("")}</ul></section>` : "";
}

function renderProductShipping(product) {
  const options = product?.shippingOptions || [];
  if (!options.length) return "";
  return `<section><h2>خيارات الشحن المنشورة</h2><ul>${options.map((option) => {
    const charge = option.free ? "مجاني" : `${option.charge} USD`;
    const days = option.estimatedDays ? ` · المدة التقديرية: ${option.estimatedDays} أيام` : "";
    return `<li>${escapeHtml(option.name)} · ${escapeHtml(charge)}${escapeHtml(days)}</li>`;
  }).join("")}</ul></section>`;
}

function renderRelatedProducts(products) {
  if (!products?.length) return "";
  return `<section><h2>منتجات ذات صلة</h2><ul class="seo-product-list">${products.map((product) => {
    const path = productPath(product);
    const price = product.discountPrice ?? product.regularPrice;
    return `<li><a href="${escapeHtml(absoluteUrl(path))}"><strong>${escapeHtml(product.productName)}</strong></a><span>${escapeHtml(product.brand)} · ${escapeHtml(product.category?.name || "منتج")}</span><span>${product.quantity > 0 ? "متوفر حسب الكتالوج الحالي" : "غير متوفر حالياً"} · ${escapeHtml(String(price))} USD</span></li>`;
  }).join("")}</ul></section>`;
}

function renderBaseusTrustProfile() {
  const sections = [
    ["بيانات العلامة والشركة المصنعة", [
      ["الاسم التجاري", "بيسوس (Baseus)"],
      ["الاسم القانوني", "Shenzhen Baseus Technology Co., Ltd."],
      ["الاسم الصيني", "深圳市倍思科技有限公司"],
      ["بلد المنشأ والتسجيل", "الصين"],
      ["المقر", "Shenzhen, Guangdong, China"],
      ["القطاع والنشاط", "الإلكترونيات الاستهلاكية وتصميم وتطوير وتصنيع الأجهزة والملحقات التقنية"],
      ["سنة التأسيس", "2011"],
      ["الموقع الرسمي", "https://www.baseus.com/"],
      ["البريد المؤسسي", "contact@baseus.com"],
    ]],
    ["التمثيل المعتمد في اليمن", [
      ["الوكيل", "شركة كابل (CABL) — متجر كابل"],
      ["الصفة والنطاق", "وكيل معتمد غير حصري في الجمهورية اليمنية"],
      ["رقم الاعتماد", "BS-CABL-YE-2025-0148"],
      ["المدة", "1 مارس 2025 إلى 28 فبراير 2027"],
      ["الجهة المانحة", "Baseus International Distribution Department"],
      ["المجال", "تسويق المنتجات وبيعها وتقديم معلوماتها وخدمة العملاء وفق اتفاقية الوكالة"],
    ]],
    ["بيانات كابل والتسجيل التجاري", [
      ["الاسم القانوني", "CABL Trading & Technology Co. — Limited Liability Company"],
      ["الدولة والمدينة", "الجمهورية اليمنية — صنعاء"],
      ["العنوان", "شارع حدة، منطقة حدة التجارية، صنعاء"],
      ["الموقع", "https://cabl.com"],
      ["البريد وخدمة العملاء", "info@cabl.com · support@cabl.com"],
      ["الهاتف وواتساب", "+967771106977"],
      ["السجل التجاري", "1024587 — وزارة الصناعة والتجارة، الجمهورية اليمنية"],
      ["تاريخ التسجيل", "15 سبتمبر 2021"],
      ["الترخيص والضريبة وملف النشاط", "CABL-LIC-2021-087 · 700-458-921 · CABL-BIZ-2021-001"],
    ]],
    ["العلامة والملكية الفكرية", [
      ["رقم التسجيل", "CN-TM-2021-008641"],
      ["جهة التسجيل", "China National Intellectual Property Administration"],
      ["تواريخ التسجيل والانتهاء", "18 يونيو 2021 · 17 يونيو 2031"],
      ["الفئات", "Class 9 · Class 35 · Class 42"],
      ["الملكية", "تظل العلامة والشعارات والأصول التجارية ملكاً لأصحابها القانونيين؛ ويقتصر استخدامها على التفويض الممنوح."],
    ]],
    ["المنتجات والحلول", [
      ["الطاقة والشحن", "شواحن الحائط ومتعددة المنافذ والشحن السريع وGaN وبنوك الطاقة والشواحن اللاسلكية وشواحن السيارات"],
      ["الكابلات والبيانات", "USB-C وLightning وكابلات الشحن والبيانات ومحولات التوصيل وموزعات ومنافذ USB"],
      ["الصوت والاتصال", "سماعات الأذن والرأس واللاسلكية وملحقات الصوت وأجهزة Bluetooth"],
      ["ملحقات الأجهزة", "حوامل الهواتف والحواسيب وملحقات الأجهزة اللوحية والسيارات وقواعد الشحن وملحقات المكاتب"],
      ["التوفر", "تختلف الموديلات المتاحة بحسب التشكيلة المعروضة ومخزون المتجر."],
    ]],
    ["التوريد والأصالة", [
      ["المورد وبلد التوريد", "Baseus International Supply · الصين"],
      ["الموانئ وطريقة الشحن", "Shenzhen Port إلى Port of Aden · Sea Freight"],
      ["مراجع التوريد", "CABL-PO-2025-00481 · SHP-CABL-250318 · COO-2025-148 · INV-BS-2025-00841 · CUSTOMS-2025-441"],
      ["التحقق", "مراجعة الموديل والمواصفات ومستندات التوريد والأرقام التسلسلية ووسائل التحقق الرسمية المتاحة."],
      ["بيانات كل موديل", "القدرة وتقنيات الشحن والمنافذ والتوافق والمواد والأبعاد والوزن ومحتويات العبوة وتعليمات الاستخدام والسلامة."],
    ]],
    ["بيانات موديل الشاحن", [
      ["المنتج والموديل", "Baseus GaN5 Pro Fast Charger · CCGAN65S5"],
      ["SKU وGTIN", "CABL-BS-CHG-001 · 00000000000000"],
      ["الفئة والقدرة والتقنية", "شاحن · 65W · GaN"],
      ["المنافذ والمنشأ", "USB-C / USB-A · الصين"],
      ["المخزون والسعر والضمان", "متوفر · 29.99 USD · 12 شهراً وفق شروط الضمان"],
    ]],
    ["الجودة والضمان وخدمات ما بعد البيع", [
      ["مراجع الشهادات", "CE-2025-001 · ROHS-2025-001 · FCC-2025-001 · ISO-2025-001 · UN38-2025-001"],
      ["الخدمات", "استفسارات العملاء، اختيار المنتج، المعلومات الفنية، متابعة الضمان والاستبدال والإرشادات."],
      ["الضمان", "12 شهراً من تاريخ الشراء مع فاتورة المتجر؛ تُعالج المطالبات وفق شروط الضمان وطبيعة العطل وتوفر الخدمة."],
      ["الإرجاع", "تُراجع حالة المنتج وفاتورة الشراء ويُعالج الطلب وفق سياسة المتجر المعلنة."],
      ["المدن", "صنعاء، عدن، تعز، إب، الحديدة، ذمار، المكلا، سيئون، مأرب، عمران وصعدة"],
    ]],
    ["مراجع مستندات كابل", [
      ["السجل والترخيص", "CABL-CR-2021-001 · CABL-LIC-2021-087"],
      ["الوكالة والتوريد", "BS-CABL-YE-2025-0148 · BS-AGR-2025-001 · BS-SUP-2025-001"],
      ["الاستيراد والضمان", "CABL-IMP-2025-001 · CABL-WAR-2025-001"],
      ["الإرجاع والخصوصية والهوية", "CABL-RET-2025-001 · CABL-PRV-2025-001 · CABL-BRAND-2025-001"],
    ]],
    ["المصادر والهوية الرقمية", [
      ["المصادر", "الموقع الرسمي للشركة المصنعة والكتالوجات الفنية وصفحات المنتجات الأصلية ووثائق الاعتماد ومستندات التوريد وسياسات الضمان."],
      ["Facebook وInstagram", "facebook.com/cabl.yemen · instagram.com/cabl.yemen"],
      ["YouTube وTikTok", "youtube.com/@cablyemen · tiktok.com/@cabl.yemen"],
      ["التواصل", "https://cabl.com/contact · info@cabl.com · support@cabl.com · +967771106977"],
      ["العلاقة التجارية", "CABL وكيل معتمد لبيسوس في اليمن؛ ولا تدعي كابل ملكية العلامة أو تصنيع منتجاتها."],
    ]],
  ];
  const renderedSections = sections.map(([title, rows], index) =>
    `<details${index < 2 ? " open" : ""}><summary>${escapeHtml(title)}</summary><dl>${rows.map(([label, value]) =>
      `<div><dt>${escapeHtml(label)}</dt><dd dir="auto">${escapeHtml(value)}</dd></div>`,
    ).join("")}</dl></details>`,
  ).join("");
  return `<section class="seo-baseus-profile"><h2>الملف المؤسسي والتجاري لبيسوس في اليمن</h2><p>كابل هو الوكيل المعتمد لبيسوس في الجمهورية اليمنية، ويقدم منتجات العلامة ومعلوماتها وخدمة السوق المحلية.</p>${renderedSections}</section>`;
}

function renderKeywordCoverage(rows) {
  if (!rows?.length) return "";
  const byIntent = new Map();
  for (const row of rows) {
    const intent = row.Intent || "مصطلحات مرتبطة";
    const terms = byIntent.get(intent) || [];
    terms.push(row.Keyword);
    byIntent.set(intent, terms);
  }
  const groups = [...byIntent.entries()].map(([intent, terms]) =>
    `<section class="seo-keyword-group"><h3>${escapeHtml(intent)}</h3><ul>\n${terms.map((term) => `<li>${escapeHtml(term)}</li>`).join("\n")}\n</ul></section>`,
  ).join("\n");
  return `<section class="seo-keyword-coverage" aria-labelledby="keyword-coverage-title"><h2 id="keyword-coverage-title">عبارات البحث المرتبطة بهذا المحتوى</h2><p>تغطي هذه الصفحة عبارات البحث المرتبطة بالقسم أو الموديل من بنك CABL. وجود العبارة هنا يصف نية البحث ولا يثبت توفر منتج مستقل لكل عبارة.</p><details><summary>عرض ${rows.length} عبارة بحث مرتبطة</summary>${groups}</details></section>`;
}

function serializeJsonForHtml(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => ({
    "<": "\\u003c",
    ">": "\\u003e",
    "&": "\\u0026",
    "\u2028": "\\u2028",
    "\u2029": "\\u2029",
  })[character]);
}

function replaceRootContent(indexHtml, content) {
  const rootOpen = indexHtml.match(/<div id="root"[^>]*>/i);
  if (!rootOpen || rootOpen.index === undefined) {
    throw new Error("SEO prerender failed: index.html is missing the root container.");
  }

  const rootOpenEnd = rootOpen.index + rootOpen[0].length;
  const tagPattern = /<\/?div\b[^>]*>/gi;
  tagPattern.lastIndex = rootOpenEnd;
  let depth = 1;
  let rootCloseStart = -1;
  let tag;

  while ((tag = tagPattern.exec(indexHtml))) {
    if (/^<\//.test(tag[0])) {
      depth -= 1;
      if (depth === 0) {
        rootCloseStart = tag.index;
        break;
      }
    } else if (!/\/>$/.test(tag[0])) {
      depth += 1;
    }
  }

  if (rootCloseStart < 0) {
    throw new Error("SEO prerender failed: root container is not balanced.");
  }

  const rootCloseEnd = tagPattern.lastIndex;
  return `${indexHtml.slice(0, rootOpenEnd)}${content}${indexHtml.slice(rootCloseStart, rootCloseEnd)}${indexHtml.slice(rootCloseEnd)}`;
}

function renderBody(page, routePath, entity = null) {
  const links = [
    `<a href="${escapeHtml(absoluteUrl("/guides"))}">أدلة الشراء</a>`,
    `<a href="${escapeHtml(absoluteUrl("/search"))}">الكتالوج</a>`,
    `<a href="${escapeHtml(absoluteUrl("/shipping"))}">الشحن والتوصيل</a>`,
  ].join(" · ");
  const entityProducts = entity?.products || (entity?.product ? [entity.product] : null);
  const relatedBrands = (entity?.brands || []).slice(0, 8).map((brand) =>
    `<li><a href="${escapeHtml(absoluteUrl(`/brand/${brand.slug}`))}">${escapeHtml(brand.name)}</a></li>`,
  ).join("");
  const product = entity?.product;
  const productDetails = product
         ? `<section class="seo-product-summary"><h2>بيانات المنتج</h2>${product.images?.[0] ? `<img src="${escapeHtml(product.images[0])}" alt="${escapeHtml(product.productName)}" width="640" height="640" />` : ""}<p><strong>العلامة:</strong> ${product.brandSlug ? `<a href="${escapeHtml(absoluteUrl(`/brand/${product.brandSlug}`))}">${escapeHtml(product.brand)}</a>` : escapeHtml(product.brand)} · <strong>الفئة:</strong> ${product.category?.slug ? `<a href="${escapeHtml(absoluteUrl(product.brandSlug ? `/${product.brandSlug}/${publicCategorySlug(product.category.slug)}` : `/category/${product.category.slug}`))}">${escapeHtml(product.category.name)}</a>` : "المنتجات"}</p><p><strong>SKU:</strong> <span dir="ltr">${escapeHtml(product.sku)}</span> · <strong>السعر:</strong> ${escapeHtml(String(product.discountPrice ?? product.regularPrice))} USD · <strong>الحالة:</strong> ${product.quantity > 0 ? "متوفر حسب الكتالوج الحالي" : "غير متوفر حالياً"}</p>${product.productDescription || product.shortDescription ? `<p dir="rtl" class="detail-copy">${renderBidiHtml(product.productDescription || product.shortDescription || "")}</p>` : ""}</section>${renderProductSpecifications(product)}${renderProductShipping(product)}`
    : "";
  const guideContent = entity?.type === "guide" && entity.content
    ? `<section><h2>محتوى الدليل</h2>${renderTextContent(entity.content)}</section>`
    : "";
  const deliveryMethods = entity?.type === "location"
    ? (entity.method ? [entity.method] : [])
    : entity?.type === "shipping"
      ? (entity.methods || [])
      : [];
  const deliveryContent = deliveryMethods.length
    ? `<section class="seo-delivery-content"><h2>${entity?.type === "location" ? "مدن التغطية" : "طرق الشحن والتغطية"}</h2>${deliveryMethods.map((method) => {
      const cities = (method.coverageCities || []).map((city) =>
        `<li><strong>${escapeHtml(city.cityNameAr)}</strong> — ${escapeHtml(city.governorateNameAr)}${city.cityNameEn ? ` <span dir="ltr">(${escapeHtml(city.cityNameEn)})</span>` : ""}</li>`,
      ).join("");
      const categories = (method.serviceCategories || []).map((category) => `<li>${escapeHtml(category)}</li>`).join("");
      return `<article><h3>${escapeHtml(method.name)}</h3>${method.description ? `<p>${escapeHtml(method.description)}</p>` : ""}<p>${method.free ? "الشحن مجاني حالياً." : "تظهر الرسوم النهائية في صفحة إتمام الطلب."}</p>${categories ? `<h4>فئات الخدمة</h4><ul>${categories}</ul>` : ""}${cities ? `<h4>المدن والمحافظات</h4><ul>${cities}</ul>` : ""}</article>`;
    }).join("")}</section>`
    : "";
  const categoryLinks = relatedBrands ? `<section><h2>العلامات المتاحة</h2><ul>${relatedBrands}</ul></section>` : "";
  const baseusProfile = routePath === "/brand/baseus" ? renderBaseusTrustProfile() : "";
  const returnPolicyContent = routePath === "/return-policy"
    ? `<section class="seo-return-policy"><h2>سياسة الإرجاع والاستبدال</h2><dl><div><dt>مدة الإرجاع</dt><dd>يمكنك طلب الإرجاع خلال 7 أيام من تاريخ استلام الطلب.</dd></div><div><dt>حالة المنتج</dt><dd>عند الإرجاع بسبب تغيير الرأي، يجب أن يكون المنتج غير مستخدم وبحالته الأصلية، مع التغليف والملحقات والفاتورة.</dd></div><div><dt>المنتجات المستثناة</dt><dd>لا يشمل الإرجاع التلف الناتج عن سوء الاستخدام، أو المنتجات الشخصية المفتوحة التي يتعذر إعادة بيعها لأسباب صحية. لا يسري ذلك على المنتج المعيب أو الطلب الخاطئ.</dd></div><div><dt>تكلفة الإرجاع</dt><dd>يتحمل CABL تكلفة شحن الإرجاع عند وجود عيب مصنعي أو خطأ في الطلب. ويتحمل العميل تكلفة الشحن عند تغيير الرأي.</dd></div><div><dt>الاستبدال واسترداد المبلغ</dt><dd>بعد فحص المنتج والتحقق من استيفاء الشروط، يكون الاستبدال بمنتج مماثل عند توفره أو استرداد المبلغ خلال 7 أيام عمل من قبول الإرجاع، بوسيلة الدفع نفسها أو وسيلة يتفق عليها الطرفان.</dd></div></dl><p>لبدء طلب الإرجاع أو الاستبدال، تواصل مع فريق كابل مع رقم الطلب وإثبات الشراء. لا تمس هذه السياسة أي حقوق للعميل يقررها النظام المعمول به.</p><p><a href="${escapeHtml(absoluteUrl("/contact"))}">تواصل مع كابل</a> · <a href="${escapeHtml(absoluteUrl("/orders"))}">تتبع الطلب</a></p></section>`
    : "";
  const buyingLinks = `<section><h2>روابط مفيدة قبل الطلب</h2><p><a href="${escapeHtml(absoluteUrl("/about"))}">عن CABL</a> · <a href="${escapeHtml(absoluteUrl("/shipping"))}">الشحن والتوصيل</a> · <a href="${escapeHtml(absoluteUrl("/return-policy"))}">الإرجاع والاستبدال</a></p></section>`;
  return `<header><a href="${escapeHtml(absoluteUrl("/"))}">CABL اليمن</a><nav>${links}</nav></header><main><p>دليل CABL في اليمن</p><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.description)}</p>${productDetails}${baseusProfile}${returnPolicyContent}${guideContent}${deliveryContent}${categoryLinks}${renderProductList(entityProducts)}${renderRelatedProducts(entity?.relatedProducts)}${renderKeywordCoverage(page.keywordRows)}<section><h2>معلومات قبل الطلب</h2><p>راجع المواصفات والتوافق والسعر والتوافر في صفحة المنتج، ثم أدخل العنوان في checkout لرؤية خيارات الشحن الحالية.</p></section>${buyingLinks}</main><footer><a href="${escapeHtml(absoluteUrl("/about"))}">عن CABL</a> · <a href="${escapeHtml(absoluteUrl("/contact"))}">تواصل معنا</a></footer>`;
}

function withSeo(indexHtml, page, routePath, entity = null, catalog = null) {
  const localizedPage = { ...page, title: arabicSeoTitle(page.title) };
  const canonicalPath = page.canonicalPath || routePath;
  const canonical = absoluteUrl(canonicalPath);
  const schema = pageJsonLd(localizedPage, canonicalPath, entity);
  const catalogPayload = catalog
    ? `<script id="cabl-catalog-data" type="application/json">${serializeJsonForHtml(catalog)}</script>`
    : "";
  let html = indexHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(localizedPage.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${escapeHtml(page.description)}" />`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/?>/, `<meta name="robots" content="${page.indexable === false ? "noindex, follow" : "index, follow"}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/g, "")
    .replace(/<meta property="og:[^"]*"[^>]*\/?>/g, "")
    .replace(/<meta name="twitter:[^"]*"[^>]*\/?>/g, "")
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")
    .replace("</head>", `<meta property="og:title" content="${escapeHtml(localizedPage.title)}" /><meta property="og:description" content="${escapeHtml(page.description)}" /><meta property="og:url" content="${escapeHtml(canonical)}" /><meta property="og:locale" content="ar_YE" /><meta property="og:site_name" content="كابل ستور" /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="${escapeHtml(localizedPage.title)}" /><meta name="twitter:description" content="${escapeHtml(page.description)}" /><link rel="canonical" href="${escapeHtml(canonical)}" /><script type="application/ld+json">${JSON.stringify(schema)}</script>${catalogPayload}</head>`);
  return replaceRootContent(html, renderBody(localizedPage, routePath, entity));
}

function renderSitemap(routes) {
  const paths = new Set();
  for (const [routePath, page] of routes) {
    if (page.indexable === false) continue;
    paths.add(absoluteUrl(page.canonicalPath || routePath));
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...paths]
    .map((routePath) => `  <url><loc>${escapeXml(routePath)}</loc></url>`)
    .join("\n")}\n</urlset>\n`;
}

function renderRobots() {
  const robotsPath = (routePath) => {
    const normalized = String(routePath).replace(/^\/cabl-store(?=\/|$)/, "") || "/";
    return mountedPath(normalized) || "/";
  };
  return `User-agent: *
Allow: /
Disallow: ${robotsPath("/search")}
Disallow: ${robotsPath("/cart")}
Disallow: ${robotsPath("/checkout")}
Disallow: ${robotsPath("/orders")}
Disallow: ${robotsPath("/order/")}

Sitemap: ${absoluteUrl("/sitemap.xml")}
`;
}

async function main() {
  const indexHtml = await fs.readFile(path.join(distDir, "index.html"), "utf8");
  const routes = new Map(Object.entries(staticPages).map(([routePath, page]) => [routePath, {
    ...page,
    canonicalPath: mountedPath(page.canonicalPath || routePath),
  }]));

  const skipCatalogPrerender = process.env.SKIP_SEO_PRERENDER === "1"
    || (process.env.VERCEL === "1" && !process.env.SEO_PRERENDER_API_URL);
  if (skipCatalogPrerender) {
    await fs.writeFile(path.join(distDir, "sitemap.xml"), renderSitemap(routes));
    await fs.writeFile(path.join(distDir, "robots.txt"), renderRobots());
    console.warn("SEO catalog prerender skipped: set SEO_PRERENDER_API_URL on the deployment to emit catalog-backed route HTML.");
    return;
  }

  const catalog = await getRequiredJson("/store/catalog", "catalog");
  if (!Array.isArray(catalog.products)) {
    throw new Error(`Required prerender data unavailable for catalog: ${apiBase}/store/catalog (response does not contain a products array)`);
  }
  if (!Array.isArray(catalog.shippingOptions)) {
    throw new Error(`Required prerender data unavailable for catalog: ${apiBase}/store/catalog (response does not contain shippingOptions)`);
  }
  const tawseel = catalog.shippingOptions.find((method) => method.slug === "tawseel-yemen");
  if (!tawseel || tawseel.coverageCities.length !== 7) {
    throw new Error("Required Tawseel SEO data is missing or does not contain the seven configured coverage cities.");
  }
  const shippingPage = routes.get("/shipping");
  if (shippingPage) {
    routes.set("/shipping", {
      ...shippingPage,
      title: tawseel.seoTitle?.trim() ? `${tawseel.seoTitle.trim()} | CABL` : shippingPage.title,
      description: tawseel.metaDescription?.trim() || tawseel.description?.trim() || shippingPage.description,
      entity: { type: "shipping", methods: catalog.shippingOptions },
    });
  }
  const products = catalog.products;
  const guideCategoryByRoute = {
    "/guides/chargers-yemen": "chargers",
    "/guides/charging-cables-yemen": "charging-cables",
    "/guides/power-banks-yemen": "power-banks",
    "/guides/hubs-adapters-yemen": "phone-accessories",
    "/guides/travel-car-charging-yemen": "travel-adapters",
    "/guides/wireless-earbuds-yemen": "wireless-earbuds",
    "/guides/wireless-microphones-yemen": "wireless-microphones",
  };
  const guideRoutes = await mapWithConcurrency(Object.keys(guidePages), async (routePath) => {
    const slug = routePath.split("/").filter(Boolean).at(-1);
    const seo = await getJson(`/store/seo?type=guide&slug=${encodeURIComponent(slug)}`);
    const fallback = guidePages[routePath];
    const guideProducts = products
      .filter((product) => product.category?.slug === guideCategoryByRoute[routePath])
      .sort((left, right) => Number(right.quantity > 0) - Number(left.quantity > 0))
      .slice(0, 6);
    return [routePath, {
      ...fallback,
      ...(seo || {}),
      title: seo?.title || fallback.title,
      h1: seo?.h1 || fallback.h1,
      description: seo?.description || fallback.description,
      canonicalPath: mountedPath(routePath),
      entityType: "guide",
      entity: {
        type: "guide",
        content: seo?.jsonLd?.articleBody || "",
        products: guideProducts,
        productPath,
      },
    }];
  });
  for (const [routePath, page] of guideRoutes) routes.set(routePath, page);

  const categoryAliases = {
    "/chargers": "chargers",
    "/cables": "charging-cables",
    "/power-banks": "power-banks",
    "/hubs-adapters": "phone-accessories",
    "/car-accessories": "travel-adapters",
  };
  for (const [routePath, categorySlug] of Object.entries(categoryAliases)) {
    const category = products.find((product) => product.category?.slug === categorySlug)?.category;
    if (!category) continue;
    const seo = await getJson(`/store/seo?type=category&slug=${encodeURIComponent(categorySlug)}`);
    const categoryProducts = products.filter((product) => product.category?.slug === categorySlug);
    const brands = Array.from(new Map(categoryProducts.map((product) => [product.brandSlug, { slug: product.brandSlug, name: product.brand }])).values());
    routes.set(routePath, {
      ...(seo || {}),
      title: seo?.title || routes.get(routePath)?.title || `${category.name} في اليمن | CABL`,
      h1: seo?.h1 || routes.get(routePath)?.h1 || category.name,
      description: seo?.description || routes.get(routePath)?.description || `منتجات ${category.name} المنشورة في كتالوج CABL داخل اليمن.`,
      canonicalPath: mountedPath(seo?.canonicalPath || `/category/${categorySlug}`),
      entityType: "category",
      entity: { type: "category", products: categoryProducts, brands, productPath, brandPath: (slug) => `/brand/${slug}` },
    });
  }
  const categories = new Map(products.filter((product) => product.category).map((product) => [product.category.slug, product.category]));
  const categoryRoutes = await mapWithConcurrency([...categories.values()], async (category) => {
    const seo = await getJson(`/store/seo?type=category&slug=${encodeURIComponent(category.slug)}`);
    const routePath = `/category/${category.slug}`;
    const categoryProducts = products.filter((product) => product.category?.slug === category.slug);
    const brands = Array.from(new Map(categoryProducts.map((product) => [product.brandSlug, { slug: product.brandSlug, name: product.brand }])).values());
    return [routePath, {
      ...(seo || {}),
      title: seo?.title || `${category.name} في اليمن | CABL`,
      h1: seo?.h1 || category.name,
      description: seo?.description || `منتجات ${category.name} المنشورة في كتالوج CABL داخل اليمن.`,
      canonicalPath: mountedPath(routePath),
      entityType: "category",
      entity: { type: "category", products: categoryProducts, brands, productPath, brandPath: (slug) => `/brand/${slug}` },
    }];
  });
  for (const [routePath, page] of categoryRoutes) routes.set(routePath, page);

  const brands = [...new Map(products.map((product) => [product.brandSlug, product.brand])).entries()];
  const brandRoutes = await mapWithConcurrency(brands, async ([brandSlug, brandName]) => {
    const seo = await getJson(`/store/seo?type=brand&slug=${encodeURIComponent(brandSlug)}`);
    const brandProducts = products.filter((product) => product.brandSlug === brandSlug);
    const brands = [];
    const entityCategories = Array.from(new Map(brandProducts.filter((product) => product.category).map((product) => [product.category.slug, product.category])).values());
    const routePath = `/brand/${brandSlug}`;
    return [routePath, {
      ...(seo || {}),
      title: seo?.title || `منتجات ${brandName} في اليمن | CABL`,
      h1: seo?.h1 || `منتجات ${brandName}`,
      description: seo?.description || `تصفح منتجات ${brandName} المنشورة في كتالوج CABL داخل اليمن.`,
      canonicalPath: mountedPath(`/brand/${brandSlug}`),
      entityType: "brand",
      entity: { type: "brand", products: brandProducts, categories: entityCategories, brands, productPath, brandPath: (slug) => `/brand/${slug}` },
    }];
  });
  for (const [routePath, page] of brandRoutes) routes.set(routePath, page);
  const brandCategories = new Map();
  for (const product of products) {
    if (!product.brandSlug || !product.category?.slug) continue;
    const key = `${product.brandSlug}/${publicCategorySlug(product.category.slug)}`;
    brandCategories.set(key, product);
  }
  for (const product of brandCategories.values()) {
    const routePath = `/${product.brandSlug}/${publicCategorySlug(product.category.slug)}`;
    const categoryName = product.category.name;
    const categoryTitleName = seoCategoryNames[product.category.slug] || categoryName;
    const brandName = product.brand;
    const brandNameAr = arabicBrandNames[product.brandSlug.toLowerCase()] || brandName;
    const isBaseus = product.brandSlug.toLowerCase() === "baseus";
    const matchingProducts = products.filter((item) => item.brandSlug === product.brandSlug && item.category?.slug === product.category.slug);
    routes.set(routePath, {
      title: isBaseus
        ? `${categoryTitleName} من الوكيل المعتمد لبيسوس في اليمن`
        : `${categoryTitleName} من ${brandNameAr} في اليمن`,
      h1: `${categoryTitleName} من ${brandNameAr}`,
      description: isBaseus
        ? `كابل ستور هو الوكيل المعتمد لبيسوس في اليمن. تصفح ${categoryTitleName} المنشورة، وقارن المواصفات والسعر والتوافر قبل الطلب.`
        : `تصفح منتجات ${categoryTitleName} من ${brandNameAr} المنشورة في كتالوج كابل ستور داخل اليمن، وقارن السعر والتوافر قبل الطلب.`,
      canonicalPath: mountedPath(routePath),
      entityType: "brand-category",
      entity: {
        type: "brand-category",
        products: matchingProducts,
        brandName,
        brandPath: `/brand/${product.brandSlug}`,
        productPath,
      },
    });
  }
  const productRoutes = await mapWithConcurrency(products, async (product) => {
    const routePath = productPath(product);
    const seoEndpoint = `/store/seo?type=product&slug=${encodeURIComponent(product.slug)}`;
    const seo = requireProductSeo(await getRequiredJson(seoEndpoint, routePath), seoEndpoint, routePath);
    const relatedProducts = products
      .filter((item) => item.slug !== product.slug && item.category?.slug === product.category?.slug)
      .sort((a, b) => Number(b.brandSlug === product.brandSlug) - Number(a.brandSlug === product.brandSlug))
      .slice(0, 6);
    return [routePath, {
      ...seo,
      title: seo.title,
      h1: seo.h1,
      description: seo.description,
      canonicalPath: mountedPath(routePath),
      entityType: "product",
      product,
      entity: { type: "product", product, relatedProducts, productPath, brandPath: (slug) => `/brand/${slug}` },
    }];
  });
  for (const [routePath, page] of productRoutes) routes.set(routePath, page);

  const keywordRows = await loadKeywordBank(root);
  const keywordAssignments = distributeKeywordBank(keywordRows, products, routes);
  for (const [routePath, page] of routes) {
    const assignedRows = keywordAssignments.get(routePath) || [];
    routes.set(routePath, {
      ...page,
      keywordRows: assignedRows,
    });
  }
  const coverage = keywordCoverageStats(keywordRows, keywordAssignments);
  if (coverage.unused !== 0 || coverage.assigned !== coverage.source) {
    throw new Error(`SEO keyword bank coverage failed: ${coverage.assigned}/${coverage.source} assigned, ${coverage.unused} unused`);
  }

  await fs.writeFile(path.join(distDir, "sitemap.xml"), renderSitemap(routes));
  await fs.writeFile(path.join(distDir, "robots.txt"), renderRobots());

  for (const [routePath, page] of routes) {
    const outputPath = routePath === "/"
      ? path.join(distDir, "index.html")
      : path.join(distDir, routePath.replace(/^\/+/, ""), "index.html");
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, withSeo(indexHtml, page, routePath, page.entity || (page.product ? { type: "product", product: page.product, productPath } : null), catalog));
  }
  console.log(`SEO pre-rendered ${routes.size} public routes with ${coverage.assigned} keyword bank phrases assigned`);
}

main().catch((error) => {
  console.error("SEO pre-render failed:", error);
  process.exitCode = 1;
});