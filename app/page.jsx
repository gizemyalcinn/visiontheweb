export default function Root() {
  return (
    <>
      <meta httpEquiv="refresh" content="0; url=/tr/" />
      <script dangerouslySetInnerHTML={{ __html: "location.replace((navigator.language||'').toLowerCase().startsWith('tr')?'/tr/':'/en/')" }} />
      <p style={{ padding: 24 }}><a href="/tr/">Türkçe</a> · <a href="/en/">English</a></p>
    </>
  );
}
