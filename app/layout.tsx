import type { Metadata, Viewport } from "next";
import { NalaAssistant } from "./_components/nala-assistant";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lift Club - Share the Ride. Save Together.",
  description:
    "LiftClub connects drivers who have spare seats with people going the same way.",
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-ZA"
      data-scroll-behavior="smooth"
      className="h-full scroll-smooth antialiased"
    >
      <body className="flex min-h-full flex-col bg-canvas font-sans text-slate-900">
        {children}
        <NalaAssistant />
      </body>
    </html>
  );
}
