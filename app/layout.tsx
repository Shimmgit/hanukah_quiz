import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Heebo } from "next/font/google";
import "./globals.css";

const sans = Heebo({
  subsets: ["hebrew", "latin"],
  weight: ["400", "500", "600", "700", "800"],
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
    <html lang="he" dir="rtl" className={sans.variable}>
      <body>
        <span className="besiyata" aria-hidden="true">
          ב״ה
        </span>
        {children}
      </body>
    </html>
  );
}
