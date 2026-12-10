import { notFound } from 'next/navigation';
import { LEGAL, REPO_ISSUES } from '../../../lib/legal';
import ClearData from '../../../components/ClearData';

export function generateStaticParams() {
  return Object.entries(LEGAL).map(([lang, L]) => ({ lang, doc: L.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }) {
  const { lang, doc } = await params;
  const L = LEGAL[lang];
  if (!L || L.slug !== doc) return {};
  return {
    title: L.metaTitle,
    description: L.metaDesc,
    alternates: { canonical: `/${lang}/${L.slug}/`, languages: { tr: `/tr/${LEGAL.tr.slug}/`, en: `/en/${LEGAL.en.slug}/` } },
  };
}

export default async function LegalPage({ params }) {
  const { lang, doc } = await params;
  const L = LEGAL[lang];
  if (!L || L.slug !== doc) notFound();
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(lang)}` }} />
      <main className="legal">
        <a className="legal-back" href={`/${lang}/`}>← {L.back}</a>
        <h1>{L.title}</h1>
        <p className="legal-date">{L.updated}</p>
        {L.sections.map(([h, ps]) => (
          <section key={h}>
            <h2>{h}</h2>
            {ps.map((p) => <p key={p}>{p}</p>)}
            {(h === 'Verilerini silmek' || h === 'Deleting your data') && <ClearData lang={lang} />}
          </section>
        ))}
        <p><a className="btn btn-post" href={REPO_ISSUES} rel="noopener noreferrer" target="_blank">{L.contact}</a></p>
      </main>
    </>
  );
}
