import Link from "next/link";
import WhatsAppButton from "./components/WhatsAppButton";
import PhoneLinks from "./components/PhoneLinks";

export default function NotFound() {
  return (
    <main className="utility-page">
      <section className="utility">
        <p className="eyebrow blue">404</p>
        <div className="utility-mark">CL</div>
        <h1>Bu sayfa yok.</h1>
        <p>Ana sayfadan hizmetlere bakabilir veya bizi arayabilirsiniz.</p>
        <div className="utility-actions">
          <Link className="button primary" href="/">
            Ana sayfa <span>→</span>
          </Link>
          <PhoneLinks className="phone-link" />
        </div>
      </section>
      <WhatsAppButton />
    </main>
  );
}
