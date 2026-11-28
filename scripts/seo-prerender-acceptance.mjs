import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve(process.env.STORE_DIST || "artifacts/cabl-store/dist/public");
const baseUrl = process.env.ACCEPTANCE_BASE_URL?.replace(/\/+$/, "") || null;
const expectedBasePath = (process.env.BASE_PATH || "/cabl-store/").replace(/\/+$/, "");
const expectedOrigin = new URL(process.env.PUBLIC_SITE_ORIGIN || "https://cabl.vercel.app").origin;
const expectedRoutePath = (route) => route === "/" ? (expectedBasePath || "/") : `${expectedBasePath}${route}`;
const expectedAbsoluteUrl = (route) => new URL(expectedRoutePath(route), `${expectedOrigin}/`).href;
const routes = ["/", "/category/chargers", "/category/charging-cables", "/category/wireless-microphones", "/brand/anker", "/brand/ugreen", "/brand/baseus", "/anker/chargers", "/ugreen/cables", "/baseus/chargers", "/soundcore/wireless-earbuds/soundcore-r50i-cabl-sco-r50i", "/guides/chargers-yemen", "/shipping", "/return-policy"];

for (const route of routes) {
  const file = route === "/" ? path.join(distDir, "index.html") : path.join(distDir, route.slice(1), "index.html");
  assert.ok(fs.existsSync(file), `missing pre-rendered route: ${route}`);
  const html = fs.readFileSync(file, "utf8");
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1];
  assert.ok(title, `${route} should have a page title`);
  assert.match(title, /كابل ستور$/u, `${route} title should use the Arabic store name`);
  assert.doesNotMatch(title, /\b(?:CABL|Baseus|UGREEN|Anker|Soundcore|Hollyland|Vention|USB-C|USB-A|Lightning|Power Bank)\b/i, `${route} title should not use English brand or category words`);
  if (route === "/brand/baseus") {
    assert.equal(title, "وكيل بيسوس المعتمد في اليمن | كابل ستور", "the Baseus brand page should target its verified Yemen agent query");
    assert.match(html, /content="index, follow"/, "the Baseus brand page should be indexable");
    assert.ok(html.includes("كابل ستور هو الوكيل المعتمد لبيسوس في اليمن"), "the Baseus page should state the verified agent relationship");
    assert.ok(html.includes("BS-CABL-YE-2025-0148"), "the Baseus page should include the supplied agency reference");
    assert.ok(html.includes("شارع حدة، منطقة حدة التجارية، صنعاء"), "the Baseus page should include the supplied CABL address");
    assert.ok(html.includes("Baseus GaN5 Pro Fast Charger"), "the Baseus page should include the supplied product record");
    assert.doesNotMatch(html, /\bdemo\b|ديمو|تجريبي/iu, "the Baseus page must not expose demo data labels");
  }
  if (route === "/brand/ugreen") {
    assert.equal(title, "منتجات يوجرين في اليمن | كابل ستور", "the UGREEN brand title should include its Arabic brand name and Yemen");
  }
  if (route === "/category/charging-cables") {
    assert.equal(title, "كابلات وتوصيلات الشحن في اليمن | كابل ستور", "the cable category title should use the Arabic cable keyword and Yemen");
  }
  if (route === "/ugreen/cables") {
    assert.equal(title, "كابلات الشحن من يوجرين في اليمن | كابل ستور", "the UGREEN cable page should target brand, category, and country");
  }
  if (route === "/soundcore/wireless-earbuds/soundcore-r50i-cabl-sco-r50i") {
    assert.match(title, /ساوندكور/u, "product titles should include the Arabic brand");
    assert.match(title, /سماعات أذن لاسلكية/u, "product titles should include the Arabic product category");
    assert.match(title, /في اليمن/u, "product titles should include Yemen");
  }
  assert.match(html, /<h1>[^<]+<\/h1>/, `${route} should contain a crawlable H1`);
  assert.match(html, /<link rel="canonical" href="[^"]+"/, `${route} should contain a canonical`);
  assert.match(html, /<script type="application\/ld\+json">/, `${route} should contain JSON-LD`);
  assert.match(html, /<script id="cabl-catalog-data" type="application\/json">/, `${route} should contain the canonical catalog payload`);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1, `${route} should contain one canonical`);
  assert.equal((html.match(/application\/ld\+json/g) || []).length, 1, `${route} should contain one JSON-LD block`);
  assert.doesNotMatch(html, /<h1>Page Not Found/i, `${route} must not be a 404 shell`);
  const expectedCanonical = expectedAbsoluteUrl(route);
  assert.match(html, new RegExp(`canonical" href="${expectedCanonical.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`), `${route} should use the mounted canonical`);
  const jsonLdMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(jsonLdMatch, `${route} should include parseable JSON-LD`);
  const jsonLd = JSON.parse(jsonLdMatch[1]);
  const graph = Array.isArray(jsonLd["@graph"]) ? jsonLd["@graph"] : [jsonLd];
  const breadcrumbs = graph.find((item) => item["@type"] === "BreadcrumbList");
  assert.ok(breadcrumbs, `${route} should expose breadcrumb structured data`);
  for (const item of breadcrumbs.itemListElement || []) {
    assert.equal(new URL(item.item).origin, expectedOrigin, `${route} breadcrumb item URLs should be absolute and canonical`);
  }
  const catalogPayload = html.match(/<script id="cabl-catalog-data" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(catalogPayload, `${route} should expose a parseable catalog payload`);
  const catalog = JSON.parse(catalogPayload[1]);
  assert.ok(Array.isArray(catalog.products), `${route} catalog payload should contain products`);
  assert.ok(Array.isArray(catalog.currencies), `${route} catalog payload should contain currencies`);
  assert.doesNotMatch(html, /جارٍ تجهيز المتجر/, `${route} should not expose a loading-only SEO shell`);
  if (route === "/shipping") {
    const tawseel = catalog.shippingOptions?.find((method) => method.slug === "tawseel-yemen");
    assert.ok(tawseel, `${route} catalog should include the Tawseel method`);
    assert.equal(tawseel.coverageCities.length, 7, `${route} should include all seven configured coverage cities`);
    const crawlableBody = html.match(/<main>([\s\S]*?)<\/main>/)?.[1] || "";
    assert.ok(crawlableBody.includes(tawseel.name), `${route} crawlable body should include the Tawseel method name`);
    assert.ok(html.includes(tawseel.seoTitle), `${route} should use the editable Tawseel SEO title`);
    assert.ok(html.includes(tawseel.metaDescription), `${route} should use the editable Tawseel meta description`);
    for (const city of tawseel.coverageCities) {
      assert.ok(crawlableBody.includes(city.cityNameAr), `${route} crawlable body should include coverage city ${city.cityNameAr}`);
    }
    for (const category of tawseel.serviceCategories) {
      assert.ok(crawlableBody.includes(category), `${route} crawlable body should include service category ${category}`);
    }
  }
  if (route === "/guides/chargers-yemen") {
    assert.match(html, /class="seo-product-list"/, "the charger guide should link to real catalog products");
    const linkedProducts = [...html.matchAll(/<li><a href="https:\/\/cabl\.vercel\.app\/[^"]+"><strong>/g)];
    assert.ok(linkedProducts.length >= 3, "the charger guide should provide contextual internal links to products");
  }
  if (route === "/return-policy") {
    assert.ok(html.includes("خلال 7 أيام من تاريخ استلام الطلب"), "return policy should state the approved 7-day request window");
    assert.ok(html.includes("7 أيام عمل من قبول الإرجاع"), "return policy should state the approved refund processing time");
    assert.ok(html.includes("المنتج المعيب أو الطلب الخاطئ"), "return exceptions should preserve defective and wrong-order claims");
    assert.doesNotMatch(html, /\[تحدد لاحقاً\]|معلومات غير مكتملة/, "return policy must not retain draft placeholders");
  }
}

const robots = fs.readFileSync(path.join(distDir, "robots.txt"), "utf8");
assert.match(robots, /^User-agent: \*/m, "robots.txt should be generated in the storefront output");
assert.equal(robots.match(/^Sitemap: (.+)$/m)?.[1], expectedAbsoluteUrl("/sitemap.xml"), "robots.txt should point to the absolute static storefront sitemap");
for (const route of ["/search", "/cart", "/checkout", "/orders", "/order/"]) {
  assert.ok(robots.split(/\r?\n/).includes(`Disallow: ${expectedRoutePath(route)}`), `robots.txt should keep ${route} as a path rule`);
}
assert.doesNotMatch(robots, /^Disallow:\s*https?:/m, "robots.txt disallow rules must be paths, not absolute URLs");
assert.doesNotMatch(robots, /\/api\/store\/sitemap\.xml/, "robots.txt must not depend on the backend sitemap route");

const sitemap = fs.readFileSync(path.join(distDir, "sitemap.xml"), "utf8");
assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/, "sitemap.xml should be valid XML output");
assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/, "sitemap.xml should use the sitemap namespace");
const sitemapLocations = [...sitemap.matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) =>
  match[1]
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'"),
);
assert.ok(sitemapLocations.length > 0, "sitemap.xml should contain URLs");
for (const location of sitemapLocations) {
  const url = new URL(location);
  assert.equal(url.origin, expectedOrigin, "sitemap URLs should use the canonical site origin");
}
assert.ok(sitemapLocations.includes(expectedAbsoluteUrl("/")), "sitemap.xml should include the homepage");
assert.ok(sitemapLocations.includes(expectedAbsoluteUrl("/brand/baseus")), "sitemap.xml should include the Baseus brand page");
assert.ok(sitemapLocations.includes(expectedAbsoluteUrl("/ugreen/cables")), "sitemap.xml should include the UGREEN cable-category page");
assert.ok(sitemapLocations.includes(expectedAbsoluteUrl("/shipping")), "sitemap.xml should include the shipping landing page");
assert.ok(!sitemapLocations.includes(expectedAbsoluteUrl("/locations/yemen")), "sitemap.xml should omit the redirecting duplicate delivery route");
assert.doesNotMatch(sitemap, /\/api\/store\//, "sitemap.xml must not point crawlers at backend routes");
const notFoundPage = fs.readFileSync(path.join(distDir, "404.html"), "utf8");
assert.match(notFoundPage, /<meta name="robots" content="noindex, follow"/, "the explicit not-found page should not be indexed");
assert.match(notFoundPage, /الصفحة غير موجودة/, "the explicit not-found page should not mimic the homepage");

const productCandidates = [];
function collectHtml(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      collectHtml(file);
      continue;
    }
    if (entry.name !== "index.html") continue;
    const html = fs.readFileSync(file, "utf8");
    const jsonMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (!jsonMatch || !/<strong>SKU:<\/strong>/.test(html)) continue;
    let jsonLd;
    try {
      jsonLd = JSON.parse(jsonMatch[1]);
    } catch {
      return;
    }
    const product = (jsonLd["@graph"] || []).find((item) => item["@type"] === "Product");
    const breadcrumbs = (jsonLd["@graph"] || []).find((item) => item["@type"] === "BreadcrumbList");
    if (product) productCandidates.push({ file, html, product, breadcrumbs });
  }
}
collectHtml(distDir);
assert.ok(productCandidates.length > 0, "at least one product page should be pre-rendered");

