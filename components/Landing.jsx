'use client';
import { LEGAL, REPO_ISSUES } from '../lib/legal';
import { useEffect, useRef, useState } from 'react';
import { COPY } from '../lib/i18n';
import { Star, Sparkle, Squiggle, Heart, Swirl, Smiley } from './Doodles';
import { DawnEngraving, SeaEngraving, ShoeEngraving, StudioEngraving, SheetEngraving, ScissorsEngraving, EnvelopeEngraving } from './Engravings';

function Postmark({ top, bottom, className }) {
  return (
    <svg className={className} viewBox="0 0 260 120" aria-hidden="true">
      <defs>
        <path id="pm-top" d="M24 60 a36 36 0 0 1 72 0" />
        <path id="pm-bot" d="M18 60 a42 42 0 0 0 84 0" />
      </defs>
      <g fill="none" stroke="currentColor">
        <circle cx="60" cy="60" r="52" strokeWidth="3" />
        <circle cx="60" cy="60" r="30" strokeWidth="1.6" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M116 ${24 + i * 18} q9 -7 18 0 t18 0 t18 0 t18 0 t18 0 t18 0 t18 0`} strokeWidth="4" strokeLinecap="round" />
        ))}
      </g>
      <g fill="currentColor" fontFamily="'Familjen Grotesk', sans-serif" fontWeight="700" fontSize="11.5" letterSpacing="1">
        <text textAnchor="middle"><textPath href="#pm-top" startOffset="50%">{top}</textPath></text>
        <text textAnchor="middle"><textPath href="#pm-bot" startOffset="50%" side="right">{bottom}</textPath></text>
        <text x="60" y="68" textAnchor="middle" fontFamily="'Big Shoulders Display', sans-serif" fontWeight="900" fontSize="25" letterSpacing="0">2027</text>
      </g>
    </svg>
  );
}

export default function Landing({ lang }) {
  const c = COPY[lang];
  const other = lang === 'tr' ? 'en' : 'tr';
  const wsRef = useRef(null);
  // Logo aynı sayfaya bağlı: tıklayınca sayfa yeniden yüklenmesin (pano sıfırlanır, giriş animasyonları baştan oynar), yalnızca başa kaydır
  const toTop = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  };
  const apiRef = useRef(null);
  const fileRef = useRef(null);
  const statementRef = useRef(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // atölyeyi kur
  useEffect(() => {
    let api, dead = false;
    import('../lib/engine').then(({ mountEditor }) => {
      if (dead || !wsRef.current) return;
      api = mountEditor(wsRef.current, lang);
      apiRef.current = api;
    });
    return () => { dead = true; if (api) api.destroy(); apiRef.current = null; };
  }, [lang]);

  // hareket: damga vurma ve kelime kelime yanan cümle
  useEffect(() => {
    let ctx, dead = false;
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (dead) return;
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        const mm = gsap.matchMedia();
        mm.add('(prefers-reduced-motion: no-preference)', () => {
          gsap.from('.hero-postmark', { scale: 1.5, opacity: 0, rotate: -24, duration: 0.42, delay: 0.5, ease: 'power4.in' });
          gsap.fromTo('.hero-stamp', { y: 0 }, { y: 6, duration: 0.09, delay: 0.92, yoyo: true, repeat: 1, ease: 'power1.out' });
          const words = gsap.utils.toArray('.statement .w');
          gsap.fromTo(words, { opacity: 0.18 }, {
            opacity: 1, stagger: 0.5, ease: 'none',
            scrollTrigger: { trigger: '.statement', start: 'top 78%', end: 'bottom 45%', scrub: 0.4 },
          });
        });
      });
    });
    return () => { dead = true; if (ctx) ctx.revert(); };
  }, []);

  const goWorkshop = () => {
    const el = document.getElementById('atolye');
    if (el) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const sendFiles = async (files) => {
    if (!files || !files.length) return;
    setBusy(true);
    goWorkshop();
    try { if (apiRef.current) await apiRef.current.addFiles(files); } finally { setBusy(false); }
  };
  const startBlank = async (e) => {
    e.preventDefault(); goWorkshop();
    if (apiRef.current) await apiRef.current.startBlank();
  };

  const words = c.statement.split(' ');

  return (
    <>
      <a className="skip" href="#atolye">{c.skip}</a>
      <header className="top">
        <a className="wordmark" href={`/${lang}/`} aria-label="visiontheweb" onClick={toTop}>visiontheweb</a>
        <nav className="top-nav">
          <a href="#atolye">{c.navWorkshop}</a>
          <a className="lang" href={`/${other}/`} hrefLang={other} lang={other} aria-label={c.switchLabel}>{c.switchShort}</a>
        </nav>
      </header>

      <main>
        <section className="hero sheet">
          <Sparkle className="doodle d-hero-spark" color="#FFE27A" />
          <Star className="doodle d-hero-star" color="#2A1659" fill="#FF5A36" />
          <Swirl className="doodle d-hero-swirl" color="#2A1659" />
          <div className="hero-copy">
            <h1>{c.h1}</h1>
            <p className="lede">{c.lede}</p>
            <Squiggle className="doodle d-lede" color="#FF5A36" />
          </div>

          <div className="hero-art">
            <div className="hero-stamp-wrap"><div className={`hero-stamp perf${over ? ' is-over' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); sendFiles(e.dataTransfer.files); }}>
              <div className="stamp-inner">
                <DawnEngraving className="dawn" />
                <p className="drop-title">{busy ? c.dropBusy : c.dropTitle}</p>
                <div className="drop-actions">
                  <button className="btn btn-post" onClick={() => fileRef.current && fileRef.current.click()}>{c.dropButton}</button>
                  <a className="text-link" href="#atolye" onClick={startBlank}>{c.dropBlank}</a>
                </div>
                <p className="drop-privacy">{c.dropPrivacy}</p>
                <span className="denom" aria-hidden="true">27</span>
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { sendFiles(e.target.files); e.target.value = ''; }} />
              </div>
            </div></div>
            <Postmark className="hero-postmark" top={c.postmarkTop} bottom={c.postmarkBottom} />
            <figure className="mini-stamp m1"><div className="perf"><div className="stamp-inner"><SeaEngraving className="mini-art" /><figcaption>{c.stamps[0]}</figcaption></div></div></figure>
            <figure className="mini-stamp m2"><div className="perf"><div className="stamp-inner"><ShoeEngraving className="mini-art" /><figcaption>{c.stamps[1]}</figcaption></div></div></figure>
            <figure className="mini-stamp m3"><div className="perf"><div className="stamp-inner"><StudioEngraving className="mini-art" /><figcaption>{c.stamps[2]}</figcaption></div></div></figure>
          </div>

          <Heart className="doodle d-hero-heart" color="#2A1659" fill="#FFA8D2" />
          <p className="year" aria-hidden="true">2027</p>
        </section>

        <section className="statement-wrap sheet">
          <Smiley className="doodle d-smile" color="#2A1659" fill="#FFE27A" />
          <Sparkle className="doodle d-st-spark" color="#FFF6E4" />
          <Star className="doodle d-st-star" color="#2A1659" fill="#A3E9C8" />
          <p className="statement" ref={statementRef}>
            {words.map((w, i) => <span key={i} className="w">{w} </span>)}
          </p>
        </section>

        <section className="steps-wrap sheet" aria-labelledby="steps-title">
          <h2 id="steps-title">{c.stepsTitle}<Sparkle className="doodle d-steps" color="#FF5A36" /></h2>
          <div className="steps-shadow">
            <ol className="steps perf">
              {c.steps.map((s, i) => {
                const Art = [SheetEngraving, ScissorsEngraving, EnvelopeEngraving][i];
                return (
                  <li key={i} className={`step s${i + 1}`}>
                    <Art className="step-art" />
                    <h3><span className="step-n">{i + 1}</span>{s.t}</h3>
                    <p>{s.d}</p>
                    <span className="step-denom" aria-hidden="true">27</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <section id="atolye" className="workshop" aria-label={c.workshopTitle}>
          <div className="ws" ref={wsRef} />
        </section>

        <section className="envelope-wrap sheet">
          <Heart className="doodle d-env-heart" color="#2A1659" fill="#FF5A36" />
          <Star className="doodle d-env-star" color="#2A1659" fill="#B9A6FF" />
          <div className="envelope">
            <dl className="address">
              <div><dt>{c.envelopeFrom}</dt><dd>{c.envelopeFromValue}</dd></div>
              <div><dt>{c.envelopeTo}</dt><dd>{c.envelopeToValue}</dd></div>
            </dl>
            <p>{c.envelopeBody}</p>
            <a className="btn btn-post" href="#atolye">{c.envelopeButton}</a>
            <Postmark className="env-postmark" top={c.postmarkTop} bottom={c.postmarkBottom} />
          </div>
        </section>
      </main>

      <footer className="foot">
        <p>{c.footer}</p>
        <p className="foot-links"><a href={`/${lang}/${LEGAL[lang].slug}/`}>{LEGAL[lang].title}</a><a href={REPO_ISSUES} rel="noopener noreferrer" target="_blank">GitHub</a></p>
        <p className="foot-mark">visiontheweb 2027<span className="foot-gift">{c.dedication} <img className="foot-pic" src="/gizmo.webp" width="240" height="177" alt="" loading="lazy" decoding="async" /></span></p>
      </footer>
    </>
  );
}
