import type { Metadata } from "next";
import { Montserrat, Inter, JetBrains_Mono } from "next/font/google";
import { CurrencyProvider } from "@/context/CurrencyContext";
import SessionExpiredDialog from "@/components/SessionExpiredDialog";
import "./globals.css";

// The three text faces go through next/font: it self-hosts the files from our
// own origin, inlines the @font-face CSS, and reserves metrics to avoid layout
// shift. Loading them from a raw <link> instead cost all of that and added a
// blocking round-trip to a third-party origin on every page.
const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
});

export const metadata: Metadata = {
  // The company's own mark, so the browser tab and any link preview carry the
  // brand rather than the framework default.
  icons: {
    // The monogram, not the lockup: at favicon size the "ARISHU FILMS" wordmark
    // is an unreadable smudge.
    icon: "/arishu-mark.png",
    apple: "/arishu-mark.png",
  },
  openGraph: {
    images: ["/arishu-logo-dark.png"],
  },
  title: "Arishu Creators Hub - Film Talent & Film Funding",
  description: "Showcase your skills, discover professionals, and raise funding for your next film project.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${montserrat.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        {/* Material Symbols stays on a <link>: next/font/google does not serve
            variable icon fonts, and display=block prevents the ligature names
            ("volunteer_activism") flashing as literal text before the font
            arrives. The preconnects exist only for this request. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block"
          rel="stylesheet"
        />
      </head>

      <body className="min-h-full bg-background text-on-background font-body-md antialiased selection:bg-primary selection:text-on-primary flex flex-col">
        {/* Mounted app-wide: a lapsed session can be discovered on any page that
            talks to the backend, not only inside the dashboard. */}
        <SessionExpiredDialog />
        <CurrencyProvider>
          {children}
        </CurrencyProvider>
      </body>
    </html>
  );
}

