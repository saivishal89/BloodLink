import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BloodLink — Every Drop Counts. Every Life Matters.',
  description:
    'AI-powered emergency blood donation coordination platform connecting patients, hospitals, and eligible voluntary donors.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-[#F6F7F9] text-[#172033] font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
