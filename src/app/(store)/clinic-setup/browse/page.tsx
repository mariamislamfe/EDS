import type { SearchParams } from "@/components/catalog/Listing";
import { Intro } from "@/components/fx/Intro";
import { ClinicView, clinicMetadata } from "@/components/pages/ClinicView";

export const metadata = clinicMetadata;

/** The same page with filters in the address: next.config.ts sends those requests here. */
export default async function ClinicSetupFiltered({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <Intro page="/clinic-setup"><ClinicView sp={await searchParams} /></Intro>;
}
