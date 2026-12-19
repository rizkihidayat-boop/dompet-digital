import NavBawah from "../components/NavBawah";
import RegistrasiSW from "../components/RegistrasiSW";
import RahasiaProvider from "../components/RahasiaProvider";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Dompet",
  description: "Pencatat keuangan pribadi",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Dompet", statusBarStyle: "default" },
};

export const viewport = {
  themeColor: "#3b82f6",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased `}
    >
      <body className="min-h-full flex flex-col">
        <div className="w-full max-w-md mx-auto min-h-dvh pb-20">
          <RahasiaProvider>{children}</RahasiaProvider>
        </div>

        <NavBawah />
        <RegistrasiSW />
      </body>
    </html>
  );
}
