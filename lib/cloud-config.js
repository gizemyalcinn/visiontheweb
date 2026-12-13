// Supabase projesinin adresi ve "publishable" (anon) anahtarı.
// İkisi de tarayıcıya gitmek üzere tasarlanmış, herkese açık değerlerdir; yetkiyi veritabanı kuralları belirler
// (supabase/schema.sql). Boş bırakılırsa hesap özelliği kapalı kalır.
// UYARI: "service_role" / "secret" anahtarı hiçbir zaman buraya yazılmaz.
export const SUPABASE_URL = '';
export const SUPABASE_PUBLISHABLE_KEY = '';
