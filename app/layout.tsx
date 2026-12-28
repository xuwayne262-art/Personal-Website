import "@fontsource-variable/inter";
import "./globals.css";
import "./os.css";
import "./apps.css";
import type { Metadata, Viewport } from "next";
import { site } from "@/config/site";
import { asset } from "@/lib/asset";

const about = "Wayne Xu studies Business Economics at UC San Diego and built UCSDPlans. Explore the projects, notes and apps on an interactive desk.";
export const metadata: Metadata = {
  metadataBase: new URL(site.url), title: { default: "Wayne Xu", template: "%s — Wayne Xu" }, description: about, applicationName: "Wayne Xu", authors: [{ name: "Wayne Xu", url: site.url }],
  openGraph: { type: "website", siteName: "Wayne Xu", title: "Wayne Xu", description: about, url: "/", images: [{ url: asset("/img/og.jpg"), width: 1200, height: 630, alt: "A white desk with an iPad, an iPhone, AirPods and a small market display" }] },
  twitter: { card: "summary_large_image", title: "Wayne Xu", description: about, images: [asset("/img/og.jpg")] }, appleWebApp: { capable: true, title: "Wayne Xu", statusBarStyle: "default" }, formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#f1f1f2", width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "overlays-content" };
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="en" suppressHydrationWarning><body>{children}</body></html>; }
