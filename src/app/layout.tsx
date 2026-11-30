import type { Metadata } from 'next';
import './globals.css';
import { ActiveUserProvider } from '@/components/ActiveUserProvider';
import { Navbar } from '@/components/Navbar';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.propostacasada.com.br'),
  applicationName: 'PropostaCasada',
  title: {
    default: 'PropostaCasada',
    template: '%s | PropostaCasada',
  },
  description:
    'PropostaCasada — Negociação protegida, venda e permuta de veículos e imóveis com propostas em dinheiro, troca com volta, moderação e encontro seguro.',
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    url: 'https://www.propostacasada.com.br',
    siteName: 'PropostaCasada',
    title: 'PropostaCasada — Venda e Permuta de Veículos e Imóveis',
    description:
      'Negocie veículos e imóveis com segurança na PropostaCasada: propostas em dinheiro, permuta com volta, moderação e encontro seguro.',
    images: [
      {
        url: '/logo-proposta-casada.png',
        width: 1200,
        height: 630,
        alt: 'PropostaCasada',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PropostaCasada — Venda e Permuta de Veículos e Imóveis',
    description:
      'Negocie veículos e imóveis com segurança na PropostaCasada: propostas em dinheiro, permuta com volta e encontro seguro.',
    images: ['/logo-proposta-casada.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[#f5f6f8] text-slate-900 antialiased">
        <ActiveUserProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-[1024px] pt-[5px] pb-6 px-3 sm:px-0">{children}</main>
        </ActiveUserProvider>
      </body>
    </html>
  );
}
