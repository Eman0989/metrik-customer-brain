import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { getMetrikData } from "@ui/lib/metrik/data";
import { Shell } from "@ui/components/shell";
import { TooltipProvider } from "@ui/components/ui/tooltip";
export const metadata: Metadata = { title: "Metrik | AI Customer Brain", description: "Customer value and profitability intelligence" };
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { meta } = await getMetrikData();
  return <html lang="en" className={`dark ${GeistSans.className}`}><body><TooltipProvider><Shell meta={meta}>{children}</Shell></TooltipProvider></body></html>;
}
