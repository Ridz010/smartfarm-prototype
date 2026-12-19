import { TbBell, TbChartBar, TbDroplet, TbHome, TbPlant2 } from "react-icons/tb";

/** Every item maps to a real route under app/[siteId]. Labels are everyday words
 *  (Beranda, Siram, Laporan) rather than dashboard jargon (Ringkasan, Kontrol, Analitik),
 *  because most kader use the panel a few times a week, not daily. */
export const NAV = [
  { href: "", label: "Beranda", icon: TbHome },
  { href: "/kontrol", label: "Siram", icon: TbDroplet },
  { href: "/analitik", label: "Laporan", icon: TbChartBar },
  { href: "/bedeng", label: "Bedeng", icon: TbPlant2 },
  { href: "/peringatan", label: "Peringatan", icon: TbBell },
] as const;
