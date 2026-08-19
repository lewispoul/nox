import type { Metadata } from "next";
import "./globals.css";
import "./nox-theme.css";
export const metadata: Metadata = {
  title: "Kemitek Chemistry Hub",
  description: "A private Nox-powered chromatography and chemistry workspace.",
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
