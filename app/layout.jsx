import './fonts.css';
import './globals.css';

export const metadata = { title: 'visiontheweb — 2027', icons: { icon: '/favicon.svg' } };
export const viewport = { themeColor: '#1F3FB8', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
