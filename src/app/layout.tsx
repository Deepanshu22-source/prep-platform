import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari, JetBrains_Mono } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { UserProvider } from "@/context/UserContext";
import { ThemeProvider } from "@/context/ThemeContext";
import PwaRegister from "@/components/PwaRegister";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";
import RealtimeExamAlertsToast from "@/components/RealtimeExamAlertsToast";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-devanagari",
  display: "swap",
});

const codeMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-code",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bharat Vaani (PrepPlatform) — Vernacular AI Exam Copilot",
  description:
    "1-on-1 Live Vernacular Voice Tutor in 15 Indian languages (Hindi, Awadhi, Bhojpuri, Urdu & more), Handwritten Rough-Sheet Mistake Check, 2,62,559 Official PYQs, and Live Exam Guidance.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Bharat Vaani",
  },
  applicationName: "Bharat Vaani • PrepPlatform",
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F2F2F7" },
    { media: "(prefers-color-scheme: dark)", color: "#060813" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`light ${inter.variable} ${devanagari.variable} ${codeMono.variable} scroll-smooth`} suppressHydrationWarning>
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("prep_theme_v2");var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme:dark)").matches);var r=document.documentElement;if(d){r.classList.remove("light");r.classList.add("dark");r.style.colorScheme="dark";}else{r.classList.remove("dark");r.classList.add("light");r.style.colorScheme="light";}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans text-zinc-900 dark:text-zinc-100 bg-[#F2F2F7] dark:bg-[#060813] antialiased selection:bg-[#30D158]/20 selection:text-[#30D158] min-h-screen transition-colors duration-150">
        <ThemeProvider>
          <UserProvider>
            {children}
            <RealtimeExamAlertsToast />
            <PwaRegister />
            <PwaInstallPrompt />
          </UserProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
