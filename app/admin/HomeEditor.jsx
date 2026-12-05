import Image from "next/image";
import { galleryPhotos } from "../lib/gallery";
import { homeContent, homeFields, orderedHomeItems, selectHomeProducts } from "../lib/home-content";
import { productImages } from "../lib/product-images";
import { deleteHomeSlide, retryCatalogMediaCleanup, saveHomeSection, saveHomeSlideOrder } from "./actions";
import DeleteProduct from "./DeleteProduct";
import EditorForm from "./EditorForm";
import HomeOrderFields from "./HomeOrderFields";
import ImagePicker from "./ImagePicker";

function HomeSectionForm({ section, settings, slideId, children }) {
  const newSlide = section === "slide" && !slideId;
  return (
    <EditorForm save={saveHomeSection}>
      <input type="hidden" name="section" value={section} />
      {slideId && <input type="hidden" name="slideId" value={slideId} />}
      {homeFields[section].map(([name, label, limit, , kind]) => (
        <label key={name}>{label}
          {kind === "textarea"
            ? <textarea name={name} maxLength={limit} defaultValue={settings[name]} rows={3} required />
            : <input name={name} type={kind ?? "text"} maxLength={limit} defaultValue={settings[name]} required />}
        </label>
      ))}
      {settings.image && (
        <figure className="admin-image-preview">
          <Image src={settings.image} alt={settings.alt} width={280} height={180} />
        </figure>
      )}
      {(settings.image || newSlide) && <ImagePicker
        label={newSlide ? "Slayt görseli" : "Yeni görsel (isteğe bağlı)"} required={newSlide} />}
      {children}
      <button className="button primary" type="submit">{newSlide ? "Slaytı ekle" : "Bölümü kaydet"}</button>
    </EditorForm>
  );
}

export default function HomeEditor({ catalog, status }) {
  const { hero, slides, contact, about, projects, products } = homeContent(catalog);
  const slideIds = slides.map(({ id }) => id);
  const photos = galleryPhotos(catalog);
  const published = catalog.products.filter(({ status }) => status === "published");
  const projectChoices = photos.map(({ id, src, title }, index) => ({
    id, src, label: `${index + 1}. ${title}`,
  }));
  const productChoices = published.map((item) => {
    const [image] = productImages(item);
    return { id: item.id, label: `${item.brand} · ${item.name} · ${item.model}`, src: image?.url, placeholder: image?.placeholder };
  }).sort((a, b) => a.label.localeCompare(b.label, "tr"));
  const projectIds = orderedHomeItems(photos, projects.ids, photos.filter(({ featured }) => featured)).map(({ id }) => id);
  const productIds = orderedHomeItems(published, products.ids, products.ids ? [] : selectHomeProducts({ ...catalog, products: published })).map(({ id }) => id);

  return (
    <div className="admin-home">
      {typeof status === "string" && <p className="admin-notice" role="status">{status === "saved" ? "Değişiklik kaydedildi." : status.slice(0, 200)}</p>}
      {catalog.pendingMediaDeletes?.length > 0 && (
        <form className="admin-notice admin-inline" action={retryCatalogMediaCleanup}>
          <input type="hidden" name="view" value="anasayfa" />
          <button className="admin-secondary" type="submit">Bekleyen Cloudinary temizliğini tekrar dene</button>
        </form>
      )}
      <section className="admin-panel">
        <h2>Ana sayfa üst slider’ı</h2>
        <p className="admin-home-location">Sayfanın en üstünde · Açılışta 1. slayt görünür</p>
        <div className="admin-home-carousel-tools">
          <details>
            <summary>Ortak üst etiketi düzenle</summary>
            <HomeSectionForm key={JSON.stringify(hero)} section="hero" settings={hero} />
          </details>
          <details>
            <summary>Slayt sırasını değiştir</summary>
            <EditorForm key={JSON.stringify(slideIds)} save={saveHomeSlideOrder}>
              <HomeOrderFields reorderOnly initialIds={slideIds}
                choices={slides.map(({ id, title, image }) => ({ id, label: title, src: image }))} />
              <button className="button primary" type="submit">Slayt sırasını kaydet</button>
            </EditorForm>
          </details>
          <details>
            <summary>+ Yeni slayt ekle</summary>
            <HomeSectionForm section="slide" settings={{}} />
          </details>
        </div>
        <div className="admin-home-slides">
          {slides.map((slide, index) => (
            <details key={slide.id} className="admin-home-slide">
              <summary>
                <span className="admin-home-slide-image">
                  <Image src={slide.image} alt="" fill sizes="76px" style={{ objectPosition: slide.objectPosition }} />
                </span>
                <span className="admin-home-slide-copy">
                  <span>{index === 0 ? "1. slayt · Açılış" : `${index + 1}. slayt`}</span>
                  <strong>{slide.title}</strong>
                </span>
              </summary>
              <div className="admin-home-slide-editor">
                <HomeSectionForm key={JSON.stringify(slide)} section="slide" settings={slide} slideId={slide.id} />
                <DeleteProduct id={slide.id} name={slide.title} action={deleteHomeSlide}
                  label="slaytı" location="carouselden" />
              </div>
            </details>
          ))}
        </div>
      </section>
      <section className="admin-panel">
        <h2>Ana sayfa ve İletişim bilgileri</h2>
        <p className="admin-home-location">İsimler ve telefonlar site genelinde güncellenir. E-posta ve adres ana sayfa ve İletişim sayfasında kullanılır.</p>
        <HomeSectionForm key={JSON.stringify(contact)} section="contact" settings={contact} />
      </section>
      <section className="admin-panel">
        <h2>Hakkımızda özeti</h2>
        <HomeSectionForm key={JSON.stringify(about)} section="about" settings={about} />
      </section>
      <section className="admin-panel">
        <h2>Projelerimiz carousel’i</h2>
        <p className="admin-home-location">Ana sayfada Hakkımızda bölümünden sonra · {projectIds.length} fotoğraf</p>
        <HomeSectionForm key={JSON.stringify([projects, projectIds])} section="projects" settings={projects}>
          <HomeOrderFields label="Galeriden fotoğraf seçin" choices={projectChoices} initialIds={projectIds} />
        </HomeSectionForm>
      </section>
      <section className="admin-panel">
        <h2>Ürünlerimiz carousel’i</h2>
        <p className="admin-home-location">Ana sayfada Projelerimiz bölümünden sonra · {productIds.length} ürün</p>
        <HomeSectionForm key={JSON.stringify([products, productIds])} section="products" settings={products}>
          <HomeOrderFields label="Yayındaki ürünlerden seçin" choices={productChoices} initialIds={productIds} />
        </HomeSectionForm>
      </section>
    </div>
  );
}
