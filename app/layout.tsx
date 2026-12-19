import type { Metadata, Viewport } from "next";
import { Google_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const googleSans = Google_Sans({
  variable: "--font-google-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Smart Farming TOGA Tulip",
    template: "%s · Smart Farming TOGA Tulip",
  },
  description:
    "Pemantauan dan kendali irigasi kebun TOGA Tulip RT 03, Kelurahan Karya Merdeka, Samboja Barat. PPK Ormawa 2026, Ouroboros Technology ITK.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${googleSans.variable} antialiased`}>
      <body className="min-h-dvh">
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
