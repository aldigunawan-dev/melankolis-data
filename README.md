# melankolis-data

[Buka Arsip Melankolis](https://aldigunawan-dev.github.io/melankolis-data/)

Data explorer untuk arsip dan konteks Melankolis.

## Melankolis · Arsip Novel

Aplikasi statis berbahasa Indonesia untuk mencari dan membaca dokumen konteks. Paket berisi kode aplikasi dan tiga dokumen contoh fiktif yang tertanam di aplikasi.

## Pakai

1. Buka halaman, lalu pilih **Pilih berkas konteks**. Untuk mencoba tanpa data pribadi, pilih **Lihat contoh**.
2. Pilih satu ZIP atau beberapa berkas `.md` / `.markdown`. ZIP boleh memuat subfolder seperti `bootstrap/`, `references/`, dan `mapping/`. Aplikasi membaca berkas Markdown secara rekursif. Aset di dalam ZIP seperti gambar dan Draw.io dilewati.
3. Pilih kategori atau gunakan kolom pencarian. Untuk pintasan keyboard, tekan `/`.
4. Pilih hasil untuk membuka dokumen pada bagian yang cocok. Daftar bagian dan rujukan `FILE#SECTION-ID` membantu berpindah jika dokumen tujuan ikut diimpor.

Satu impor memuat satu kumpulan dokumen. Impor berikutnya yang berhasil mengganti kumpulan sebelumnya. Impor dibatasi sampai 50 MB dan 1.000 dokumen Markdown. Untuk memakai konteks terbaru, impor kembali ZIP yang sudah diperbarui.

Berkas dan indeks pencarian ada di memori tab. Setelah halaman dimuat ulang, impor kembali berkas. Aplikasi tidak mengunggah isi berkas, menggunakan penyimpanan browser, atau mengakses Drive. Semua dependensi sudah tersedia di dalam paket.

## Publikasi GitHub Pages

GitHub Pages menerbitkan isi root branch `gh-pages`. Kode sumber ada di `main`. Simpan ZIP konteks dan naskah di luar repositori publik ini.

Setelah perubahan aplikasi di `main` diuji, periksa daftar berkas dan majukan `gh-pages` ke commit yang sudah ditinjau. Perubahan di `main` saja belum memperbarui situs. Pantau hasil publikasi di [Actions](https://github.com/aldigunawan-dev/melankolis-data/actions).

[Dokumentasi GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Jalankan secara lokal

Buka terminal di folder hasil ekstrak, jalankan `python3 -m http.server 8000`, lalu buka `http://localhost:8000`.

## Dependensi

- fflate 0.8.2 untuk membuka ZIP.
- Marked 18.4.2 untuk membaca Markdown.
- DOMPurify 3.4.10 untuk menyaring HTML hasil render.

Lisensi tersedia di folder `vendor/`.

## Pencarian dan navigasi

- Pilihan **Kata utuh** aktif saat pertama kali dibuka. Matikan untuk menemukan potongan kata. Pencarian memeriksa semua kata dalam kombinasi judul, nama berkas, ID, dan isi tiap bagian. Frasa yang berurutan mendapat prioritas.
- Kategori ditentukan dari nama dan jalur berkas. Pilih **Semua dokumen** untuk menghapus filter kategori. **Terakhir dibaca** menampilkan hingga 15 dokumen selama sesi aktif.
- Tautan Markdown lokal dan rujukan seperti `WORLD_CONTEXT#WORLD-RUMAH-POS` bisa diikuti saat dokumen dan bagian tujuan tersedia. Tekan Esc di luar kolom input untuk kembali. Gunakan pencarian daftar bagian pada dokumen panjang.
- Untuk membuka aplikasi tanpa server, ekstrak paket dan buka index.html di Chrome. Semua berkas pendukung harus tetap di lokasi relatif yang sama.
- Jangan unggah ZIP data, konfigurasi akses, atau dokumen pribadi ke GitHub. Aplikasi tidak menyinkronkan perubahan Drive.

## Rencana pengembangan

1. Versi ini mendukung baca dan cari lokal, navigasi antardokumen, serta riwayat sesi.
2. Tahap selanjutnya dapat menambahkan pemilihan berkas Drive privat dengan izin baca terbatas dan pemutusan akses. Uji perubahan izin dan pembaruan indeks sebelum mengaktifkan sinkronisasi.
3. Tampilan kronologi, relasi, dan perkembangan per act membutuhkan rujukan sumber serta status keputusan yang eksplisit agar rencana dapat dibedakan dari kejadian dalam naskah.
