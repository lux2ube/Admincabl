import './_group.css';

const brands = ['Anker', 'Baseus', 'UGREEN', 'Vention'];
const products = [
  { brand: 'UGREEN', name: 'شاحن UGREEN Nexode Air USB-C بقدرة 45W', price: '١٥٬٥١٥ ر.ي', image: 'https://www.ugreen.com/cdn/shop/files/X840_95786_a6688d8f-677e-4f59-b366-7875a3642829.webp?v=1781761936&width=1445' },
  { brand: 'UGREEN', name: 'شاحن UGREEN Nexode بقدرة 65W مع كابل USB-C قابل للسحب', price: '١٩٬٢٦٠ ر.ي', image: 'https://www.ugreen.com/cdn/shop/files/5c5fe6b6bea7c9b286442ccc68fe5b04.png?v=1762321971&width=1445' },
];

function CategoryPage({ compact = false }: { compact?: boolean }) {
  return (
    <main className={`category-preview${compact ? ' category-compact' : ''}`} dir="rtl">
      <section className="category-landing-hero">
        <div className="container">
          <nav className="breadcrumbs"><span>الرئيسية</span><span>‹</span><span>الأقسام</span><span>‹</span><b>الشواحن</b></nav>
          <div className="category-landing-copy">
            <span className="eyebrow">اختيار الشاحن</span>
            <h1>الشواحن</h1>
            <p>شواحن USB-C وGaN بقدرات ومنافذ مختلفة من كتالوج CABL.</p>
          </div>
          <div className="category-hero-rail">
            <div><span>منتجات منشورة</span><strong>17</strong><small>من الكتالوج الحالي</small></div>
            <div><span>متاح الآن</span><strong>17</strong><small>قابل للإضافة للسلة</small></div>
          </div>
        </div>
      </section>
      <section className="category-brand-shortcuts">
        <div className="container">
          <div className="category-brand-shortcuts-heading">
            <div><span className="eyebrow">من العلامات المتاحة</span><h2>اختر علامة للمقارنة</h2></div>
            <span>روابط من المنتجات المنشورة في هذا القسم</span>
          </div>
          <div className="category-brand-shortcuts-list">{brands.map((brand) => <div className="category-brand-shortcut" key={brand}>{brand}<span>←</span></div>)}</div>
        </div>
      </section>
      <section className="category-shopping-section">
        <div className="container">
          <div className="category-shopping-heading"><span className="catalog-eyebrow">من الكتالوج الحالي</span><h2>الشواحن المتاحة الآن</h2><p>قارن المنتجات المنشورة حسب السعر والتوافر والبيانات الظاهرة قبل فتح صفحة المنتج.</p></div>
          <div className="product-grid">{products.map((product) => <article className="product-card" key={product.name}><div className="product-visual"><img src={product.image} alt="" /></div><div className="product-copy"><span className="product-brand">{product.brand}</span><strong className="product-title">{product.name}</strong><div className="product-meta"><strong>{product.price}</strong><button>أضف للسلة</button></div></div></article>)}</div>
        </div>
      </section>
    </main>
  );
}

export function Current() {
  return <CategoryPage />;
}
