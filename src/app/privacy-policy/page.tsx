import { LegalPage } from "@/components/legal/legal-page";

export const metadata = { title: "Kebijakan Privasi — WABisnisCRM", robots: { index: true, follow: true } };

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Kebijakan Privasi">
      <p>PT. Citra Eka Media ("kami") mengoperasikan WABisnisCRM pada https://wabisniscrm.vercel.app. Kebijakan ini menjelaskan data yang diproses ketika Anda menggunakan aplikasi sebagai pemilik akun, anggota tim, atau pengunjung halaman publik.</p>

      <h2>1. Data yang diproses</h2>
      <ul>
        <li><strong>Data akun:</strong> nama, alamat email, kredensial autentikasi yang dikelola penyedia autentikasi, serta informasi profil dan peran anggota tim.</li>
        <li><strong>Data CRM:</strong> kontak yang Anda masukkan atau impor, nomor telepon, nama, email, perusahaan, tag, catatan, kolom khusus, percakapan, pesan, lampiran, status, dan data aktivitas yang Anda kelola.</li>
        <li><strong>Data integrasi WhatsApp:</strong> ID akun bisnis dan nomor telepon WhatsApp Business, token akses, konfigurasi webhook, template pesan, status pengiriman, serta konten pesan yang diproses melalui WhatsApp Business Platform.</li>
        <li><strong>Data teknis:</strong> informasi permintaan dan perangkat yang diperlukan untuk keamanan, autentikasi, pemecahan masalah, serta pengoperasian layanan. Detail log dan masa simpannya bergantung pada konfigurasi hosting.</li>
        <li><strong>Data fitur opsional:</strong> kunci API, konfigurasi webhook, data automasi, serta konfigurasi penyedia AI apabila administrator akun mengaktifkan fitur tersebut.</li>
      </ul>

      <h2>2. Tujuan penggunaan</h2>
      <p>Data digunakan untuk menyediakan inbox dan pengelolaan kontak, mengirim serta menerima pesan melalui integrasi WhatsApp, mengelola tim dan automasi, menjaga keamanan akun, memberikan dukungan, dan memperbaiki layanan.</p>

      <h2>3. Penyimpanan dan penyedia pihak ketiga</h2>
      <p>WABisnisCRM menggunakan Supabase untuk layanan database, autentikasi, dan penyimpanan file sesuai konfigurasi deployment. Untuk fitur WhatsApp, data yang diperlukan dikirim dan diterima melalui Meta/WhatsApp Business Platform. Jika administrator mengaktifkan fitur AI dan memasukkan kunci API miliknya, konten yang dipilih untuk diproses AI dapat dikirim ke penyedia AI yang dikonfigurasi oleh administrator tersebut. Penggunaan layanan pihak ketiga juga tunduk pada kebijakan privasi masing-masing penyedia.</p>
      <p>Token integrasi dan kunci AI yang disimpan oleh aplikasi dienkripsi di sisi server. Pengaturan infrastruktur, lokasi pusat data, log, backup, dan masa retensi dapat bergantung pada konfigurasi penyedia hosting dan proyek Supabase yang digunakan.</p>

      <h2>4. Pembagian data</h2>
      <p>Kami tidak menjual data pribadi. Data dapat diproses oleh penyedia infrastruktur dan integrasi yang diperlukan untuk menjalankan fitur, berdasarkan tindakan pengguna atau administrator akun, atau apabila diwajibkan oleh hukum. Anggota dalam satu workspace dapat mengakses data sesuai peran dan izin yang diberikan pemilik atau administrator workspace.</p>

      <h2>5. Tanggung jawab atas data kontak</h2>
      <p>Pengguna dan organisasi yang mengimpor atau mengelola data kontak bertanggung jawab memastikan mereka memiliki dasar yang sah untuk mengumpulkan, menyimpan, dan menghubungi pemilik data, serta mematuhi ketentuan WhatsApp Business Platform dan hukum yang berlaku. Jangan mengunggah data yang tidak berhak Anda proses.</p>

      <h2>6. Retensi dan keamanan</h2>
      <p>Data disimpan selama diperlukan untuk menyediakan layanan dan selama akun atau workspace masih digunakan, kecuali penghapusan diminta atau penyimpanan lebih lanjut diwajibkan oleh hukum. Kami menerapkan kontrol akses akun dan enkripsi untuk rahasia integrasi. Tidak ada metode transmisi atau penyimpanan elektronik yang dapat dijamin 100% aman.</p>

      <h2>7. Hak dan permintaan privasi</h2>
      <p>Anda dapat meminta akses, koreksi, atau penghapusan data yang terkait dengan akun Anda dengan menghubungi <a href="mailto:citraekamedia@gmail.com">citraekamedia@gmail.com</a>. Untuk menghapus akun atau data terkait, lihat <a href="/data-deletion">Petunjuk Penghapusan Data</a>. Kami mungkin meminta verifikasi identitas dan kewenangan sebelum memproses permintaan.</p>

      <h2>8. Privasi anak</h2>
      <p>WABisnisCRM ditujukan untuk penggunaan bisnis dan bukan ditujukan kepada anak-anak. Jangan gunakan layanan untuk mengumpulkan data anak tanpa dasar hukum dan perlindungan yang sesuai.</p>

      <h2>9. Perubahan kebijakan</h2>
      <p>Kami dapat memperbarui kebijakan ini. Versi terbaru akan dipublikasikan di halaman ini beserta tanggal pembaruannya.</p>

      <h2>10. Kontak</h2>
      <p>PT. Citra Eka Media<br />Banda Aceh, Aceh, Indonesia<br /><a href="mailto:citraekamedia@gmail.com">citraekamedia@gmail.com</a></p>
    </LegalPage>
  );
}
