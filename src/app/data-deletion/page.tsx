import { LegalPage } from "@/components/legal/legal-page";

export const metadata = { title: "Penghapusan Data — WABisnisCRM", robots: { index: true, follow: true } };

export default function DataDeletionPage() {
  return (
    <LegalPage title="Petunjuk Penghapusan Data">
      <p>PT. Citra Eka Media menyediakan jalur permintaan penghapusan data WABisnisCRM bagi pemilik akun dan pihak yang datanya diproses melalui layanan.</p>

      <h2>1. Menghapus data melalui aplikasi</h2>
      <p>Jika Anda memiliki akses ke workspace, hapus data yang tidak lagi diperlukan melalui fitur pengelolaan yang tersedia. Untuk penghapusan akun, workspace, atau data yang tidak dapat dihapus langsung dari antarmuka, kirim permintaan melalui email.</p>

      <h2>2. Mengajukan permintaan melalui email</h2>
      <p>Kirim email ke <a href="mailto:citraekamedia@gmail.com?subject=Permintaan%20Penghapusan%20Data%20WABisnisCRM">citraekamedia@gmail.com</a> dengan subjek "Permintaan Penghapusan Data WABisnisCRM". Sertakan:</p>
      <ul>
        <li>Nama dan alamat email akun WABisnisCRM Anda.</li>
        <li>Nama workspace atau organisasi terkait, jika ada.</li>
        <li>Jenis data yang ingin dihapus dan alasan/ruang lingkup permintaan.</li>
        <li>Informasi tambahan yang membantu kami menemukan data tersebut. Jangan mengirim kata sandi, token akses, atau rahasia akun.</li>
      </ul>

      <h2>3. Verifikasi dan pemrosesan</h2>
      <p>Kami akan memverifikasi identitas dan kewenangan pemohon sebelum memproses permintaan. Kami dapat meminta informasi tambahan yang wajar. Setelah verifikasi dan peninjauan kewajiban hukum atau keamanan, kami akan menghapus atau menganonimkan data yang berada dalam kendali layanan sejauh diwajibkan dan dimungkinkan.</p>

      <h2>4. Data pihak ketiga dan backup</h2>
      <p>Penghapusan dari WABisnisCRM tidak otomatis menghapus salinan yang mungkin telah diproses Meta/WhatsApp, penyedia AI yang dipilih administrator, atau layanan pihak ketiga lainnya. Permintaan kepada penyedia tersebut mungkin perlu diajukan secara terpisah. Salinan dalam backup atau log infrastruktur dapat tetap tersimpan sesuai siklus retensi penyedia terkait.</p>

      <h2>5. Konfirmasi</h2>
      <p>Kami akan menghubungi alamat email pemohon untuk konfirmasi atau tindak lanjut. Waktu penyelesaian dapat bergantung pada cakupan permintaan, verifikasi, dan kewajiban penyimpanan yang berlaku.</p>

      <h2>6. Kontak</h2>
      <p>PT. Citra Eka Media<br />Banda Aceh, Aceh, Indonesia<br /><a href="mailto:citraekamedia@gmail.com">citraekamedia@gmail.com</a></p>
    </LegalPage>
  );
}
