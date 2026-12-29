import { permanentRedirect } from "next/navigation";

/** Old specialty pages: the Dentists page now filters by specialty in place. */
export default async function SpecialtyPage({ params }: { params: Promise<{ specialty: string }> }) {
  const { specialty } = await params;
  permanentRedirect(`/dentists/browse?specialty=${encodeURIComponent(decodeURIComponent(specialty))}`);
}
