import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "R — Dragon | Ramco Institute of Technology Quiz Arena",
  description: "Student quiz portal with personal score history and administrator tools.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
