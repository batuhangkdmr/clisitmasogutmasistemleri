import { connection } from "next/server";
import { readCatalog } from "./catalog-store";
import { contactPhones } from "./home-content";

export async function readSitePhones() {
  await connection();
  return contactPhones(await readCatalog());
}
