import { Intro } from "@/components/fx/Intro";
import { OffersView, offersMetadata } from "@/components/pages/OffersView";

export const metadata = offersMetadata;

/** The plain page is built ahead of time and served from the edge; addresses with filters open ./browse (see next.config.ts → rewrites). */
export default function OffersPage() {
  return <Intro page="/offers"><OffersView sp={{}} /></Intro>;
}
