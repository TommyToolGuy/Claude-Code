import type { Metadata } from "next";
import { ComingSoon } from "@/components/marketing/coming-soon";
export const metadata: Metadata = { title: "Contact" };
export default function Page() {
  return <ComingSoon title="Contact us" phase={2} description="Our contact form is on the way. For now, reach us by phone." />;
}
