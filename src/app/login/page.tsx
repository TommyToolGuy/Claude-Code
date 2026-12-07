import type { Metadata } from "next";
import { ComingSoon } from "@/components/marketing/coming-soon";
export const metadata: Metadata = { title: "Dentist Login", robots: { index: false } };
export default function Page() {
  return <ComingSoon title="Dentist login" phase={4} description="Secure sign-in for participating practices arrives with the dentist dashboard." />;
}
