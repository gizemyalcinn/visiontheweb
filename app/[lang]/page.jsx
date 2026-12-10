import { LANGS, COPY } from '../../lib/i18n';
import Landing from '../../components/Landing';

export function generateStaticParams() { return LANGS.map((lang) => ({ lang })); }
export const dynamicParams = false;

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const c = COPY[lang] || COPY.tr;
  const og = `/og-${lang === 'en' ? 'en' : 'tr'}.png`;
  return {
    title: c.title,
    description: c.description,
    alternates: { canonical: `/${lang}/`, languages: { tr: '/tr/', en: '/en/' } },
    openGraph: { type: 'website', siteName: 'visiontheweb', title: c.title, description: c.description, url: `/${lang}/`, locale: lang === 'en' ? 'en_US' : 'tr_TR', images: [{ url: og, width: 1200, height: 630, alt: c.title }] },
    twitter: { card: 'summary_large_image', title: c.title, description: c.description, images: [og] },
  };
}

export default async function Page({ params }) {
  const { lang } = await params;
  const l = LANGS.includes(lang) ? lang : 'tr';
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(l)}` }} />
      <Landing lang={l} />
    </>
  );
}
