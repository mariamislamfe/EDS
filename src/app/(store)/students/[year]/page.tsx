import { Intro } from "@/components/fx/Intro";
import { YearView, yearMetadata } from "@/components/pages/YearView";
import { getYears } from "@/lib/catalog";

type Props = { params: Promise<{ year: string }> };
export const generateStaticParams = async () => (await getYears()).map((y) => ({ year: y.slug }));
export const generateMetadata = async ({ params }: Props) => yearMetadata((await params).year);

/** The plain page is built ahead of time and served from the edge; addresses with filters open ./browse (see next.config.ts → rewrites). */
export default async function YearPage({ params }: Props) {
  const { year } = await params;
  return <Intro page={`/students/${year}`}><YearView slug={year} sp={{}} /></Intro>;
}
