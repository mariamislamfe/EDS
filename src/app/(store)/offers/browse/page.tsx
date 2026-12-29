import type { SearchParams } from "@/components/catalog/Listing";
import { Intro } from "@/components/fx/Intro";
import { OffersView, offersMetadata } from "@/components/pages/OffersView";

export const metadata = offersMetadata;

/** The same page with filters in the address: next.config.ts sends those requests here. */
export default async function OffersFiltered({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <Intro page="/offers"><OffersView sp={await searchParams} /></Intro>;
}
