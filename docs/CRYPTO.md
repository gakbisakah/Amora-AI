# Spesifikasi Kriptografi Amora AI (`docs/CRYPTO.md`)

Seluruh primitif kriptografi menggunakan **W3C Web Crypto API (`crypto.subtle` & `crypto.getRandomValues`)** di sisi klien dan `pgcrypto` di PostgreSQL. Dilarang membuat algoritma kripto sendiri atau memakai `Math.random()` untuk keamanan.

## 1. Keutuhan Berkas (SHA-256)
- `crypto.subtle.digest('SHA-256', fileArrayBuffer)` menghitung digest 32-byte (64 karakter hex) secara lokal.
- Berkas asli tidak pernah dikirim melalui jaringan.

## 2. Tanda Tangan Digital Persisten & Non-Extractable (ECDSA P-256)
- Pasangan kunci dibangkitkan dengan `{ name: 'ECDSA', namedCurve: 'P-256' }` dan `extractable: false`.
- Objek `CryptoKey` disimpan langsung di IndexedDB (`amora_keystore_v1`), sehingga kunci privat **tidak dapat diekspor** oleh JavaScript maupun pihak ketiga.
- Sidik jari kunci (`signer.fingerprint`) adalah `SHA-256` dari JWK publik kanonik (`{ crv, kty, x, y }`).
- Kunci publik + sidik jari didaftarkan ke tabel `user_keys` di Supabase. Rotasi kunci menandai kunci lama `rotated` (`revoked_at`) dan membuat pasangan kunci non-extractable baru.
- Format payload tanda tangan v2: `2|<sha256_hex>|<iso8601_timestamp>|<signer_fingerprint>`.

## 3. Bukti Waktu (OpenTimestamps & RFC 3161)
- **OpenTimestamps (`.ots`)**: Hanya digest 32-byte dikirim ke calendar publik. Verifikator lokal mem-parse header magic OTS, mencocokkan digest SHA-256, dan mendeteksi atestasi `PendingAttestation` (menunggu) maupun `BitcoinBlockHeaderAttestation` (terkonfirmasi blok Bitcoin `#N`).
- **RFC 3161 (`.tsq` / `.tsr`)**: Membangun ASN.1 DER `TimeStampReq` lokal (SHA-256 + nonce 8-byte WebCrypto) dan memverifikasi keberadaan digest di dalam respons `.tsr`.

## 4. Enkripsi Paket Kasus E2EE (AES-256-GCM)
- Kunci simetris 256-bit dibangkitkan per paket (`AES-GCM`, IV 96-bit acak).
- Server (`case_packages`) **hanya** menyimpan `ciphertext_b64` dan `iv_b64`.
- Kunci mentah diekspor ke base64url dan diletakkan **hanya di fragmen URL (`#k=...`)** yang tidak pernah dikirim dalam permintaan HTTP ke server.

## 5. Cadangan Lokal Terenkripsi (PBKDF2 + AES-256-GCM)
- Derivasi kunci: `PBKDF2` dengan `SHA-256`, `310.000` iterasi, dan salt 128-bit acak.
- Enkripsi: `AES-256-GCM` dengan IV 96-bit acak.

## 6. Rantai Hash Chain of Custody
- Setiap entri `custody_log` mengikat `entry_hash = SHA-256(prev_hash | case_ref | action | actor_role | created_at | metadata)`.
- Entri pertama memakai `prev_hash = 00...00` (64 nol). Mutasi (`UPDATE`/`DELETE`) diblokir trigger database.
