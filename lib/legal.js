// Gizlilik sayfası metni. Sitenin gerçekte yaptıklarını anlatır; bir şey değişirse burası da güncellenmeli.
export const LEGAL = {
  tr: {
    slug: 'gizlilik',
    title: 'Gizlilik',
    metaTitle: 'Gizlilik — visiontheweb',
    metaDesc: 'visiontheweb hangi bilgileri kullanır, nerede tutar: hesap isteğe bağlı, çerez ve takip yok, taslakları yalnızca sahibi görebilir.',
    updated: 'Son güncelleme: 13 Aralık 2026',
    back: 'Panoya dön',
    sections: [
      ['Kısaca', [
        'Siteyi kullanmak için hesap açman gerekmiyor. Çerez kullanmıyoruz, reklam ya da ziyaretçi takibi yok.',
        'Giriş yapmazsan fotoğrafların hiçbir sunucuya yüklenmez; her şey kendi tarayıcında kalır.',
        'Google ile giriş yaparsan taslakların ve içlerindeki fotoğraflar, kaldığın yerden devam edebilmen için buluta kaydedilir. Bunları senden başka kimse göremez.',
      ]],
      ['Fotoğrafların ve stickerların', [
        'Yüklediğin fotoğraflar ve stickerlar yalnızca kendi tarayıcında, tarayıcının site depolamasında (IndexedDB) tutulur. Böylece sayfayı yenilesen de kitaplığın kaybolmaz.',
        'Arka plan silme yapay zekâsı da senin cihazında çalışır; fotoğraf cihazından çıkmaz. Bu özelliği ilk kullandığında gereken program dosyaları jsDelivr’den indirilir.',
        'Panon, indir dediğinde doğrudan cihazına kaydedilir.',
      ]],
      ['Hesap ve buluttaki taslaklar', [
        'Giriş yapmak isteğe bağlıdır ve yalnızca Google hesabıyla yapılır. Şifren bize hiç gelmez; Google’dan yalnızca adın, e-posta adresin ve hesabının kimlik numarası alınır. Profil fotoğrafın kullanılmaz.',
        'Girişliyken panon her değişiklikten kısa süre sonra kendi taslaklarına kaydedilir: şablon, yazılar, stickerlar, kitaplığındaki fotoğraflar ve stickerlar ile küçük bir önizleme resmi.',
        'Bu veriler Supabase’in Avrupa’daki (Frankfurt) sunucularında tutulur. Fotoğraflar herkese açık bir bağlantıyla yayınlanmaz; yalnızca senin oturumunla indirilebilir. Veritabanı kuralları her kullanıcının yalnızca kendi taslaklarını ve fotoğraflarını görmesine izin verir.',
        'Oturumun bu tarayıcıda saklanır, böylece her seferinde yeniden giriş yapman gerekmez. Paylaşılan bir bilgisayardaysan işin bitince “Çıkış yap”a bas.',
        'Taslakları tek tek silebilirsin; bir taslağı silince yalnızca onda kullanılan fotoğraflar da buluttan silinir. “Hesabımı ve verilerimi sil” düğmesi hesabını, bütün taslaklarını ve bütün fotoğraflarını kalıcı olarak siler.',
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
        'Tarayıcındakiler için: kitaplıktaki fotoğrafları ve stickerları tek tek kaldırabilir, aşağıdaki düğmeyle hepsini silebilir ya da tarayıcı ayarlarından bu sitenin verilerini temizleyebilirsin.',
        'Buluttakiler için: atölyede “Hesabım” menüsünden taslaklarını ya da hesabını bütün verileriyle silebilirsin.',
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
    metaDesc: 'What visiontheweb uses and where it keeps it: accounts are optional, no cookies or tracking, drafts are visible only to their owner.',
    updated: 'Last updated: 13 December 2026',
    back: 'Back to the board',
    sections: [
      ['In short', [
        'You don’t need an account to use the site. We don’t use cookies, ads or visitor tracking.',
        'If you don’t sign in, your photos are never uploaded anywhere; everything stays in your browser.',
        'If you sign in with Google, your drafts and the photos in them are saved to the cloud so you can pick up where you left off. Nobody but you can see them.',
      ]],
      ['Your photos and stickers', [
        'Photos and stickers you upload are kept only in your own browser, in its site storage (IndexedDB), so your library survives a refresh.',
        'The background-removal AI also runs on your device; the photo never leaves it. The first time you use it, the program files it needs are downloaded from jsDelivr.',
        'When you download your board, it is saved straight to your device.',
      ]],
      ['Account and cloud drafts', [
        'Signing in is optional and works only with a Google account. Your password never reaches us; from Google we receive only your name, email address and account ID. Your profile picture is not used.',
        'While you are signed in, your board is saved to your own drafts shortly after each change: the template, texts, stickers, the photos and stickers in your library, and a small preview image.',
        'This data is kept on Supabase servers in Europe (Frankfurt). Photos are never published at a public link; they can only be downloaded with your own session. Database rules let each user see only their own drafts and photos.',
        'Your session is kept in this browser so you don’t have to sign in every time. On a shared computer, press “Sign out” when you’re done.',
        'You can delete drafts one by one; deleting a draft also deletes the photos used only in it. “Delete my account and data” permanently deletes your account, all your drafts and all your photos.',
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
        'In your browser: remove photos and stickers from your library one by one, delete all of them with the button below, or clear this site’s data in your browser settings.',
        'In the cloud: in the workshop’s “My account” menu you can delete your drafts, or your account with all its data.',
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
