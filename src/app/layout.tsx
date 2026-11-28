import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import { headers } from "next/headers";
import "./globals.css";

/** Nunito, self-hosted so the strict CSP (font-src 'self') stays unchanged. Licence: src/app/fonts/Nunito-OFL.txt */
const nunito = localFont({
  src: "./fonts/Nunito-latin-variable.woff2",
  variable: "--font-nunito",
  weight: "200 1000",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SaafSaans — clearer choices for smog days",
  description:
    "A GenAI assistant that helps families and communities navigate severe winter smog with low-emission routines, indoor air hacks, and impact you can verify.",
  robots: { index: true, follow: true },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F1F7FC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1622" },
  ],
  width: "device-width",
  initialScale: 1,
};

/**
 * Root layout. Dynamic so CSP nonces from proxy apply to framework scripts.
 * Each page renders its own AppShell (it needs the page's language and header actions),
 * so the layout must not wrap children in one too.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const headerStore = await headers();
  const nonce = headerStore.get("x-nonce") ?? undefined;

  return (
    <html lang="en" className={nunito.variable}>
      <body className="min-h-screen antialiased" data-nonce={nonce}>
        {children}
      </body>
    </html>
  );
}
