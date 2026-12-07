import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "R — Dragon | The Arena of Knowledge",
  description: "A focused, immersive quiz experience.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
