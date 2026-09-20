import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CvSU Facility Services - Maintenance Request System",
  description: "Submit and track facility maintenance requests for Cavite State University. Report issues with electrical, plumbing, structural, and other campus facilities.",
  keywords: ["CvSU", "Cavite State University", "Facility Services", "Maintenance", "GSO", "Repair Request"],
  authors: [{ name: "CvSU General Services Office" }],
  icons: {
    // Square, padded copy of public/cvsu-logo.png (the seal isn't square, and
    // browsers can stretch a non-square favicon). Regenerate if the seal changes.
    icon: "/icon.png",
  },
  openGraph: {
    title: "CvSU Facility Services",
    description: "Submit and track facility maintenance requests for Cavite State University",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <Providers>
          {children}
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
