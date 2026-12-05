import type { Metadata, Viewport } from "next";
import "./globals.css";
import { APP_NAME, APP_TAGLINE } from "@/lib/labels";

export const metadata: Metadata = {
  title: { default: `${APP_NAME} · Gestionale cantieri`, template: `%s · ${APP_NAME}` },
  description: `${APP_TAGLINE}. Costi, avanzamento, ore, mezzi e documenti di ogni cantiere in tempo reale.`,
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#1f2a33",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
