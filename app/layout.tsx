import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Sistema Vivaclin Saúde",
  description: "Protótipo do sistema de gestão clínica Vivaclin Saúde.",
  applicationName: "Vivaclin Saúde",
  manifest: "/site.webmanifest?v=9.5.3",
  icons: {
    icon: [
      { url: "/favicon.svg?v=9.5.3", type: "image/svg+xml" },
      { url: "/favicon-32x32.png?v=9.5.3", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png?v=9.5.3", sizes: "16x16", type: "image/png" },
      { url: "/favicon.ico?v=9.5.3", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
    ],
    shortcut: "/favicon.ico?v=9.5.3",
    apple: [{ url: "/apple-touch-icon.png?v=9.5.3", sizes: "180x180", type: "image/png" }],
    other: [{ rel: "mask-icon", url: "/safari-pinned-tab.svg?v=9.5.3", color: "#F4511E" }],
  },
  appleWebApp: {
    capable: true,
    title: "Vivaclin Saúde",
    statusBarStyle: "default",
  },
  other: {
    "codex-preview": "development",
    "msapplication-TileColor": "#F4511E",
    "msapplication-config": "/browserconfig.xml?v=9.5.3",
  },
};

export const viewport: Viewport = {
  themeColor: "#F4511E",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body className={geist.variable}>{children}</body></html>;
}
