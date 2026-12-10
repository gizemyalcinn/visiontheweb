'use client';
// Beklenmedik bir hata olursa boş ekran yerine bu sayfa çıkar.
export default function Error({ reset }) {
  const en = typeof document !== 'undefined' && document.documentElement.lang === 'en';
  return (
    <main className="nf">
      <div className="nf-stamp" aria-hidden="true">!</div>
      <h1>{en ? 'Something went wrong.' : 'Bir şeyler ters gitti.'}</h1>
      <p>{en ? 'Try again. If it keeps happening, reload the page; remember that the board resets on reload.' : 'Tekrar dene. Sorun sürerse sayfayı yenile; yenileyince panonun sıfırlanacağını unutma.'}</p>
      <p className="nf-links">
        <button type="button" className="btn btn-post" onClick={() => reset()}>{en ? 'Try again' : 'Tekrar dene'}</button>
        <a className="btn nf-alt" href={en ? '/en/' : '/tr/'}>{en ? 'Reload' : 'Sayfayı yenile'}</a>
      </p>
    </main>
  );
}
