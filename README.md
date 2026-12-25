# Smart Farming TOGA Tulip

Dasbor pemantauan dan kendali irigasi kebun **Tanaman Obat Keluarga (TOGA)** berbasis IoT untuk Kelompok TOGA Tulip, RT 03 (demplot utama) dan RT 09 (titik evaluasi), Kelurahan Karya Merdeka, Samboja Barat, Kutai Kartanegara.

Program **PPK Ormawa 2026, Ouroboros Technology, Institut Teknologi Kalimantan (ITK)**.

> **Status: prototipe.** Tanpa kredensial HiveMQ dan Firebase, aplikasi berjalan dengan simulator ESP32 bawaan dan data contoh. Setiap layar yang menampilkan data simulasi atau data contoh diberi label jelas. Angka di dalamnya **bukan** hasil pengukuran lapangan.

---

## Apa yang bisa dilakukan

| Menu | Untuk apa |
| --- | --- |
| **Beranda** | Satu kotak status besar yang langsung menjawab "kebun aman atau tidak, dan apa yang harus dilakukan", lalu tiga jawaban cepat (air tandon, pompa, tanah). Di bawahnya: status ESP32 (Online / Sinyal lemah / Offline, mode lokal), listrik, pompa (Menyala / Mati / Terkunci), mode Otomatis/Manual, kelembapan tanah per bedeng di peta lahan, air tandon (% dan liter), debit air per jam, suhu dan kelembapan udara, pH dan kekeruhan air, serta capaian target program. |
| **Siram** | Mengubah mode Otomatis/Manual, menyalakan/mematikan pompa dengan **kunci pengaman**, mengatur ambang kelembapan per kelompok tanaman, batas aman tandon, dan maksimal 4 jadwal siram harian. |
| **Laporan** | Perbandingan **14 hari awal vs 14 hari pascainstalasi**: penghematan air (L/m²), ketercapaian siklus siram, grafik harian, tabel log air harian dengan **Export CSV**, dan riwayat perawatan saringan. |
| **Bedeng** | Daftar bedeng TOGA (kunyit, temulawak, kencur, bunga telang, sereh, kemangi, lidah buaya, sirih), kondisi tanah, catatan perawatan rutin, dan catatan panen umum per bedeng. |
| **Peringatan** | Peringatan kritis dan biasa beserta langkah penanganan singkat, tombol **Tandai selesai / Catat perawatan**, dan riwayat penanganan oleh kader. |

### Peran pengguna

| Peran | Hak akses |
| --- | --- |
| Kader | Melihat semua, ubah mode Otomatis/Manual, nyalakan/matikan pompa (tetap dijaga kunci pengaman), catat perawatan, panen, dan tutup peringatan. |
| Tim Teknis | Semua hak kader, ditambah mengubah ambang batas tanah, batas aman tandon, dan jadwal siram. |
| Pengamat | Hanya melihat (Kelurahan, dosen pendamping). |

> Pada prototipe ini belum ada login. Peran dipilih dari menu di kanan atas dan dikirim lewat header `x-demo-role`. Ini untuk memperagakan pembagian hak akses, **bukan** pengaman. Sebelum dipakai di lapangan, ganti dengan autentikasi sungguhan (misalnya Firebase Authentication).

---

## Cara menjalankan

Butuh **Node.js 20 atau lebih baru**.

```bash
npm install
npm run dev
```

Buka <http://localhost:3000>. Tanpa file `.env.local`, dasbor langsung hidup memakai simulator bawaan: RT 03 dalam kondisi normal, RT 09 dalam kondisi kemarau dengan sinyal lemah (sinyal putus 2,5 menit setiap 8 menit, dan tandon cepat habis jika pompa dinyalakan manual, sehingga kunci pengaman bisa dicoba).

Perintah lain:

| Perintah | Fungsi |
| --- | --- |
| `npm run simulate` | Menjalankan simulator ESP32 terpisah (lihat di bawah). |
| `npm run typecheck` | Membuat tipe rute Next.js lalu memeriksa TypeScript. |
| `npm run lint` | ESLint. |
| `npm run build` lalu `npm start` | Versi produksi. |

### Menghubungkan HiveMQ dan Firebase

Salin `.env.example` menjadi `.env.local`, lalu isi bagian yang diperlukan. Semuanya opsional:

