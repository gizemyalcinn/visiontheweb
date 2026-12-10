import { LANGS, COPY } from '../../lib/i18n';
import Landing from '../../components/Landing';

export function generateStaticParams() { return LANGS.map((lang) => ({ lang })); }
export const dynamicParams = false;

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const c = COPY[lang] || COPY.tr;
  return { title: c.title, description: c.description, alternates: { languages: { tr: '/tr/', en: '/en/' } } };
}

export default async function Page({ params }) {
  const { lang } = await params;
  return <Landing lang={LANGS.includes(lang) ? lang : 'tr'} />;
}
