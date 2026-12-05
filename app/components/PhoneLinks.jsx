import { readSitePhones } from "../lib/site-phones";

export default async function PhoneLinks({ className, phones, compact = false }) {
  const entries = phones ?? await readSitePhones();
  if (compact) {
    return <div className="compact-phone-links">
      {entries.map(({ label, display, tel }, index) => (
        <a key={index} href={`tel:${tel}`}>
          <span>{label}</span>
          <strong>{display}</strong>
        </a>
      ))}
    </div>;
  }
  return entries.map(({ label, display, tel }, index) => (
    <a className={className} key={index} href={`tel:${tel}`}>{label} · {display}</a>
  ));
}