- **HiveMQ** (`HIVEMQ_URL`, `HIVEMQ_USERNAME`, `HIVEMQ_PASSWORD`): jika lengkap, server berlangganan telemetri dari broker dan simulator bawaan dimatikan.
- **Firebase** (`FIREBASE_*`): jika lengkap, status langsung ditulis ke Realtime Database dan semua log/peringatan ke Firestore.
- `SEED_DEMO_DATA=false` setelah data lapangan mulai dicatat, supaya data contoh tidak muncul lagi.

---

## Simulator ESP32

Simulator meniru perilaku alat di kebun: menyimpan ambang dan jadwal terakhir, menyiram sendiri saat sinyal putus, dan **mengunci pompa sendiri** saat tandon rendah.

```bash
# semua titik, telemetri tiap 5 detik
npm run simulate

# hanya RT 09, skenario kemarau + air keruh, tiap 2 detik
npm run simulate -- --site rt09 --scenario kemarau,keruh --interval 2

# bantuan
npm run simulate -- --help
```

Skenario: `normal`, `kemarau` (pasokan sungai lemah), `keruh` (saringan cepat tersumbat), `listrik` (tegangan naik turun), `sinyal` (sinyal lemah).

Jalur kirim dipilih otomatis:

- **HiveMQ terisi**: simulator memakai MQTT seperti alat asli, termasuk pesan *Last Will* `offline` saat terputus.
- **HiveMQ kosong**: simulator mengirim ke `POST /api/ingest` di dasbor (alamat diatur dengan `--target` atau `SIMULATOR_TARGET`). Jawaban server berisi perintah terakhir, menggantikan topik perintah MQTT. Selama simulator ini mengirim data, simulator bawaan untuk titik yang sama berhenti sementara.

---

## Arsitektur

```mermaid
flowchart LR
    subgraph Kebun["Kebun (RT 03 / RT 09)"]
        S["Sensor: tanah per bedeng, level tandon,<br/>debit, pH, kekeruhan, DHT22, tegangan"]
        E["ESP32<br/>aturan lokal + kunci pengaman"]
        P["Pompa + katup per bedeng"]
        S --> E --> P
    end

    subgraph Cloud
        B["HiveMQ Cloud<br/>MQTT over WSS/TLS"]
        H["Server Next.js (Node.js)<br/>hub + rule engine + safety lock"]
        R["Firebase Realtime DB<br/>live/{siteId}"]
        F["Firestore<br/>histori, log, peringatan"]
    end

    D["Dasbor web<br/>Next.js + Tailwind"]

    E <-->|"telemetry / command / status"| B
    B <--> H
    H -->|status langsung| R
    H -->|log & agregat 15 menit| F
    H -->|"SSE /api/sites/{id}/stream"| D
    D -->|"REST: perintah, catatan, export CSV"| H
    SIM["Simulator ESP32<br/>npm run simulate"] -.->|"MQTT atau POST /api/ingest"| H
```

**Kenapa backend ada di dalam Next.js?** Supaya prototipe cukup dijalankan dengan satu perintah. Modul backend di `server/` tidak bergantung pada React dan bisa dipindah ke layanan Node.js terpisah tanpa diubah.

**Kenapa SSE, bukan WebSocket?** Server-Sent Events berjalan di atas HTTP biasa, lebih tahan terhadap jaringan seluler yang lemah, dan browser menyambung ulang sendiri. Dasbor menambahkan *backoff* hingga 30 detik dan menganggap koneksi mati jika 20 detik tidak ada data.

### Kunci pengaman pompa (safety interlock)

Pompa **tidak boleh** menyala jika air tandon sama dengan atau di bawah batas aman (bawaan 20%) atau listrik terganggu. Aturan ini dijalankan di tiga tempat dengan fungsi yang sama (`lib/domain/safety.ts`):

1. **Dasbor**: tombol "Nyalakan pompa" dinonaktifkan dan alasannya ditulis di sebelahnya.
2. **Server**: `POST /command` ditolak dengan status `409` dan pesan penanganan.
3. **ESP32** (ditiru di `simulator/device-model.ts`): memeriksa lagi sendiri, jadi pompa tetap aman walau internet putus.

Kunci baru dibuka setelah air naik **5% di atas batas**, supaya relai tidak hidup-mati terus saat tandon terisi pelan.

### Rumus target program

```
Efisiensi air (%) = (L/m² awal − L/m² akhir) ÷ L/m² awal × 100%      target ≥ 10%
Ketercapaian siklus (%) = siklus aktual ÷ siklus terjadwal × 100%    target ≥ 90%
```

L/m² dihitung per hari dari total liter dibagi luas bedeng yang dicatat hari itu. Siklus yang dilewati karena hujan dihitung tercapai, karena aturan otomatis memang bekerja.

