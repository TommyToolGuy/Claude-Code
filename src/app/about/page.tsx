import type { Metadata } from "next";
import { ComingSoon } from "@/components/marketing/coming-soon";
export const metadata: Metadata = { title: "About Us" };
export default function Page() {
  return <ComingSoon title="About us" phase={2} description="Our story, mission and commitment to helping Las Vegas find great dental care. This page is being written." />;
}
