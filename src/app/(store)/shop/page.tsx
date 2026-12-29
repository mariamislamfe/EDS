import { ShopView, shopMetadata } from "@/components/pages/ShopView";

export const generateMetadata = () => shopMetadata({});

/** The plain page is built ahead of time and served from the edge; addresses with filters open ./browse (see next.config.ts → rewrites). */
export default function ShopPage() {
  return <ShopView sp={{}} />;
}
