import { getCustomer } from "@/lib/customer/auth";

/** Whether this visitor is signed in (asked by the first-order popup, just before it opens). */
export async function GET() {
  return Response.json({ signedIn: Boolean(await getCustomer()) }, { headers: { "Cache-Control": "private, no-store" } });
}
