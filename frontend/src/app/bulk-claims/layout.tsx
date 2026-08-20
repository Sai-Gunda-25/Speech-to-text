import type { Metadata } from "next";
import { Anuphan } from "next/font/google";
import "./bulk-claims.css";

const anuphan = Anuphan({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bulk Claim List",
  description: "Search, filter, and export bulk uploaded claims.",
};

export default function BulkClaimsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`bulk-claims-page ${anuphan.className}`}>{children}</div>;
}
