import type { SearchParams } from "@/components/catalog/Listing";
import { Intro } from "@/components/fx/Intro";
import { DentistsView, dentistsMetadata } from "@/components/pages/DentistsView";

type Props = { searchParams: Promise<SearchParams> };
export const generateMetadata = async ({ searchParams }: Props) => dentistsMetadata(await searchParams);

/** The same page with filters in the address: next.config.ts sends those requests here. */
export default async function DentistsFiltered({ searchParams }: Props) {
  return <Intro page="/dentists"><DentistsView sp={await searchParams} /></Intro>;
}
