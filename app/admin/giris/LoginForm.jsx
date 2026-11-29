"use client";

import { useFormStatus } from "react-dom";
import { login } from "../actions";

function LoginOverlay() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <div className="admin-login-overlay" role="status" aria-live="polite" aria-busy="true">
      <div className="admin-login-loader" aria-hidden="true">
        <span className="admin-login-orbit" />
        <span className="admin-login-core" />
      </div>
      <p className="admin-login-overlay-title">Yönetim paneline giriliyor</p>
      <p className="admin-login-overlay-text">Oturum açılıyor, biraz bekleyin…</p>
      <div className="admin-login-progress" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

function LoginFields() {
  const { pending } = useFormStatus();
  return (
    <>
      <label>Kullanıcı adı
        <input name="username" autoComplete="username" maxLength={100} required disabled={pending} />
      </label>
      <label>Parola
        <input type="password" name="password" autoComplete="current-password" maxLength={256} required disabled={pending} />
      </label>
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
    </>
  );
}

export default function LoginForm() {
  return (
    <form className="admin-form admin-login-form" action={login}>
      <LoginFields />
      <LoginOverlay />
    </form>
  );
}
