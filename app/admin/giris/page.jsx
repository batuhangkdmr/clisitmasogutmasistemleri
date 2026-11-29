import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { adminConfigured, isAdmin } from "../../lib/admin-auth";
import LoginForm from "./LoginForm";

const messages = {
  config: "Admin hesabı henüz yapılandırılmadı.",
  database: "Veritabanına şu anda ulaşılamıyor. Biraz sonra tekrar deneyin.",
  invalid: "Kullanıcı adı veya parola hatalı.",
  limited: "Çok fazla giriş denemesi yapıldı. 15 dakika sonra tekrar deneyin.",
};

export default async function AdminLogin({ searchParams }) {
  if (await isAdmin()) redirect("/admin");
  const { durum } = await searchParams;
  const message = !adminConfigured() ? messages.config : Object.hasOwn(messages, durum) ? messages[durum] : "";
  return (
    <div className="admin-login">
      <div className="admin-login-glow" aria-hidden="true" />
      <section className="admin-panel admin-login-card">
        <header className="admin-login-brand">
          <Image
            className="admin-login-logo"
            src="/assets/cl-logo-transparent.png"
            alt="CL Isıtma Sistemleri & Tesisat"
            width={168}
            height={156}
            priority
          />
          <h1>Yönetim paneli</h1>
          <p>Ürün, galeri ve içerik yönetimine giriş yapın.</p>
        </header>
        {message && <p className="admin-notice" role="alert">{message}</p>}
        <LoginForm />
        <Link className="admin-login-back" href="/urunler">← Kataloğa dön</Link>
      </section>
    </div>
  );
}
