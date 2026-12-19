import type { Metadata } from "next";
import { BedsScreen } from "@/features/beds/beds-screen";

export const metadata: Metadata = { title: "Bedeng & catatan kebun" };

export default function BedsPage() {
  return <BedsScreen />;
}