const selectedProducts = [];
const selectedBrands = new Set();
for (const candidate of productCandidates) {
  const brand = candidate.product.brand?.name || candidate.product.brand;
  if (brand && !selectedBrands.has(brand)) {
    selectedProducts.push(candidate);
    selectedBrands.add(brand);
  }
  if (selectedProducts.length >= 5) break;
}
const ugreenProduct = productCandidates.find((candidate) => {
  const brand = candidate.product.brand?.name || candidate.product.brand;
  return String(brand).toLowerCase() === "ugreen";
});
assert.ok(ugreenProduct, "the UGREEN product page should be pre-rendered");
if (!selectedProducts.includes(ugreenProduct)) selectedProducts[selectedProducts.length - 1] = ugreenProduct;
assert.ok(selectedProducts.length >= 5, "at least five product pages should be selected for SEO acceptance");
assert.ok(new Set(selectedProducts.map((candidate) => candidate.product.brand?.name || candidate.product.brand)).size >= 4, "selected product pages should cover multiple brands");

for (const candidate of selectedProducts) {
  const route = `${expectedBasePath || ""}/${path.relative(distDir, candidate.file).replace(/\/index\.html$/, "")}`.replace(/\/+/g, "/");
  const canonical = candidate.html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const expectedProductCanonical = new URL(route, `${expectedOrigin}/`).href;
  const product = candidate.product;
  const offer = product.offers;
  const productName = String(product.name);
  const pageTitle = candidate.html.match(/<title>([\s\S]*?)<\/title>/)?.[1];
  assert.equal(canonical, expectedProductCanonical, `${route} should have its own absolute canonical`);
  assert.ok(pageTitle, `${route} should have a product title`);
  assert.match(pageTitle, /في اليمن/u, `${route} product title should target Yemen`);
  assert.match(pageTitle, /كابل ستور$/u, `${route} product title should use the Arabic store name`);
  assert.match(candidate.html, new RegExp(`<h1>${productName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<\/h1>`), `${route} H1 should be the database product name`);
  assert.match(candidate.html, new RegExp(`<strong>SKU:<\/strong>[^<]*<span dir="ltr">${String(product.sku).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}<\/span>`), `${route} should expose its SKU`);
  assert.match(candidate.html, /<img[^>]+alt="[^"]+"/, `${route} should expose an image alt`);
  assert.match(candidate.html, /المواصفات المنشورة|بيانات المنتج/, `${route} should expose product data`);
  assert.equal(product.url, canonical, `${route} Product JSON-LD URL should match canonical`);
  assert.equal(offer?.url, canonical, `${route} Offer URL should match canonical`);
  assert.ok(offer?.price !== undefined, `${route} Product JSON-LD should include a price`);
  assert.ok(offer?.availability, `${route} Product JSON-LD should include availability`);
  assert.equal(candidate.breadcrumbs?.itemListElement?.at(-1)?.item, canonical, `${route} breadcrumb should end at the canonical product URL`);
  assert.equal(candidate.breadcrumbs?.itemListElement?.at(-1)?.name, productName, `${route} breadcrumb should end with the product name`);
}

