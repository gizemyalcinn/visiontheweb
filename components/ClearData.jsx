'use client';
// Gizlilik sayfasındaki "verilerimi sil": bu tarayıcıda sakladığımız her şeyi kalıcı olarak siler.
import { useState } from 'react';

const T = {
  tr: { btn: 'Bu tarayıcıdaki verilerimi sil', ask: 'Bu tarayıcıdaki fotoğrafların ve sticker’ların kalıcı olarak silinecek, giriş yaptıysan bu tarayıcıda oturumun kapanacak. Buluttaki taslakların silinmez. Emin misin?', done: 'Silindi. Bu tarayıcıda senden bir şey kalmadı.', fail: 'Silinemedi. Atölye başka bir sekmede açıksa onu kapatıp tekrar dene.' },
  en: { btn: 'Delete my data in this browser', ask: 'Your photos and stickers in this browser will be deleted for good, and if you are signed in you will be signed out here. Your drafts in the cloud are not deleted. Are you sure?', done: 'Deleted. Nothing of yours is left in this browser.', fail: 'Couldn’t delete. If the workshop is open in another tab, close it and try again.' },
};

export default function ClearData({ lang }) {
  const t = T[lang] || T.tr;
  const [msg, setMsg] = useState('');
  async function wipe() {
    if (!window.confirm(t.ask)) return;
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('vtw-')).forEach((k) => localStorage.removeItem(k));
      await new Promise((ok, no) => {
        const r = indexedDB.deleteDatabase('visiontheweb-2027');
        r.onsuccess = ok; r.onerror = () => no(r.error);
        r.onblocked = () => no(new Error('blocked'));
      });
      setMsg(t.done);
    } catch (e) { setMsg(t.fail); }
  }
  return (
    <>
      <p><button type="button" className="btn nf-alt" onClick={wipe}>{t.btn}</button></p>
      <p role="status" aria-live="polite">{msg}</p>
    </>
  );
}
