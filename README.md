# WABisnisCRM

**WABisnisCRM** adalah aplikasi CRM berbasis WhatsApp untuk membantu bisnis mengelola kontak, percakapan pelanggan, tim, pipeline penjualan, broadcast, dan automasi dalam satu workspace.

**Website:** https://wabisniscrm.vercel.app  
**Pengelola:** PT. Citra Eka Media  
**Kontak:** citraekamedia@gmail.com  
**Lokasi:** Banda Aceh, Aceh, Indonesia

## Halaman legal

- [Kebijakan Privasi](https://wabisniscrm.vercel.app/privacy-policy)
- [Ketentuan Layanan](https://wabisniscrm.vercel.app/terms)
- [Petunjuk Penghapusan Data](https://wabisniscrm.vercel.app/data-deletion)

## Fitur utama

- Inbox bersama untuk percakapan WhatsApp Business.
- Manajemen kontak, tag, dan custom fields.
- Pipeline penjualan dan pengelolaan prospek.
- Broadcast menggunakan template WhatsApp yang sesuai ketentuan Meta.
- Automasi alur kerja dan webhook.
- Pengelolaan anggota tim dan hak akses.
- API dan integrasi tambahan sesuai konfigurasi deployment.

Ketersediaan fitur bergantung pada konfigurasi aplikasi, kredensial penyedia layanan, dan izin yang diberikan kepada akun.

## Teknologi

- Next.js, React, dan TypeScript.
- Supabase untuk database, autentikasi, dan penyimpanan.
- WhatsApp Business Platform (Cloud API) untuk integrasi WhatsApp.

## Menjalankan secara lokal

Persyaratan runtime dan variabel lingkungan mengikuti konfigurasi proyek. Secara umum:

```bash
git clone https://github.com/ekoaipro/wabisniscrm.git
cd wabisniscrm
npm install
cp .env.example .env.local
```

Isi variabel lingkungan yang diperlukan untuk Supabase, Meta WhatsApp Business Platform, dan fitur lain yang ingin diaktifkan. Setelah konfigurasi siap:

```bash
npm run dev
```

Buka http://localhost:3000.

Untuk pemeriksaan kualitas sebelum deployment:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Privasi dan penggunaan WhatsApp

Pengguna bertanggung jawab memastikan bahwa data kontak yang diimpor dan pesan yang dikirim memiliki dasar pemrosesan yang sah serta mematuhi ketentuan WhatsApp Business Platform dan hukum yang berlaku. Jangan gunakan aplikasi untuk spam, penipuan, atau menghindari pembatasan platform.

## Lisensi dan asal proyek

Repository ini merupakan fork dan pengembangan dari proyek open-source [WACRM oleh Arnas Donauskas](https://github.com/ArnasDon/wacrm). Lisensi dan pemberitahuan hak cipta upstream tetap berlaku sesuai file [LICENSE](./LICENSE). Perubahan dan branding WABisnisCRM dikelola oleh PT. Citra Eka Media.
