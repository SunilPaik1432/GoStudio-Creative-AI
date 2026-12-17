import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GoStudio Creative AI — Direct, Edit & Produce",
  description:
    "Conversational AI creative studio powered by the official fal Agent SDK and zero-cost local tooling.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
