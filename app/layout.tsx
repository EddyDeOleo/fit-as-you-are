import type { Metadata } from "next";
import { Fraunces, Atkinson_Hyperlegible } from "next/font/google";
import { AccessProvider } from "@/components/AccessProvider";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SiteAssistant from "@/components/SiteAssistant";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  display: "swap",
});

export const metadata: Metadata = {
  title: "FitAsYouAre. — Style that fits you.",
  description:
    "Inclusive virtual try-on for wheelchair users, people with prosthetics or limited mobility, and blind and low-vision shoppers.",
  icons: {
    icon: "/faya-favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${atkinson.variable}`}>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-accent focus:px-5 focus:py-3 focus:font-bold focus:text-paper"
        >
          Skip to main content
        </a>
        <AccessProvider>
          <Header />
          <div id="top" className="flex flex-1 flex-col bg-paper text-ink">
            {children}
            <Footer />
          </div>
          <SiteAssistant />
        </AccessProvider>
      </body>
    </html>
  );
}
