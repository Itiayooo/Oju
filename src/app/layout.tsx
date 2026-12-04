import type { Metadata } from "next";
import { Suspense } from "react";
import { Hanken_Grotesk } from "next/font/google";
import "./globals.css";
import Nav from "@/app/components/nav"
import Logo from "@/app/components/logo";
import ThemeToggle from "@/app/components/theme-toggle";

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-hanken",
});

export const metadata: Metadata = {
  title: "Oju · Uptime monitoring",
  description: "Uptime monitoring with public status pages.",
};

const themeScript = `try{var t=localStorage.getItem("oju-theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={hanken.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div className="wrap">
          <Suspense
            fallback={
              <nav className="nav">
                <Logo />
              </nav>
            }
          >
            <Nav />
          </Suspense>
        </div>
        <main>{children}</main>
        <footer>
          <span>Oju · Uptime monitoring</span>
          <ThemeToggle />
        </footer>
      </body>
    </html>
  );
}