import { Intro } from "@/components/fx/Intro";
import { ClinicView, clinicMetadata } from "@/components/pages/ClinicView";

export const metadata = clinicMetadata;

/** The plain page is built ahead of time and served from the edge; addresses with filters open ./browse (see next.config.ts → rewrites). */
export default function ClinicSetupPage() {
  return <Intro page="/clinic-setup"><ClinicView sp={{}} /></Intro>;
}
