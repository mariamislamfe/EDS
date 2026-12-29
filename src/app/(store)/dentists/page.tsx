import { Intro } from "@/components/fx/Intro";
import { DentistsView, dentistsMetadata } from "@/components/pages/DentistsView";

export const generateMetadata = () => dentistsMetadata({});

/** The plain page is built ahead of time and served from the edge; addresses with filters open ./browse (see next.config.ts → rewrites). */
export default function DentistsPage() {
  return <Intro page="/dentists"><DentistsView sp={{}} /></Intro>;
}
