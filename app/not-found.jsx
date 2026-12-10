export const metadata = { title: 'Sayfa bulunamadı — visiontheweb', robots: { index: false } };

export default function NotFound() {
  return (
    <main className="nf">
      <div className="nf-stamp" aria-hidden="true">404</div>
      <h1>Bu sayfa panodan düşmüş.</h1>
      <p>Aradığın sayfa burada yok. Belki adres yanlış yazıldı, belki de sayfa taşındı.</p>
      <p lang="en" className="nf-en">This page fell off the board. It may have moved, or the address has a typo.</p>
      <p className="nf-links">
        <a className="btn btn-post" href="/tr/">Panoya dön</a>
        <a className="btn nf-alt" href="/en/" lang="en">Back to the board</a>
      </p>
    </main>
  );
}
