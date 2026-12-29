import type { SearchParams } from "@/components/catalog/Listing";
import { ShopView, shopMetadata } from "@/components/pages/ShopView";

type Props = { searchParams: Promise<SearchParams> };
export const generateMetadata = async ({ searchParams }: Props) => shopMetadata(await searchParams);

/** The same page with filters in the address: next.config.ts sends those requests here. */
export default async function ShopFiltered({ searchParams }: Props) {
  return <ShopView sp={await searchParams} />;
}