---

## Kontrak data

### MQTT

| Topik | Arah | QoS / retain | Isi |
| --- | --- | --- | --- |
| `ouroboros/toga/{siteId}/telemetry` | ESP32 → cloud, tiap 5 detik | 0 / tidak | `TelemetryPayload` |
| `ouroboros/toga/{siteId}/command` | cloud → ESP32 | 1 / **ya** | `CommandPayload` |
| `ouroboros/toga/{siteId}/status` | ESP32 (LWT) | 1 / ya | `online` atau `offline` |

Contoh telemetri (`schema: toga.telemetry.v1`):

```json
{
  "schema": "toga.telemetry.v1",
  "deviceId": "esp32-rt03-01",
  "siteId": "rt03",
  "seq": 1024,
  "timestamp": "2026-12-20T07:30:00Z",
  "power": { "status": "OK", "voltageV": 12.4 },
  "network": { "rssiDbm": -67 },
  "sensors": {
    "soil": [
      { "bedId": "B1", "moisturePct": 58.4 },
      { "bedId": "B4", "moisturePct": 51.0 }
    ],
    "waterLevelPct": 72.0,
    "waterVolumeL": 360,
    "flowRateLpm": 6.4,
    "flowTodayL": 118,
    "airTempC": 29.8,
    "airHumidityPct": 74.5,
    "waterPh": 6.8,
    "turbidityNtu": 7.3
  },
  "actuator": {
    "mode": "AUTO",
    "pumpState": "ON",
    "safetyLocked": false,
    "lockReason": null,
    "openValves": ["B1", "B4"],
    "controlSource": "CLOUD"
  }
}
```

Contoh perintah (`schema: toga.command.v1`). Ambang diatur **per kelompok tanaman**, karena rimpang mudah busuk jika tergenang sedangkan lidah buaya harus cepat kering:

```json
{
  "schema": "toga.command.v1",
  "commandId": "cmd-m4x2k1",
  "issuedAt": "2026-12-20T07:31:00Z",
  "mode": "MANUAL",
  "pumpState": "OFF",
  "config": {
    "tankMinSafePct": 20,
    "groups": {
      "rimpang": { "minPct": 45, "maxPct": 70 },
      "herbal":  { "minPct": 50, "maxPct": 75 },
      "bunga":   { "minPct": 40, "maxPct": 70 },
      "sukulen": { "minPct": 20, "maxPct": 40 }
    },
    "schedule": [
      { "id": "s1", "time": "06:00", "durationMin": 10, "enabled": true },
      { "id": "s2", "time": "16:30", "durationMin": 10, "enabled": true }
    ]
  }
}
```

### Firebase

| Lokasi | Isi |
| --- | --- |
| RTDB `live/{siteId}` | Telemetri terakhir, status perangkat, perintah yang menunggu konfirmasi. |
| `telemetry_history/{siteId-bucket}` | Rata-rata per 15 menit: level tandon, tanah, liter, suhu, kekeruhan. |
| `daily_water_logs/{siteId-tanggal-bedeng}` | Log harian per bedeng: liter, luas, siklus rencana vs aktual, menit kerja manual, tanah, hujan, pH/kekeruhan, gangguan, tindakan. |
| `filter_maintenance/{id}` | Perawatan saringan dan tandon, kekeruhan sebelum dan sesudah. |
| `bed_care_logs/{id}` | Perawatan bedeng: penyiangan, pupuk, hama, pangkas, siram manual. |
| `harvest_logs/{id}` | Panen per bedeng: tanaman, bagian, bobot (kg), kualitas. |
| `alerts/{id}` | Peringatan, status kondisi, dan catatan penanganan kader. |
| `commands/{commandId}` | Jejak perintah yang dikirim dan perannya. |

> Pada prototipe, server **menulis** ke Firebase sebagai cermin, sedangkan dasbor **membaca** dari memori server. Artinya data yang dicatat hilang saat server dimulai ulang, kecuali tersimpan di Firestore. Langkah berikutnya: membaca kembali dari Firestore saat server mulai.

### REST API

