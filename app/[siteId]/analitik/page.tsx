import type { Metadata } from "next";
import { AnalyticsScreen } from "@/features/analytics/analytics-screen";

export const metadata: Metadata = { title: "Laporan pemakaian air" };

export default function AnalyticsPage() {
  return <AnalyticsScreen />;
}
