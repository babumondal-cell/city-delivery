import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "City Delivery Rush — 3D Arcade Scooter Game",
  description:
    "Lightweight 3D browser arcade delivery racing game built with Three.js and Next.js. Phase 1: playable scooter, rider, arcade driving physics, and third-person chase camera.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#2b86d6",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
