import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BlindSpot | Web Accessibility Remediation",
  description:
    "Audit webpages for WCAG 2.1 AA issues, generate accessibility patches, and compare before-and-after results.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full dark antialiased`}
    >
      <body className="min-h-full bg-[#070B12] text-slate-100 font-sans selection:bg-sky-500/30 selection:text-sky-100">
        <a
          href="#main-content"
          className="fixed left-3 top-3 z-50 -translate-y-20 rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 opacity-0 outline-none ring-2 ring-white focus:translate-y-0 focus:opacity-100"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
