import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { NalaAssistant } from "./_components/nala-assistant";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "LiftClub | Daily commuter lift club in South Africa",
  description:
    "Share the ride, split the cost. LiftClub connects commuters with verified drivers who already drive their route.",
};

export const viewport: Viewport = {
  themeColor: "#0f172a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-ZA"
      data-scroll-behavior="smooth"
      className={`${inter.variable} h-full scroll-smooth antialiased`}
    >
      <body className="flex min-h-full flex-col bg-canvas font-sans text-slate-900">
        {children}
        <NalaAssistant />
      </body>
    </html>
  );
}
