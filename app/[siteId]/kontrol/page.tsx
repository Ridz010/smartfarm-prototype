import type { Metadata } from "next";
import { ControlScreen } from "@/features/control/control-screen";

export const metadata: Metadata = { title: "Siram & pompa" };

export default function ControlPage() {
  return <ControlScreen />;
}
