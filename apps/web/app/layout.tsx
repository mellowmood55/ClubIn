import type { Metadata } from 'next';
import { Space_Grotesk, Sora } from 'next/font/google';
import { Navbar } from '@/components/navbar';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-heading',
});

const sora = Sora({
  subsets: ['latin'],
  variable: '--font-body',
});

export const metadata: Metadata = {
  title: 'ClubIn',
  description: 'University Club Engagement System',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`${spaceGrotesk.variable} ${sora.variable} font-[var(--font-body)]`}>
        <div className="grid-mesh min-h-screen">
          <Navbar />
          <main className="mx-auto w-full max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
