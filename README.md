# Pos Batas Lintang

Simulasi petugas imigrasi di pos perbatasan, terinspirasi *Papers, Please*. Periksa paspor, baca gelagat pelintas, awasi CCTV, lalu putuskan siapa yang boleh lewat. Berbahasa Indonesia dan jalan langsung di browser HP atau laptop tanpa instalasi.

**Mainkan:** https://biilzaa.github.io/pos-batas-lintang/

## Cara bermain

1. **Panggil** pelintas. Dokumennya keluar dari celah di kiri meja. Geser kertas untuk menata, ketuk dua kali untuk memperbesar. Di HP, ketuk nama dokumen di atas meja.
2. **Periksa** dengan Buku Pedoman: aturan hari ini, peta kota, contoh cap asli, dan daftar buronan.
3. **Cocokkan** dua data yang janggal. Bukti menambah Rp10 rb dan membuka tombol Desak.
4. **Beri cap.** Ketuk capnya, atau seret ke paspor.
5. **Kejar target harian** di koran untuk bonus gaji.

| Cap | Kapan dipakai |
| --- | --- |
| Setujui | Semua surat lengkap, asli, dan sesuai |
| Tolak | Surat kurang, kedaluwarsa, atau datanya berbeda |
| Tahan | Identitas palsu, cap palsu, barang selundupan, atau buronan |

## Alat

- **Tanya:** tujuan, lama tinggal, tanggal lahir, dan isi koper. Jawaban tercatat dan bisa dicocokkan dengan dokumen.
- **Gelagat:** orang yang gugup menghindari tatapan, sering berkedip, dan berkeringat. Itu petunjuk, bukan bukti.
- **Lampu UV, sidik jari, X-ray:** memakan waktu kerja, pakai saat curiga.
- **CCTV:** kalau ada yang menerobos lajur 2, tekan Alarm.
- **Catatan aturan:** setelah dua data dicocokkan, nomor aturannya dilingkari pena dengan tulisan sesuai atau tidak cocok.
- **Petunjuk:** angkat telepon merah atau buka Buku Pedoman. Biayanya Rp10 rb per pelintas.
- **Listrik padam:** mulai hari 3, sidik jari dan X-ray bisa mati. Engkol genset sampai penuh.

## Mode

- **Kampanye:** tujuh hari dengan tokoh bersambung. Keputusan Anda muncul di koran besoknya dan menentukan akhir cerita.
- **Santai:** tanpa jam kerja dan tanpa tagihan.
- **Tanpa batas:** semua aturan sejak awal, ada versi ekstrem.

## Tombol

`Spasi` panggil, `B` pedoman, `I` cocokkan, `U` lampu UV, `R` rapikan, `L` lampu meja, `T` tanya, `A` alarm, `C` baki cap, `G` engkol genset, `H` telepon pengawas, `1` `2` `3` setujui, tolak, tahan, `P` jeda, `F` layar penuh.

## Menjalankan di komputer sendiri

Buka `index.html` di browser. Tidak ada proses build. Butuh browser dengan WebGL.

| Berkas | Isi |
| --- | --- |
| `js/people.js` | Wajah: bentuk dihitung di Web Worker, tiap ekspresi digambar sekali dengan WebGL |
| `js/scene.js` | Kamera CCTV |
| `js/game.js` | Aturan, pelintas, meja, cerita, dan alur hari |
| `css/style.css` | Tampilan |
| `img/` | Benda, bahan, dan pemandangan hasil render path tracing (WebP, sekitar 1 MB) |
| `sw.js` | Simpanan berkas: kunjungan berikutnya lebih cepat dan bisa tanpa internet |

Setiap mengubah berkas, naikkan angka `?v=` di `index.html` supaya pemain mendapat versi baru.
