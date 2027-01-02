import type { Metadata, Viewport } from "next";
import { PwaInstall } from "./_components/pwa-install";
import { PageDecorations } from "./_components/page-decorations";
import { NalaAssistant } from "./_components/nala-assistant";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lift Club - Share the Ride. Save Together.",
  description:
    "LiftClub connects drivers who have spare seats with people going the same way.",
  applicationName: "LiftClub",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "LiftClub",
  },
  icons: {
    apple: "/liftclub-icon-192.png",
  },
  formatDetection: {
    telephone: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-ZA"
      data-scroll-behavior="smooth"
      className="h-full scroll-smooth antialiased"
    >
      <body className="flex min-h-full flex-col bg-canvas font-sans text-slate-900">
        <PageDecorations />
        {children}
        <PwaInstall />
        <NalaAssistant />
      </body>
    </html>
  );
}
