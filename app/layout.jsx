import './fonts.css';
import './globals.css';

export const metadata = {
  metadataBase: new URL('https://visiontheweb.vercel.app'),
  title: 'visiontheweb — 2027 vizyon panosu',
  description: 'Kendi fotoğraflarınla 2027 vizyon panonu kur. / Make your 2027 vision board from your own photos.',
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }], apple: '/apple-touch-icon.png' },
  manifest: '/site.webmanifest',
};
export const viewport = { themeColor: '#2A1659', width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'light' };

export default function RootLayout({ children }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