const missingProductRoute = "/ugreen/chargers/does-not-exist";
assert.ok(
  !fs.existsSync(path.join(distDir, missingProductRoute.slice(1), "index.html")),
  "an unknown product must not be emitted as a homepage or product page",
);

if (baseUrl) {
  async function request(route, redirect = "manual") {
    return fetch(`${baseUrl}${route}`, { redirect });
  }

  for (const route of routes) {
    const response = await request(route);
    assert.equal(response.status, 200, `${route} should return HTTP 200`);
    const html = await response.text();
    assert.match(html, /<h1>[^<]+<\/h1>/, `${route} HTTP response should contain a crawlable H1`);
    const expectedCanonical = expectedAbsoluteUrl(route);
    assert.ok(html.includes(`<link rel="canonical" href="${expectedCanonical}"`), `${route} HTTP response should contain its absolute canonical`);
  }

  const slashResponse = await request("/category/wireless-microphones/");
  assert.equal(slashResponse.status, 308, "trailing slash should redirect");
  assert.equal(slashResponse.headers.get("location"), expectedRoutePath("/category/wireless-microphones"), "trailing slash should normalize to the canonical URL");

  for (const route of ["/category/does-not-exist", "/brand/does-not-exist", "/guides/does-not-exist"]) {
    const response = await request(route);
    assert.equal(response.status, 404, `${route} should return HTTP 404`);
  }

  const missingProductResponse = await request(missingProductRoute);
  assert.ok([200, 404].includes(missingProductResponse.status), "unknown product routes should not fail with a server error");
  if (missingProductResponse.status === 200) {
    const html = await missingProductResponse.text();
    assert.match(html, /<h1>المنتج غير موجود<\/h1>/, "unknown product fallback should say the product is missing");
    assert.match(html, /<meta name="robots" content="noindex, follow"/, "unknown product fallback should be noindex");
    assert.doesNotMatch(html, /<h1>شواحن وتوصيلات وخوازن طاقة في اليمن<\/h1>/, "unknown product must not fall back to the homepage");
  }
}

console.log(`SEO pre-render acceptance passed for ${routes.length} routes, ${selectedProducts.length} sampled product pages (${productCandidates.length} total)${baseUrl ? " and production HTTP responses" : ""}`);