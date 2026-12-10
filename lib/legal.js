// Gizlilik sayfası metni. Sitenin gerçekte yaptıklarını anlatır; bir şey değişirse burası da güncellenmeli.
export const LEGAL = {
  tr: {
    slug: 'gizlilik',
    title: 'Gizlilik',
    metaTitle: 'Gizlilik — visiontheweb',
    metaDesc: 'visiontheweb hangi bilgileri kullanır, nerede tutar: hesap yok, çerez yok, fotoğraflar sunucuya yüklenmez.',
    updated: 'Son güncelleme: 10 Aralık 2026',
    back: 'Panoya dön',
    sections: [
      ['Kısaca', [
        'Hesap açman, giriş yapman ya da bir form doldurman gerekmiyor. Çerez kullanmıyoruz, reklam ya da ziyaretçi takibi yok.',
        'Fotoğrafların hiçbir sunucuya yüklenmez. Sitenin bir veritabanı yok.',
      ]],
      ['Fotoğrafların ve stickerların', [
        'Yüklediğin fotoğraflar ve stickerlar yalnızca kendi tarayıcında, tarayıcının site depolamasında (IndexedDB) tutulur. Böylece sayfayı yenilesen de kitaplığın kaybolmaz.',
        'Arka plan silme yapay zekâsı da senin cihazında çalışır; fotoğraf cihazından çıkmaz. Bu özelliği ilk kullandığında gereken program dosyaları jsDelivr’den indirilir.',
        'Panon, indir dediğinde doğrudan cihazına kaydedilir.',
      ]],
      ['Arkadaşınla birlikte düzenleme', [
        'Bu özelliği yalnızca davet bağlantısı oluşturursan ya da birinin bağlantısını açarsan kullanırsın.',
        'İki tarayıcıyı tanıştırmak için PeerJS’in ücretsiz bağlantı sunucusu kullanılır. Bu sunucu bağlantı kimliğini ve IP adresini görür, fotoğraflarını ya da panonu görmez. Gerekli kütüphane jsDelivr’den yüklenir.',
        'Fotoğraflar ve değişiklikler doğrudan arkadaşının tarayıcısına gider. Doğrudan bağlantı olduğu için iki taraf teknik olarak birbirinin IP adresini görebilir; davet bağlantısını yalnızca tanıdığın kişilerle paylaş.',
        'Yazdığın ad, bir dahaki sefere hazır olsun diye tarayıcında saklanır.',
      ]],
      ['Barındırma', [
        'Site Vercel üzerinde yayınlanıyor. Her web sitesinde olduğu gibi Vercel, siteyi sunabilmek ve güvenliğini sağlamak için IP adresi ve tarayıcı bilgisi gibi teknik kayıtlar tutabilir.',
      ]],
      ['Verilerini silmek', [
        'Her şey senin tarayıcında olduğu için silmek de sende: kitaplıktaki fotoğrafları ve stickerları tek tek kaldırabilir ya da tarayıcı ayarlarından bu sitenin verilerini temizleyebilirsin.',
      ]],
      ['İletişim', [
        'Soruların için projenin GitHub sayfasında bir konu (issue) açabilirsin.',
      ]],
    ],
    contact: 'GitHub’da yaz',
  },
  en: {
    slug: 'privacy',
    title: 'Privacy',
    metaTitle: 'Privacy — visiontheweb',
    metaDesc: 'What visiontheweb uses and where it keeps it: no account, no cookies, photos are never uploaded to a server.',
    updated: 'Last updated: 10 December 2026',
    back: 'Back to the board',
    sections: [
      ['In short', [
        'You don’t need an account, a login or a form. We don’t use cookies, ads or visitor tracking.',
        'Your photos are never uploaded to a server. The site has no database.',
      ]],
      ['Your photos and stickers', [
        'Photos and stickers you upload are kept only in your own browser, in its site storage (IndexedDB), so your library survives a refresh.',
        'The background-removal AI also runs on your device; the photo never leaves it. The first time you use it, the program files it needs are downloaded from jsDelivr.',
        'When you download your board, it is saved straight to your device.',
      ]],
      ['Editing with a friend', [
        'You only use this if you create an invite link or open someone else’s.',
        'PeerJS’s free connection server introduces the two browsers. It sees a connection ID and your IP address, not your photos or your board. The library it needs is loaded from jsDelivr.',
        'Photos and changes go straight to your friend’s browser. Because the connection is direct, each side can technically see the other’s IP address, so only share invite links with people you know.',
        'The name you type is kept in your browser so it’s ready next time.',
      ]],
      ['Hosting', [
        'The site runs on Vercel. Like any website host, Vercel may keep technical logs such as IP address and browser details to serve the site and keep it secure.',
      ]],
      ['Deleting your data', [
        'Everything lives in your browser, so you’re in control: remove photos and stickers from your library one by one, or clear this site’s data in your browser settings.',
      ]],
      ['Contact', [
        'For questions, open an issue on the project’s GitHub page.',
      ]],
    ],
    contact: 'Write on GitHub',
  },
};
export const REPO_ISSUES = 'https://github.com/gizemyalcinn/visiontheweb/issues';
export const SITE = 'https://visiontheweb.vercel.app';
