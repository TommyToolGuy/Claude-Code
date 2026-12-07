import type { Metadata } from "next";
import { ComingSoon } from "@/components/marketing/coming-soon";
export const metadata: Metadata = { title: "For Dentists" };
export default function Page() {
  return <ComingSoon title="Join our dentist network" phase={4} description="Membership plans, practice registration and verification details are coming in the next build phases. In the meantime, call us to talk about joining." />;
}
