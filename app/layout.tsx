import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "PDF Read Aloud & Study Assistant", description: "Read, listen to, and study your PDFs." };
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
