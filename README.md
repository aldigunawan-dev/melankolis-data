# melankolis-data

[Buka Arsip Melankolis](https://aldigunawan-dev.github.io/melankolis-data/)

Data explorer dan editor Markdown untuk arsip dan konteks Melankolis. Kode situs tersedia secara publik. Simpan naskah, salinan ZIP, kredensial, dan berkas .diff di luar repositori ini.

## Mulai

Pilih **Lihat contoh** untuk mencoba pembaca dengan data fiktif. Pilih **Pilih berkas konteks** untuk mengimpor satu ZIP atau beberapa berkas Markdown. Arsip dibatasi sampai 1.000 berkas dan 50 MB sebelum dan setelah ekstraksi. Impor lokal melewati gambar dan format selain Markdown. Untuk Google Docs gunakan mode folder otomatis. Ekspor ulang hanya mencakup dokumen Markdown yang dibaca aplikasi dan riwayat bila dipilih.

- **Ikhtisar** menampilkan jumlah act, cakupan ringkasan, setup terbuka, dan rujukan yang perlu ditinjau.
- **Linimasa** memasangkan ID PL-CH…-A… dan AS-CH…-A… serta menyediakan tampilan peristiwa sebelum Chapter 1 dan alur per babak. Urutan kejadian di luar act mengikuti dokumen sumber.
- **Peta relasi** menghitung penyebutan bersama di profil dan plot. Filter sampai act tertentu hanya memakai ringkasan tersedia. Buka cuplikan untuk mengecek konteks. Angka tidak mengukur kekuatan hubungan.
- **Setup & payoff** menggunakan State, Type, Setup evidence, Open obligation dan Close condition dari bagian TH-….
- **Pengetahuan** mengumpulkan baris terkait batas pengetahuan dengan kata kunci. **Cek konsistensi** menandai pola rujukan FILE#ID yang belum ditemukan, ID ganda, dan sebagian perbedaan status. Hasil ini perlu diperiksa penulis.
- **Bank ide** memakai nama berkas berawalan IDE_ dan baris Status. Tersedia templat melalui Catat ide.
- Tekan / untuk mencari dan Esc untuk kembali dari pembaca. Kata utuh bisa dimatikan. Tautan Markdown relatif dan rujukan internal bekerja jika berkas tujuan ikut diimpor.

## Editor dan riwayat

1. Buka dokumen dan pilih **Edit konteks**. Tinjau perubahan melalui **Perbedaan**, lalu **Simpan versi** atau Ctrl+S di editor.
2. **Riwayat** menyimpan isi sebelum perubahan di sesi aktif. Pemulihan menghasilkan versi baru. Hanya tindakan **Kirim ke Drive** yang memperbarui berkas Drive asli.
3. Untuk menyimpan di perangkat, pilih **Simpan & ekspor → Simpan di perangkat**. Satu cadangan terenkripsi tersedia per profil browser dan origin. Gunakan frasa sandi unik minimal 12 karakter. Pembaruan cadangan memerlukan frasa yang sama. Enkripsi menggunakan PBKDF2-SHA256 dan AES-GCM. Simpanan dapat hilang jika data situs dihapus. Tidak ada pemulihan sandi.
4. Cadangkan ulang setelah mengedit. Untuk berpindah perangkat, ekspor **ZIP + riwayat** lalu impor ZIP tersebut di perangkat lain. Arsip ini tidak terenkripsi. Tautan dan token Drive tidak disimpan dalam ZIP. Untuk menghubungkan kembali, pilih berkas yang sama dan periksa kecocokan nama dan isi.
5. **Ekspor .diff** menghasilkan operasi penggantian isi untuk dokumen lama yang berubah sejak impor atau sinkronisasi. Skrip lama menormalisasi tanda kutip. Periksa salinan lokal dan Drive sebelum memakai skrip. Berkas baru dan perubahan naskah Google Docs tidak disertakan. Hindari menerapkan perubahan dua kali.

## Google Drive di web dan HP

Fitur ini opsional. Situs resmi mengisi Client ID OAuth Web publik dan nomor proyek. API key dan Client Secret tidak disertakan dalam kode. Masuk melalui situs dari browser biasa, termasuk Chrome di Android. Jangan gunakan OAuth Desktop, token.json atau client_secret.json pada halaman web.

### Buka /Melankolis otomatis

Pilih **Buka /Melankolis → Masuk dengan Google**. Gunakan akun yang menyimpan folder tersebut langsung di Drive Saya. Mode ini hanya membutuhkan Google Drive API dan OAuth Web. Periksa langkah 1–3 di bawah, dengan scope `https://www.googleapis.com/auth/drive.readonly` di [Data Access](https://console.cloud.google.com/auth/scopes). Picker dan API key tidak diperlukan. Izin baca ini mencakup seluruh Drive dan termasuk scope terbatas Google. Aplikasi membatasi penelusuran lewat kode. Jika tidak ingin memberi izin ini, gunakan Picker atau impor lokal.

- Aplikasi mencari satu folder Melankolis di akar Drive Saya. Nama ganda membatalkan impor. Subfolder ditelusuri tanpa mengikuti pintasan. Data tidak dikirim ke GitHub. Token baca hanya digunakan di tab untuk pemuatan ini. Tutup arsip untuk menghentikan pemuatan dan mengeluarkan data dari tampilan.
- Pencarian utama mencakup dokumen aktif, termasuk isi Google Docs dalam bentuk teks biasa. **Folder Drive** mencantumkan semua entri dan menyediakan pencarian terpisah termasuk isi old, diff dan Public shared yang dimuat setelah dokumen aktif. Gunakan **Buka di Drive** untuk format asli. Salinan di tab tidak diperbarui otomatis setelah pemuatan. Tutup arsip dan buka kembali untuk mengambil perubahan.
- Batas pemindaian 10.000 entri. Pembacaan teks dibatasi hingga 1.000 dokumen, 50 MB total dan 10 MB per ekspor Google Docs. Markdown, TXT, diff, teks biasa dan Google Docs didukung. Berkas lain hanya mendapat tautan. Beberapa nama yang menyerupai kredensial dilewati. Simpan rahasia di luar folder ini.
- Edit lokal dan cadangan hanya untuk Markdown aktif. Untuk memperbarui sumber, gunakan **Simpan & ekspor → Google Drive** lalu pilih berkas asli melalui Picker. Nama dan ID sumber harus cocok. Pengiriman tetap memerlukan tinjauan dan konfirmasi.

### Konfigurasi untuk pemilik proyek dan mode Picker

1. Di [Google Cloud](https://console.cloud.google.com/apis/dashboard), pilih proyek yang sudah digunakan untuk sinkronisasi. Aktifkan [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) dan [Google Picker API](https://console.cloud.google.com/apis/library/picker.googleapis.com).
2. Di Google Auth Platform, cek informasi aplikasi dan [Audience](https://console.cloud.google.com/auth/audience). Jika aplikasi External masih Testing, tambahkan akun pemakai sebagai test user. Tambahkan scope https://www.googleapis.com/auth/drive.file pada Data Access. Pertahankan konfigurasi skrip desktop yang masih dipakai.
3. Di [Clients](https://console.cloud.google.com/auth/clients) buat klien baru jenis **Web application**. Daftarkan Authorized JavaScript origin `https://aldigunawan-dev.github.io` tanpa jalur atau garis miring terakhir. Alur ini menggunakan popup.
4. Di [Credentials](https://console.cloud.google.com/apis/credentials) buat API key untuk Google Picker. Pada Websites, daftarkan dua entri terpisah, `https://aldigunawan-dev.github.io/*` dan `https://docs.google.com/*`. Google Picker berjalan dalam iframe dari docs.google.com. Pada Restrict key, pilih Google Picker API dan Google Drive API. Catat nomor proyek numerik di [halaman proyek](https://console.cloud.google.com/home/dashboard).
5. Di situs resmi, buka **Google Drive** dan isi API key terbatas. Jika memakai proyek lain, ubah Client ID Web dan nomor proyek di bagian OAuth Web. Opsi ingat konfigurasi menyimpan tiga nilai web tersebut tanpa enkripsi di localStorage. Gunakan hanya pada perangkat pribadi. Origin GitHub Pages digunakan bersama dengan proyek lain di domain pengguna yang sama. Gunakan domain khusus bila ada situs lain yang tidak tepercaya.
6. Pilih **Masuk dengan Google → Pilih berkas Drive**. Pilih beberapa berkas .md asli, lalu **Buka pilihan**. Ulangi per subfolder. **Daftar akses** menawarkan berkas yang sudah dibagikan ke aplikasi. Pilih hanya berkas aktif dan hindari nama ganda.

### Mengelola perubahan

- Gunakan **Simpan & ekspor → Google Drive → Periksa pembaruan**. Buka dokumen lalu pilih **Tinjau Drive** untuk membandingkan isi. Bila versi luar berubah, unduh hasil edit lokal dan ambil sumber terbaru sebelum menggabungkan secara manual.
- Saat mengirim, situs memeriksa versi Drive lagi dan membaca kembali hasil. Pemeriksaan ini tidak menjamin penguncian atomik jika dua orang mengubah berkas tepat bersamaan. Hindari menulis paralel lewat skrip dan web.
- **Riwayat → Muat revisi Drive** menampilkan revisi yang masih disediakan Google untuk berkas tersebut. Retensi Google terbatas. Tetap simpan salinan penting. Pemulihan masuk ke sesi lokal dahulu.
- Dokumen lokal dapat disalin sebagai berkas baru di Drive Saya. Pilihan ini membuat salinan terpisah. Gunakan dokumen tertaut untuk memperbarui sumber asli.
- Token OAuth hanya berada dalam memori tab. Masuk ulang saat kedaluwarsa. Keluar membersihkan token sesi. Untuk mencabut izin akun, gunakan [koneksi Google](https://myaccount.google.com/connections).
- Sinkronisasi berjalan atas permintaan saat situs terbuka. Tidak ada proses latar belakang, pengubahan Google Docs, penggantian nama otomatis atau sinkronisasi direktori laptop.

## Publikasi

GitHub Pages menerbitkan root branch `gh-pages`. Setelah meninjau perubahan `main`, majukan `gh-pages` ke commit yang telah diuji dan cek [Actions](https://github.com/aldigunawan-dev/melankolis-data/actions). Untuk pengembangan lokal gunakan server statis dari direktori aplikasi saja. Daftarkan origin lokal secara terpisah jika perlu menguji OAuth.

Dependensi lokal dan lisensinya ada di vendor (fflate, Marked, DOMPurify, jsdiff). Pustaka Google dimuat ketika membuka integrasi Drive. Referensi pengembang tersedia untuk [OAuth Web](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Google Picker](https://developers.google.com/workspace/drive/picker/guides/web-picker-sample) dan [revisi Drive](https://developers.google.com/workspace/drive/api/guides/manage-revisions).