| Metode & jalur | Fungsi |
| --- | --- |
| `GET /api/sites/{siteId}/stream` | SSE, mengirim `LiveSnapshot` setiap ada telemetri. |
| `GET /api/sites/{siteId}/live` | Satu snapshot (untuk skrip/debug). |
| `POST /api/sites/{siteId}/command` | Mode, pompa manual, ambang, jadwal. `403` peran, `409` kunci pengaman. |
| `GET /api/sites/{siteId}/water-logs` | Log air harian + perawatan saringan. |
| `GET /api/sites/{siteId}/water-logs/export?phase=AWAL\|PASCA&bed=B1` | CSV (pemisah `;`, siap Excel Indonesia). |
| `POST /api/sites/{siteId}/filter-logs` | Catat perawatan saringan. |
| `GET/POST /api/sites/{siteId}/garden` | Catatan perawatan (`type: care`) dan panen (`type: harvest`). |
| `GET /api/sites/{siteId}/alerts`, `PATCH .../alerts/{id}` | Daftar dan penutupan peringatan. |
| `POST /api/ingest` | Masukan telemetri dari simulator HTTP. |
| `GET /api/health` | Sumber data aktif dan status broker. |

---

## Struktur folder

```
app/                       Rute Next.js (App Router)
  [siteId]/                /rt03, /rt03/kontrol, /analitik, /bedeng, /peringatan
  api/                     Route handler: SSE, perintah, log, export CSV, ingest
features/                  UI per fitur
  overview/ control/ analytics/ beds/ alerts/
  live/                    Koneksi SSE + sambung ulang, pengambil data REST
  shell/                   Navigasi, header, pemilih lokasi dan peran
components/
  ui/                      Komponen shadcn/ui (ikon diganti react-icons Tabler)
  common/                  Status, pita kelembapan, angka animasi, panel, empty/error state
  brand/                   Logo prototipe (SVG)
lib/domain/                Logika bisnis murni, dipakai bersama UI, server, simulator:
                           tipe kontrak, kunci pengaman, status, KPI, katalog peringatan
server/                    Lapisan I/O (hanya server)
  hub.ts                   Status langsung per lokasi, pemilih sumber data, rekonsiliasi peringatan
  mqtt/                    mqtt-subscriber (HiveMQ) dan topik
  rule-engine/             safety-lock (validasi perintah) dan alert-rules
  firebase/                firebase-service (RTDB + Firestore, dimuat hanya jika dikonfigurasi)
  store/                   Penyimpanan memori + pembuat data contoh
simulator/                 Model perilaku ESP32 dan skrip `npm run simulate`
```

### Paket yang dipakai

Next.js 16 (App Router, Cache Components), TypeScript *strict*, font Google Sans (next/font), Tailwind CSS 4, shadcn/ui (Radix), `react-icons` (set Tabler saja), `recharts`, `mqtt`, `firebase-admin` (dimuat malas), `sonner`, dan `tsx` untuk simulator. Angka beranimasi terinspirasi CountUp dari React Bits, ditulis ulang tanpa pustaka animasi.

---

## Istilah singkat

| Istilah | Arti |
| --- | --- |
| **ESP32** | Mikrokontroler di kotak panel kebun yang membaca sensor dan menyalakan pompa. |
| **MQTT** | Cara kirim pesan ringan antar alat lewat internet, cocok untuk sinyal lemah. |
| **HiveMQ** | Layanan perantara (*broker*) MQTT di internet. |
| **LWT (Last Will)** | Pesan "offline" yang dikirim broker jika alat tiba-tiba hilang. |
| **Local-first / fail-safe** | Alat tetap bekerja sendiri memakai aturan tersimpan walau internet putus, dan memilih kondisi aman (pompa mati) jika ragu. |
| **Interlock** | Kunci otomatis yang mencegah pompa menyala dalam kondisi berbahaya. |
| **NTU** | Satuan kekeruhan air. Makin tinggi makin keruh; di atas 10 NTU saringan perlu dicek. |
| **pH** | Tingkat asam/basa air. Untuk siram tanaman herbal, wajarnya 6,0 sampai 7,8. |
| **L/m²** | Liter air per meter persegi bedeng, dasar perhitungan penghematan air. |
| **RSSI (dBm)** | Kekuatan sinyal. Di bawah −85 dBm dianggap lemah. |
| **SSE** | Jalur satu arah dari server ke browser untuk data langsung. |

---

## Yang belum ada (jujur)

- Login dan hak akses sungguhan (peran masih simulasi).
- Membaca ulang data dari Firestore saat server dimulai.
- Firmware ESP32 asli. Simulator mengikuti kontrak yang sama, jadi firmware cukup mematuhi topik dan payload di atas.
- Data lahan RT 09, posisi bedeng, dan jenis tanaman per bedeng masih contoh. Sesuaikan di `lib/domain/sites.ts` setelah survei lapangan.

Licenses by : Suki Liar Asli Karang Joang
