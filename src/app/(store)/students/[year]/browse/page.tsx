import type { SearchParams } from "@/components/catalog/Listing";
import { Intro } from "@/components/fx/Intro";
import { YearView, yearMetadata } from "@/components/pages/YearView";

type Props = { params: Promise<{ year: string }>; searchParams: Promise<SearchParams> };
export const generateMetadata = async ({ params }: Props) => yearMetadata((await params).year);

/** The same page with filters in the address: next.config.ts sends those requests here. */
export default async function YearFiltered({ params, searchParams }: Props) {
  const [{ year }, sp] = await Promise.all([params, searchParams]);
  return <Intro page={`/students/${year}`}><YearView slug={year} sp={sp} /></Intro>;
}
