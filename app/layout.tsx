import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Frank_Ruhl_Libre, Heebo } from "next/font/google";
import "./globals.css";

const display = Frank_Ruhl_Libre({
  subsets: ["hebrew", "latin"],
  weight: ["500", "700"],
  variable: "--font-display",
});

const sans = Heebo({
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "מוסיף והולך",
  description: "חידון חנוכה למשפחה, על המסך הגדול ומהטלפון.",
  robots: { index: false, follow: false },
  appleWebApp: { title: "מוסיף והולך", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#101820",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={`${display.variable} ${sans.variable}`}>
      <body>
        <span className="besiyata" aria-hidden="true">
          ב״ה
        </span>
        {children}
      </body>
    </html>
  );
}
