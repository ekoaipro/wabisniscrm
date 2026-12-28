import { LegalPage } from "@/components/legal/legal-page";

export const metadata = { title: "Ketentuan Layanan — WABisnisCRM", robots: { index: true, follow: true } };

export default function TermsPage() {
  return (
    <LegalPage title="Ketentuan Layanan">
      <p>Ketentuan ini mengatur penggunaan WABisnisCRM yang dioperasikan oleh PT. Citra Eka Media ("kami"). Dengan membuat akun atau menggunakan layanan, Anda menyetujui ketentuan ini.</p>

      <h2>1. Layanan</h2>
      <p>WABisnisCRM menyediakan perangkat CRM untuk mengelola kontak, percakapan, tim, template, automasi, dan integrasi WhatsApp Business Platform. Ketersediaan fitur dapat berubah seiring pengembangan dan pemeliharaan layanan.</p>

      <h2>2. Akun dan keamanan</h2>
      <p>Anda wajib memberikan informasi akun yang benar, menjaga kerahasiaan kredensial, dan segera memberi tahu kami jika mengetahui penggunaan akun tanpa izin. Pemilik dan administrator workspace bertanggung jawab mengelola anggota serta hak akses mereka.</p>

      <h2>3. Penggunaan yang diperbolehkan</h2>
      <ul>
        <li>Gunakan layanan hanya untuk tujuan yang sah dan sesuai hukum.</li>
        <li>Pastikan Anda memiliki izin atau dasar hukum untuk mengimpor kontak dan memproses pesan.</li>
        <li>Patuhi kebijakan WhatsApp Business, ketentuan Meta, dan aturan terkait privasi serta komunikasi elektronik.</li>
        <li>Jangan mengirim spam, melakukan penipuan, mengirim konten ilegal, mengganggu layanan, atau mencoba mengakses akun dan data pihak lain tanpa izin.</li>
        <li>Jangan menyalahgunakan API, automasi, atau fitur broadcast untuk menghindari batasan dan kebijakan platform pihak ketiga.</li>
      </ul>

      <h2>4. Konten dan data pengguna</h2>
      <p>Anda tetap bertanggung jawab atas kontak, pesan, file, template, dan konten lain yang Anda masukkan atau kirim melalui layanan. Anda memberikan izin terbatas kepada kami dan penyedia infrastruktur terkait untuk memproses data tersebut sejauh diperlukan guna mengoperasikan fitur yang Anda gunakan.</p>

      <h2>5. Integrasi pihak ketiga</h2>
      <p>Fitur WhatsApp bergantung pada Meta/WhatsApp Business Platform. Fitur database, autentikasi, dan file bergantung pada penyedia infrastruktur. Fitur AI atau webhook eksternal dapat mengirim data ke penyedia yang Anda konfigurasi. Layanan pihak ketiga memiliki ketentuan dan ketersediaannya sendiri; kami tidak mengendalikan perubahan atau gangguan pada layanan tersebut.</p>

      <h2>6. Pembatasan dan penghentian</h2>
      <p>Kami dapat membatasi atau menangguhkan akses apabila terdapat dugaan penyalahgunaan, risiko keamanan, pelanggaran ketentuan, atau kewajiban hukum. Anda dapat berhenti menggunakan layanan dan meminta penghapusan data melalui prosedur yang tersedia.</p>

      <h2>7. Ketersediaan dan penafian</h2>
      <p>Layanan disediakan sebagaimana tersedia. Kami tidak menjamin layanan selalu tanpa gangguan atau bahwa pesan akan selalu berhasil dikirim, karena pengiriman dapat bergantung pada jaringan, konfigurasi akun, persetujuan template, dan kebijakan pihak ketiga.</p>

      <h2>8. Batas tanggung jawab</h2>
      <p>Sepanjang diizinkan hukum, kami tidak bertanggung jawab atas kerugian tidak langsung, kehilangan peluang, atau gangguan yang disebabkan layanan pihak ketiga, koneksi jaringan, konfigurasi pengguna, maupun penggunaan layanan yang melanggar ketentuan. Ketentuan ini tidak menghapus tanggung jawab yang tidak dapat dikecualikan berdasarkan hukum yang berlaku.</p>

      <h2>9. Perubahan ketentuan</h2>
      <p>Kami dapat memperbarui ketentuan ini dan memublikasikan versi terbaru pada halaman ini. Penggunaan berkelanjutan setelah perubahan berlaku merupakan penerimaan atas ketentuan yang diperbarui.</p>

      <h2>10. Hukum dan kontak</h2>
      <p>Ketentuan ini ditafsirkan berdasarkan hukum Republik Indonesia, tanpa mengurangi ketentuan hukum wajib yang berlaku. Hubungi PT. Citra Eka Media, Banda Aceh, Aceh, Indonesia melalui <a href="mailto:citraekamedia@gmail.com">citraekamedia@gmail.com</a> untuk pertanyaan.</p>
    </LegalPage>
  );
}
