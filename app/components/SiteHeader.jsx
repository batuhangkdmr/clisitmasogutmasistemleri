import { servicePath, services } from "../lib/services";
import SiteHeaderNav from "./SiteHeaderNav";
import { readSitePhones } from "../lib/site-phones";

const serviceItems = [
  ["/hizmetler", "Tüm hizmetler", "Hizmetleri karşılaştırın"],
  ...services.map(({ slug, title, navHint }) => [servicePath(slug), title, navHint]),
];

export default async function SiteHeader() {
  return <SiteHeaderNav serviceItems={serviceItems} phones={await readSitePhones()} />;
}
