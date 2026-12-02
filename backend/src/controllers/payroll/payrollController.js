
import { prisma } from "../../config/db.js";
import { createLedgerEntry } from "../../utils/journalHelper.js";
import { NotificationService } from "../../utils/firebase/notificationService.js";

// ─────────────────────────────────────────────────────────────────────────────
// HELPER: Kalkulasi gaji berdasarkan tipe kontrak
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Mendapatkan rentang tanggal untuk absensi dan gaji berdasarkan bulan periode.
 * Menggunakan batas WIB (UTC+7) secara eksplisit agar konsisten di server UTC maupun WIB
 * dan tidak menyerap jatuh tempo cicilan bulan berikutnya (mis. 1 Des 00:00 WIB = 30 Nov 17:00 UTC).
 */
function getPayrollDateRanges(periode) {
  const periodDate = new Date(periode);
  const wibDate = new Date(periodDate.getTime() + 7 * 60 * 60 * 1000);
  const year = wibDate.getUTCFullYear();
  const month = wibDate.getUTCMonth(); // 0-indexed

  // Rentang untuk record Gaji (1 s/d akhir bulan WIB)
  const gajiStart = new Date(Date.UTC(year, month, 1, 0, 0, 0, 0) - 7 * 60 * 60 * 1000);
  const gajiEnd = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999) - 7 * 60 * 60 * 1000);

  // Rentang untuk cut-off Absensi, Pinjaman, Kasbon (21 bulan lalu - 20 bulan ini WIB)
  const cutoffStart = new Date(Date.UTC(year, month - 1, 21, 0, 0, 0, 0) - 7 * 60 * 60 * 1000);
  const cutoffEnd = new Date(Date.UTC(year, month, 20, 23, 59, 59, 999) - 7 * 60 * 60 * 1000);

  return { periodDate, gajiStart, gajiEnd, cutoffStart, cutoffEnd };
}

/**
 * Hitung durasi jam kerja dari jamMasuk → jamKeluar (dalam jam, float)
 */
function hitungJamKerja(jamMasuk, jamKeluar) {
  if (!jamMasuk || !jamKeluar) return 0;
  const masuk = new Date(jamMasuk);
  const keluar = new Date(jamKeluar);
  const diffMs = keluar.getTime() - masuk.getTime();
  if (diffMs <= 0) return 0;
  return diffMs / (1000 * 60 * 60); // jam
}

/**
 * Fitur keterlambatan dinonaktifkan karena belum ada jadwal kerja
 */
function hitungMenitTerlambat(jamMasuk, jamStandarMasuk = "07:00") {
  return 0;
}

/**
 * Core kalkulasi gaji — dipakai oleh preview, createGaji, dan bulk
 * Mengembalikan breakdown lengkap
 */
async function kalkulasiGaji(karyawan, absensiList, kegiatanList, loanDetails, kasbonList, config, overrides = {}) {
  const tipePenggajian = (karyawan.tipePenggajian || "BULANAN").toUpperCase();
  const gajiPokok = karyawan.gajiPokok || 0;
  const tunjanganLama = karyawan.tunjangan || 0;
  const potonganDefault = karyawan.potongan || 0;

  const tunjanganJabatan = karyawan.tunjanganJabatan || 0;
  const tunjanganKeluarga = karyawan.tunjanganKeluarga || 0;
  const baseTunjanganMakan = karyawan.tunjanganMakan || 0;
  const baseTunjanganTransport = karyawan.tunjanganTransport || 0;
  const baseTunjanganKehadiran = karyawan.tunjanganKehadiran || 0;
  const tunjanganShift = karyawan.tunjanganShift || 0;

  // ── Rekap absensi ──
  const hariHadir = absensiList.filter((a) => a.status === "HADIR" || a.status === "TERLAMBAT").length;
  const hariAlfa  = absensiList.filter((a) => a.status === "ALFA").length;
  const hariIzin  = absensiList.filter((a) => ["IZIN", "SAKIT", "CUTI"].includes(a.status)).length;
  const hariTerlambat = 0; // Fitur keterlambatan dinonaktifkan

  // ── Hitung Upah Lembur Dinamis (Per Jam/Hari) & Basis Data ──
  let baseHourlyLembur = 0;
  if (tipePenggajian === "HARIAN_BULANAN" || tipePenggajian === "HARIAN") {
    baseHourlyLembur = (karyawan.gajiPokok * 25) / 173;
  } else {
    baseHourlyLembur = karyawan.gajiPokok / 173;
  }

  const p1 = config?.pengaliLemburJam1 || 1.25;
  const p2 = config?.pengaliLemburJam2 || 1.25;
  const p3 = config?.pengaliLemburJam3 || 1.25;
  const p4 = config?.pengaliLemburJam4 || 1.25;
  const p5 = config?.pengaliLemburJam5 || 1.25;
  const p6 = config?.pengaliLemburJam6 || 1.25;

  const minJamKerjaUangMakan = config?.minJamKerjaUangMakan || 4;
  const minJamLemburUangMakan = config?.minJamLemburUangMakan || 3;
  const baseUangMakanLembur = karyawan.uangMakanLembur || 0;

  // ── Jam kerja detail per hari ──
  // Prioritas: jamKerjaDisetujui (admin validated) > hitung dari jamKeluarDisetujui > hitung dari jamKeluar asli
  // Jam kegiatan (survey/dinas) diakumulasi ke hari yang sama — hitung via tanggal WIB
  const getWibDateStr = (dateObj) => {
    const d = new Date(new Date(dateObj).getTime() + 7 * 60 * 60 * 1000);
    return d.toISOString().split('T')[0];
  };
  const kegiatanByDate = new Map();
  for (const k of kegiatanList || []) {
    const key = getWibDateStr(k.tanggal);
    kegiatanByDate.set(key, (kegiatanByDate.get(key) || 0) + (k.durasiJam || 0));
  }
  const totalJamKegiatan = Math.round((kegiatanList || []).reduce((s, k) => s + (k.durasiJam || 0), 0) * 100) / 100;

  const detailHarian = absensiList.map((a) => {
    let jamKerja;
    if (a.jamKerjaDisetujui !== null && a.jamKerjaDisetujui !== undefined) {
      // Admin sudah validasi — pakai nilai yang disetujui
      jamKerja = a.jamKerjaDisetujui;
    } else {
      // Belum divalidasi — hitung dari jam keluar asli
      jamKerja = hitungJamKerja(a.jamMasuk, a.jamKeluar);
    }
    // Akumulasi jam kegiatan pada hari yang sama
    const jamKegiatanHariIni = kegiatanByDate.get(getWibDateStr(a.tanggal)) || 0;
    jamKerja += jamKegiatanHariIni;
    const menitTerlambat = 0; // Keterlambatan dinonaktifkan
    const threshold = config?.jamKerjaPerHari || 9;
    let jamLembur = a.jamLembur || 0;
    
    // Auto calculate lembur jika jam kerja melebihi threshold
    // Jika sudah divalidasi admin, kita PRIORITASKAN nilai a.jamLembur dari database (karena admin bisa input manual di dialog)
    let rawLemburCalc = jamLembur;

    if (!a.isValidated && jamKerja > threshold) {
      rawLemburCalc = jamKerja - threshold;
    } else if (a.isValidated && a.jamLembur) {
      rawLemburCalc = a.jamLembur;
    } else if (a.isValidated && !a.jamLembur && jamKerja > threshold) {
      rawLemburCalc = jamKerja - threshold;
    }

    // Terapkan aturan pembulatan koma ke semua kondisi (kurang dari 0.5 jam hangus)
    let intPart = Math.floor(rawLemburCalc);
    let fracPart = rawLemburCalc - intPart;
    jamLembur = fracPart < 0.5 ? intPart : Math.round(rawLemburCalc * 100) / 100;

    let jamLemburRaw = jamLembur; // Simpan nilai lembur sebelum dipotong aturan

    // Aturan 1: Waktu istirahat (hilang di jam ke-4, yaitu 3.1 s/d 4 jam)
    if (jamLembur > 3 && jamLembur <= 4) {
      jamLembur = 3;
    } else if (jamLembur > 4) {
      jamLembur -= 1;
    }

    // Aturan 2: Maksimal lembur mutlak 8 jam per hari dihapus, karena sudah diatur admin di Dialog Validasi Jam Kerja
    // if (jamLembur > 8) {
    //   jamLembur = 8;
    // }
    
    // Pastikan maksimal 2 desimal untuk mencegah floating point issue
    jamLembur = Math.round(jamLembur * 100) / 100;

    // Uang Makan Harian (Custom Rule Proyek)
    let uangMakanHariIni = 0;
    let gajiKerjaHariIni = 0;
    const normalJam = Math.max(0, jamKerja - jamLembur);
    const useUangMakan = overrides.hitungUangMakan !== false;

    // Kalkulasi Gaji Harian (Khusus HARIAN & HARIAN_BULANAN)
    if ((tipePenggajian === "HARIAN_BULANAN" || tipePenggajian === "HARIAN") && (a.status === "HADIR" || a.status === "TERLAMBAT")) {
      const dailyRate = karyawan.gajiPokok > 0 ? karyawan.gajiPokok : (config?.gajiPerHari || 0);
      const hourlyRateCustom = dailyRate / 7;
      
      if (normalJam > 0 && normalJam <= 3) {
        // <= 3 jam: minimum 3 jam
        gajiKerjaHariIni = hourlyRateCustom * 3;
      } else if (normalJam > 3 && normalJam <= 4) {
        // 4 jam: 4 jam
        gajiKerjaHariIni = hourlyRateCustom * 4;
      } else if (normalJam > 4) {
        // > 5 jam s/d 8 jam
        gajiKerjaHariIni = Math.min(dailyRate, hourlyRateCustom * Math.max(4, normalJam - 1));
      }
    }

    // Kalkulasi Uang Makan (Berlaku untuk SEMUA tipe penggajian jika dicentang)
    if (useUangMakan && (a.status === "HADIR" || a.status === "TERLAMBAT")) {
      const nominalUangMakan = baseTunjanganMakan || 0;
      // Syarat mendapat uang makan harian: Kerja lebih dari 3 jam normal
      if (normalJam > 3) {
        uangMakanHariIni = nominalUangMakan;
      }
    }

    // Uang Makan Lembur (Berdasarkan threshold config)
    let uangMakanLemburHariIni = 0;
    const useUangMakanLembur = overrides.hitungUangMakanLembur !== false;
    if (useUangMakanLembur && jamLembur >= minJamLemburUangMakan) {
      uangMakanLemburHariIni = baseUangMakanLembur;
    }

    // Upah Lembur Harian (Berdasarkan pengali config)
    let upahHariIni = 0;
    let jl = jamLembur;
    if (jl > 0) {
      if (jl >= 1) { upahHariIni += baseHourlyLembur * p1; jl -= 1; }
      else { upahHariIni += baseHourlyLembur * p1 * jl; jl = 0; }
    }
    if (jl > 0) {
      if (jl >= 1) { upahHariIni += baseHourlyLembur * p2; jl -= 1; }
      else { upahHariIni += baseHourlyLembur * p2 * jl; jl = 0; }
    }
    if (jl > 0) {
      if (jl >= 1) { upahHariIni += baseHourlyLembur * p3; jl -= 1; }
      else { upahHariIni += baseHourlyLembur * p3 * jl; jl = 0; }
    }
    if (jl > 0) {
      if (jl >= 1) { upahHariIni += baseHourlyLembur * p4; jl -= 1; }
      else { upahHariIni += baseHourlyLembur * p4 * jl; jl = 0; }
    }
    if (jl > 0) {
      if (jl >= 1) { upahHariIni += baseHourlyLembur * p5; jl -= 1; }
      else { upahHariIni += baseHourlyLembur * p5 * jl; jl = 0; }
    }
    if (jl > 0) {
      upahHariIni += baseHourlyLembur * p6 * jl;
    }

    return {
      tanggal: a.tanggal,
      status: a.status,
      jamMasuk: a.jamMasuk,
      jamKeluar: a.jamKeluar,
      jamKeluarDisetujui: a.jamKeluarDisetujui,
      jamKerja: Math.round(jamKerja * 100) / 100,
      jamLemburRaw: jamLemburRaw,
      jamLembur: jamLembur,
      menitTerlambat,
      isValidated: a.isValidated || false,
      uangMakanHariIni,
      uangMakanLemburHariIni,
      upahLemburHariIni: Math.round(upahHariIni),
      gajiKerjaHariIni: Math.round(gajiKerjaHariIni),
    };
  });

  const totalJamKerja  = detailHarian.reduce((s, d) => s + d.jamKerja, 0);
  const totalJamLembur = detailHarian.reduce((s, d) => s + d.jamLembur, 0);
  const upahLemburDinamis = detailHarian.reduce((s, d) => s + d.upahLemburHariIni, 0);
  const totalGajiKerjaHarian = detailHarian.reduce((s, d) => s + (d.gajiKerjaHariIni || 0), 0);


  // Hitung Tunjangan Tidak Tetap
  const tunjanganMakan = detailHarian.reduce((s, d) => s + d.uangMakanHariIni, 0);
  const uangMakanLembur = detailHarian.reduce((s, d) => s + d.uangMakanLemburHariIni, 0);
  const tunjanganTransport = baseTunjanganTransport * hariHadir;
  
  // Premi Hadir menyesuaikan hari hadir
  const tunjanganKehadiran = baseTunjanganKehadiran * hariHadir;

  const totalTunjanganTetap = tunjanganJabatan + tunjanganKeluarga;
  const totalTunjanganTidakTetap = tunjanganMakan + tunjanganTransport + tunjanganKehadiran + tunjanganShift + uangMakanLembur;
  const tunjangan = tunjanganLama + totalTunjanganTetap + totalTunjanganTidakTetap;

  // ── Kalkulasi pendapatan ──
  let gajiKerja = 0;
  let upahLembur = 0;
  let potonganTerlambat = 0;

  if (tipePenggajian === "HARIAN_BULANAN" || tipePenggajian === "HARIAN") {
    // Gaji harian: Kalkulasi berdasarkan rule harian dinamis (custom project)
    gajiKerja = totalGajiKerjaHarian;
    const useLembur = overrides.hitungLembur !== false;
    // Menggunakan perhitungan lembur dinamis (berdasarkan UU / Pengali)
    upahLembur = useLembur ? Math.round(upahLemburDinamis) : 0;
    potonganTerlambat = 0; // Keterlambatan dinonaktifkan
  } else {
    // Gaji bulanan: Ambil data gaji pokok dari master karyawan (tetap)
    const lemburPerJam = config?.lemburPerJam || 0;
    const potonganPerTerlambat = config?.potonganTerlambat || 0;

    gajiKerja = gajiPokok;
    const useLembur = overrides.hitungLembur !== false;
    // Karyawan Bulanan menggunakan tarif lembur tetap per jam (jika di-set di config) atau bisa juga dinamis
    // Sesuai UI note: Karyawan BULANAN hanya menggunakan tarif lembur
    upahLembur = useLembur ? Math.round(totalJamLembur * lemburPerJam) : 0;
    potonganTerlambat = 0; // Keterlambatan dinonaktifkan
  }

  // ── Potongan ──
  const potonganPinjamanCalculated = loanDetails.reduce((s, d) => s + Number(d.jumlahBayar), 0);
  const potonganKasbonCalculated   = kasbonList.reduce((s, k) => s + Number(k.jumlah), 0);
  
  const potonganPinjaman = Math.round(overrides.potonganPinjaman !== undefined ? overrides.potonganPinjaman : potonganPinjamanCalculated);
  const potonganKasbon   = Math.round(overrides.potonganKasbon !== undefined ? overrides.potonganKasbon : potonganKasbonCalculated);
  const pajak            = Math.round(overrides.pajak || 0);
  const potonganDpGaji   = Math.round(overrides.potonganDpGaji || 0);
  const potonganLain     = Math.round(overrides.potonganLain !== undefined ? overrides.potonganLain : potonganDefault);

  const totalPendapatan = Math.round(gajiKerja + tunjangan + upahLembur);
  const totalPotongan   = Math.round(potonganLain + pajak + potonganPinjaman + potonganKasbon + potonganTerlambat + potonganDpGaji);
  const total           = totalPendapatan - totalPotongan;

  return {
    tipePenggajian,
    // Pendapatan
    gajiKerja,       // gajiPokok (bulanan) atau hariHadir×gajiPerHari (harian)
    tunjangan,
    tunjanganJabatan,
    tunjanganKeluarga,
    tunjanganMakan,
    uangMakanLembur,
    tunjanganTransport,
    tunjanganKehadiran,
    tunjanganShift,
    upahLembur,
    totalPendapatan,
    // Potongan
    potonganLain,
    pajak,
    potonganPinjaman,
    potonganKasbon,
    potonganTerlambat,
    potonganDpGaji,
    totalPotongan,
    // Bersih
    total,
    // Absensi
    hariHadir,
    hariAlfa,
    hariIzin,
    hariTerlambat,
    totalJamKerja: Math.round(totalJamKerja * 100) / 100,
    totalJamLembur: Math.round(totalJamLembur * 100) / 100,
    totalJamKegiatan,
    detailHarian,
    // Config yang dipakai
    configUsed: config ? {
      gajiPerHari: config.gajiPerHari,
      lemburPerJam: config.lemburPerJam,
      jamKerjaPerHari: config.jamKerjaPerHari,
      toleransiTerlambat: config.toleransiTerlambat,
      potonganTerlambat: config.potonganTerlambat,
    } : null,
  };
}

/**
 * Ambil data yang dibutuhkan untuk kalkulasi satu karyawan
 */
async function fetchPayrollData(karyawanId, cutoffStart, cutoffEnd, gajiStart, gajiEnd) {
  const karyawanInfo = await prisma.karyawan.findUnique({
    where: { id: karyawanId },
    select: { payrollConfigId: true },
  });

  const [absensiList, kegiatanList, activeLoans, kasbonList, config] = await Promise.all([
    prisma.absensi.findMany({
      where: { karyawanId, tanggal: { gte: cutoffStart, lte: cutoffEnd } },
      orderBy: { tanggal: "asc" },
    }),
    prisma.absensiKegiatan.findMany({
      where: { karyawanId, status: "SELESAI", tanggal: { gte: cutoffStart, lte: cutoffEnd } },
      orderBy: { tanggal: "asc" },
    }),
    prisma.pinjaman.findMany({
      where: {
        karyawanId,
        status: "ACTIVE",
        sisaPinjaman: { gt: 0 },
      },
      include: {
        details: {
          orderBy: { bulanKe: "asc" },
        },
      },
    }),
    prisma.kasbonSementara.findMany({
      where: { 
        karyawanId, 
        status: "APPROVED", 
        isPosted: true, // Hanya yang sudah di-posting (pencairan dana tercatat)
        bulanPotong: { lte: gajiEnd } 
      },
      orderBy: { bulanPotong: "asc" }
    }),
    karyawanInfo?.payrollConfigId
      ? prisma.payrollConfig.findUnique({ where: { id: karyawanInfo.payrollConfigId } })
      : prisma.payrollConfig.findFirst({ where: { isActive: true } }),
  ]);

  // Untuk setiap pinjaman aktif, ambil angsuran PENDING tertua (FIFO)
  // yang tanggal jatuh temponya sudah tiba atau lewat (<= gajiEnd).
  // Ini memastikan jika ada bulan yang ditunda/dilewati, pemotongan gaji berikutnya
  // akan memotong angsuran yang belum bayar terakhir (tertua).
  const loanDetails = [];
  for (const loan of activeLoans) {
    const pendingDetails = (loan.details || []).filter((d) => d.status === "PENDING");
    const nextInstallment = pendingDetails[0]; // Angsuran tertua yang belum lunas
    if (nextInstallment && new Date(nextInstallment.tanggalJatuhTempo) <= gajiEnd) {
      loanDetails.push({
        ...nextInstallment,
        pinjaman: {
          id: loan.id,
          jumlahPinjaman: loan.jumlahPinjaman,
          sisaPinjaman: loan.sisaPinjaman,
          karyawanId: loan.karyawanId,
          details: loan.details,
        },
      });
    }
  }

  return { absensiList, kegiatanList, loanDetails, kasbonList, config };
}

// ─────────────────────────────────────────────────────────────────────────────
// CONTROLLERS
// ─────────────────────────────────────────────────────────────────────────────

export const getAllGaji = async (req, res) => {
  try {
    const { periode, karyawanId } = req.query;
    const gaji = await prisma.gaji.findMany({
      where: {
        ...(karyawanId && { karyawanId }),
        ...(periode && {
          periode: {
            gte: new Date(periode),
            lt: new Date(new Date(periode).setMonth(new Date(periode).getMonth() + 1)),
          },
        }),
      },
      include: {
        karyawan: {
          select: { 
            id: true, 
            namaLengkap: true, 
            nik: true, 
            jabatan: true, 
            departemen: true, 
            gajiPokok: true, 
            tunjangan: true, 
            tipeKontrak: true,
            tunjanganKehadiran: true,
            namaBank: true,
            nomorRekening: true,
            namaRekening: true,
            pinjaman: {
              where: { status: { in: ["ACTIVE", "COMPLETED"] } },
              select: { id: true, sisaPinjaman: true, jumlahPinjaman: true, status: true },
              orderBy: { createdAt: "desc" },
            },
          },
        },
      },
      orderBy: { periode: "desc" },
    });
    res.json(gaji);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /payroll/gaji/:id/deduction-details
 * Read-only crosscheck detail potongan Pinjaman, Kasbon, dan Jurnal GL untuk 1 slip gaji
 * (tetap dapat diakses walaupun periode sudah POSTED / PUBLISHED / closing bulan lalu).
 */
export const getGajiDeductionDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const gaji = await prisma.gaji.findUnique({
      where: { id },
      include: {
        karyawan: {
          select: {
            id: true,
            namaLengkap: true,
            nik: true,
            jabatan: true,
            departemen: true,
          },
        },
      },
    });

    if (!gaji) return res.status(404).json({ message: "Data gaji tidak ditemukan" });

    const { gajiStart, gajiEnd } = getPayrollDateRanges(gaji.periode);
    const refNo = `PAYROLL-${gaji.id.substring(0, 8).toUpperCase()}`;

    const [ledger, allLoans, allKasbons] = await Promise.all([
      prisma.ledger.findFirst({
        where: {
          referenceNumber: refNo,
          referenceType: "JOURNAL",
          status: { not: "VOID" },
        },
        select: {
          id: true,
          ledgerNumber: true,
          referenceNumber: true,
          transactionDate: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.pinjaman.findMany({
        where: {
          karyawanId: gaji.karyawanId,
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
        include: {
          details: { orderBy: { bulanKe: "asc" } },
        },
        orderBy: { tanggalPinjam: "asc" },
      }),
      prisma.kasbonSementara.findMany({
        where: {
          karyawanId: gaji.karyawanId,
          status: { in: ["APPROVED", "SETTLED"] },
        },
        orderBy: [{ bulanPotong: "asc" }, { tanggal: "asc" }],
      }),
    ]);

    const isInLedgerTx = (dt) => {
      if (!dt || !ledger?.createdAt) return false;
      return Math.abs(new Date(dt).getTime() - new Date(ledger.createdAt).getTime()) <= 5 * 60 * 1000;
    };

    const isInPeriodRange = (dt) => {
      if (!dt) return false;
      const t = new Date(dt).getTime();
      return t >= gajiStart.getTime() && t <= gajiEnd.getTime();
    };

    const mapLoanItem = (loan, d) => ({
      detailId: d.id,
      pinjamanId: loan.id,
      tanggalPinjam: loan.tanggalPinjam,
      keterangan: loan.keterangan || "Pinjaman Karyawan",
      jumlahPinjaman: Number(loan.jumlahPinjaman),
      tenor: loan.tenor,
      bulanKe: d.bulanKe,
      tanggalJatuhTempo: d.tanggalJatuhTempo,
      tanggalBayar: d.tanggalBayar,
      jumlahBayar: Number(d.jumlahBayar),
      statusDetail: d.status,
      statusPinjaman: loan.status,
      sisaPinjaman: Number(loan.sisaPinjaman),
    });

    const mapKasbonItem = (k) => ({
      id: k.id,
      tanggal: k.tanggal,
      bulanPotong: k.bulanPotong,
      tanggalPenyelesaian: k.tanggalPenyelesaian,
      jumlah: Number(k.jumlah),
      keperluan: k.keperluan || "Kasbon Sementara",
      status: k.status,
      isPosted: k.isPosted,
    });

    // 1. Rincian angsuran pinjaman yang memotong slip gaji ini
    let loanItems = [];
    if (gaji.status === "DRAFT") {
      for (const loan of allLoans) {
        if (loan.status !== "ACTIVE" || Number(loan.sisaPinjaman) <= 0) continue;
        const next = (loan.details || []).find((d) => d.status === "PENDING");
        if (next && new Date(next.tanggalJatuhTempo) <= gajiEnd) {
          loanItems.push(mapLoanItem(loan, next));
        }
      }
    } else {
      // Prioritas 1: detail yang dibayar persis dalam transaksi posting payroll (<= 5 menit dari ledger.createdAt)
      for (const loan of allLoans) {
        for (const d of (loan.details || []).filter((x) => x.status === "PAID" && isInLedgerTx(x.tanggalBayar))) {
          loanItems.push(mapLoanItem(loan, d));
        }
      }
      // Prioritas 2: fallback rentang periode bulan gaji (mis. posting susulan / data lama)
      if (loanItems.length === 0 && Number(gaji.potonganPinjaman || 0) > 0) {
        for (const loan of allLoans) {
          for (const d of (loan.details || []).filter((x) => x.status === "PAID" && isInPeriodRange(x.tanggalBayar))) {
            loanItems.push(mapLoanItem(loan, d));
          }
        }
      }
    }

    // Ringkasan pinjaman aktif saat ini (untuk crosscheck saldo berjalan)
    const activeLoans = allLoans
      .filter((l) => l.status === "ACTIVE" && Number(l.sisaPinjaman) > 0)
      .map((l) => {
        const paidCount = (l.details || []).filter((d) => d.status === "PAID").length;
        const nextPending = (l.details || []).find((d) => d.status === "PENDING");
        return {
          id: l.id,
          tanggalPinjam: l.tanggalPinjam,
          keterangan: l.keterangan || "Pinjaman Karyawan",
          jumlahPinjaman: Number(l.jumlahPinjaman),
          tenor: l.tenor,
          paidCount,
          angsuranBulanan: Number(l.angsuranBulanan),
          sisaPinjaman: Number(l.sisaPinjaman),
          nextDueDate: nextPending?.tanggalJatuhTempo || null,
        };
      });

    // 2. Rincian kasbon yang memotong slip gaji ini
    let kasbonItems = [];
    if (gaji.status === "DRAFT") {
      kasbonItems = allKasbons
        .filter((k) => k.status === "APPROVED" && k.isPosted && k.bulanPotong && new Date(k.bulanPotong) <= gajiEnd)
        .map(mapKasbonItem);
    } else {
      // Prioritas 1: kasbon yang dilunasi dalam transaksi posting payroll yang sama (tidak tercampur pelunasan manual tengah bulan)
      kasbonItems = allKasbons
        .filter((k) => k.status === "SETTLED" && isInLedgerTx(k.tanggalPenyelesaian))
        .map(mapKasbonItem);

      // Prioritas 2: fallback pelunasan pada periode bulan gaji & bulanPotong sesuai periode
      if (kasbonItems.length === 0 && Number(gaji.potonganKasbon || 0) > 0) {
        kasbonItems = allKasbons
          .filter((k) => k.status === "SETTLED" && isInPeriodRange(k.tanggalPenyelesaian) && isInPeriodRange(k.bulanPotong))
          .map(mapKasbonItem);
      }

      // Prioritas 3: fallback pelunasan dalam rentang periode bulan gaji saja
      if (kasbonItems.length === 0 && Number(gaji.potonganKasbon || 0) > 0) {
        kasbonItems = allKasbons
          .filter((k) => k.status === "SETTLED" && isInPeriodRange(k.tanggalPenyelesaian))
          .map(mapKasbonItem);
      }
    }

    const openKasbons = allKasbons
      .filter((k) => k.status === "APPROVED" && k.isPosted)
      .map((k) => ({
        id: k.id,
        tanggal: k.tanggal,
        bulanPotong: k.bulanPotong,
        jumlah: Number(k.jumlah),
        keperluan: k.keperluan || "Kasbon Sementara",
      }));

    const slipPinjaman = Number(gaji.potonganPinjaman || 0);
    const matchedPinjaman = loanItems.reduce((s, i) => s + i.jumlahBayar, 0);
    const slipKasbon = Number(gaji.potonganKasbon || 0);
    const matchedKasbon = kasbonItems.reduce((s, i) => s + i.jumlah, 0);

    res.json({
      gaji: {
        id: gaji.id,
        periode: gaji.periode,
        periodeMulai: gaji.periodeMulai,
        periodeSelesai: gaji.periodeSelesai,
        status: gaji.status,
        potonganPinjaman: slipPinjaman,
        potonganKasbon: slipKasbon,
        potonganDpGaji: Number(gaji.potonganDpGaji || 0),
        pajak: Number(gaji.pajak || 0),
        potongan: Number(gaji.potongan || 0),
        total: Number(gaji.total || 0),
      },
      karyawan: gaji.karyawan,
      ledger: ledger
        ? {
            ledgerNumber: ledger.ledgerNumber,
            referenceNumber: ledger.referenceNumber,
            transactionDate: ledger.transactionDate,
            status: ledger.status,
          }
        : null,
      pinjaman: {
        slipAmount: slipPinjaman,
        matchedAmount: matchedPinjaman,
        selisih: Math.round(slipPinjaman - matchedPinjaman),
        items: loanItems,
        activeLoans,
      },
      kasbon: {
        slipAmount: slipKasbon,
        matchedAmount: matchedKasbon,
        selisih: Math.round(slipKasbon - matchedKasbon),
        items: kasbonItems,
        openKasbons,
      },
    });
  } catch (error) {
    console.error("Error getGajiDeductionDetails:", error);
    res.status(500).json({ message: error.message });
  }
};

export const getPayrollSummary = async (req, res) => {
  try {
    const { periode } = req.query;
    if (!periode) return res.status(400).json({ message: "periode wajib diisi" });

    const { gajiStart, gajiEnd } = getPayrollDateRanges(periode);

    const gaji = await prisma.gaji.findMany({
      where: { periode: { gte: gajiStart, lte: gajiEnd } },
      include: { 
        karyawan: { 
          select: { 
            namaLengkap: true, 
            nik: true, 
            jabatan: true, 
            tipeKontrak: true,
            tunjanganKehadiran: true,
            namaBank: true,
            nomorRekening: true,
            namaRekening: true,
            pinjaman: {
              where: { status: { in: ["ACTIVE", "COMPLETED"] } },
              select: { id: true, sisaPinjaman: true, jumlahPinjaman: true, status: true },
              orderBy: { createdAt: "desc" },
            },
          } 
        } 
      },
    });

    const drafts = gaji.filter(g => g.status === "DRAFT");
    const posted = gaji.filter(g => g.status === "POSTED");
    const published = gaji.filter(g => g.status === "PUBLISHED");

    res.json({
      periode,
      totalKaryawan:  gaji.length,
      totalDrafts:    drafts.length,
      totalPosted:    posted.length,
      totalPublished: published.length,
      totalGajiPokok: gaji.reduce((s, g) => s + g.gajiPokok, 0),
      totalTunjangan: gaji.reduce((s, g) => s + (g.tunjangan || 0), 0),
      totalPotongan:  gaji.reduce((s, g) => s + (g.potongan || 0) + g.pajak + g.potonganPinjaman + g.potonganKasbon + g.potonganDpGaji, 0),
      totalBersih:    gaji.reduce((s, g) => s + g.total, 0),
      totalLembur:    gaji.reduce((s, g) => s + (g.totalJamLembur || 0), 0),
      draftTotalAmount: drafts.reduce((s, g) => s + g.total, 0),
      detail: gaji,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /payroll/preview/:karyawanId?periode=YYYY-MM-DD
 * Preview kalkulasi lengkap — mendukung BULANAN & HARIAN
 */
export const getPayrollPreview = async (req, res) => {
  try {
    const { karyawanId } = req.params;
    const { periode, pajak, potonganDpGaji, potonganLain, manualPinjaman, manualKasbon, hitungLembur, hitungUangMakan, hitungUangMakanLembur } = req.query;
    if (!periode) return res.status(400).json({ message: "periode wajib diisi" });

    const { gajiStart, gajiEnd, cutoffStart, cutoffEnd } = getPayrollDateRanges(periode);

    const karyawan = await prisma.karyawan.findUnique({
      where: { id: karyawanId },
    });
    if (!karyawan) return res.status(404).json({ message: "Karyawan tidak ditemukan" });

    const { absensiList, kegiatanList, loanDetails, kasbonList, config } = await fetchPayrollData(karyawanId, cutoffStart, cutoffEnd, gajiStart, gajiEnd);

    const overrides = {
      pajak: parseFloat(pajak || 0),
      potonganDpGaji: parseFloat(potonganDpGaji || 0),
      potonganLain: parseFloat(potonganLain || 0),
      potonganPinjaman: manualPinjaman !== undefined ? parseFloat(manualPinjaman) : undefined,
      potonganKasbon: manualKasbon !== undefined ? parseFloat(manualKasbon) : undefined,
      hitungLembur: hitungLembur === "false" ? false : true,
      hitungUangMakan: hitungUangMakan === "false" ? false : true,
      hitungUangMakanLembur: hitungUangMakanLembur === "false" ? false : true,
    };

    const kalkulasi = await kalkulasiGaji(karyawan, absensiList, kegiatanList, loanDetails, kasbonList, config, overrides);

    const existingGaji = await prisma.gaji.findFirst({
      where: { karyawanId, periode: { gte: gajiStart, lte: gajiEnd } },
    });

    res.json({
      karyawan,
      periode,
      kalkulasi,
      pinjaman: { potonganPinjaman: kalkulasi.potonganPinjaman, details: loanDetails },
      kasbon:   { potonganKasbon: kalkulasi.potonganKasbon, list: kasbonList },
      sudahDiproses: !!existingGaji,
      existingGajiId: existingGaji?.id || null,
    });
  } catch (error) {
    console.error("Error getPayrollPreview:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /payroll/gaji — Buat slip gaji (BULANAN atau HARIAN)
 */
export const createGaji = async (req, res) => {
  try {
    const { karyawanId, periode, pajak = 0, potonganDpGaji = 0, potonganLain = 0, manualPinjaman, manualKasbon, hitungLembur, hitungUangMakan, hitungUangMakanLembur } = req.body;
    if (!karyawanId || !periode) return res.status(400).json({ message: "karyawanId dan periode wajib diisi" });

    const { periodDate, gajiStart, gajiEnd, cutoffStart, cutoffEnd } = getPayrollDateRanges(periode);

    // Cek duplikat
    const existing = await prisma.gaji.findFirst({
      where: { karyawanId, periode: { gte: gajiStart, lte: gajiEnd } },
    });
    if (existing) return res.status(400).json({ message: "Slip gaji untuk karyawan ini di periode tersebut sudah ada" });

    const karyawan = await prisma.karyawan.findUnique({
      where: { id: karyawanId },
    });
    if (!karyawan) return res.status(404).json({ message: "Karyawan tidak ditemukan" });

    const { absensiList, kegiatanList, loanDetails, kasbonList, config } = await fetchPayrollData(karyawanId, cutoffStart, cutoffEnd, gajiStart, gajiEnd);

    const k = await kalkulasiGaji(karyawan, absensiList, kegiatanList, loanDetails, kasbonList, config, {
      pajak: parseFloat(pajak),
      potonganDpGaji: parseFloat(potonganDpGaji),
      potonganLain: parseFloat(potonganLain),
      potonganPinjaman: manualPinjaman !== undefined ? parseFloat(manualPinjaman) : undefined,
      potonganKasbon: manualKasbon !== undefined ? parseFloat(manualKasbon) : undefined,
      hitungLembur: hitungLembur !== false,
      hitungUangMakan: hitungUangMakan !== false,
      hitungUangMakanLembur: hitungUangMakanLembur !== false,
    });

    const result = await prisma.$transaction(async (tx) => {
      const gaji = await tx.gaji.create({
        data: {
          karyawanId,
          periode: periodDate,
          periodeMulai: cutoffStart,
          periodeSelesai: cutoffEnd,
          gajiPokok: k.gajiKerja,
          tunjangan: k.tunjangan,
          tunjanganJabatan: k.tunjanganJabatan,
          tunjanganKeluarga: k.tunjanganKeluarga,
          tunjanganMakan: k.tunjanganMakan,
          uangMakanLembur: k.uangMakanLembur,
          tunjanganTransport: k.tunjanganTransport,
          tunjanganKehadiran: k.tunjanganKehadiran,
          tunjanganShift: k.tunjanganShift,
          potongan: k.potonganLain + k.potonganTerlambat,
          totalJamLembur: k.totalJamLembur,
          upahLembur: k.upahLembur,
          pajak: k.pajak,
          potonganPinjaman: k.potonganPinjaman,
          potonganKasbon: k.potonganKasbon,
          potonganDpGaji: k.potonganDpGaji,
          total: k.total,
          hariKerja: k.hariHadir,
          status: "DRAFT", // Selalu simpan sebagai DRAFT dulu
        },
      });

      return gaji;
    }, { timeout: 30000 });

    res.status(201).json(result);
  } catch (error) {
    console.error("Error createGaji:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * DELETE /payroll/gaji/:id
 */
export const deleteGaji = async (req, res) => {
  try {
    const { id } = req.params;
    const gaji = await prisma.gaji.findUnique({ where: { id } });
    if (!gaji) return res.status(404).json({ message: "Data gaji tidak ditemukan" });
    await prisma.gaji.delete({ where: { id } });
    res.json({ message: "Data gaji berhasil dihapus" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * PATCH /payroll/gaji/:id — Update slip gaji DRAFT (Hitung ulang)
 */
export const updateGaji = async (req, res) => {
  try {
    const { id } = req.params;
    const { pajak, potonganDpGaji, potonganLain, manualPinjaman, manualKasbon, hitungLembur, hitungUangMakan, hitungUangMakanLembur } = req.body;

    const existing = await prisma.gaji.findUnique({
      where: { id },
      include: { karyawan: true },
    });

    if (!existing) return res.status(404).json({ message: "Data gaji tidak ditemukan" });
    if (existing.status !== "DRAFT") {
      return res.status(400).json({ message: "Hanya gaji berstatus DRAFT yang dapat diedit/dihitung ulang" });
    }

    const { gajiStart, gajiEnd, cutoffStart, cutoffEnd } = getPayrollDateRanges(existing.periode);

    const { absensiList, kegiatanList, loanDetails, kasbonList, config } = await fetchPayrollData(existing.karyawanId, cutoffStart, cutoffEnd, gajiStart, gajiEnd);

    const overrides = {
      pajak: parseFloat(pajak || 0),
      potonganDpGaji: parseFloat(potonganDpGaji || 0),
      potonganLain: parseFloat(potonganLain || 0),
      potonganPinjaman: manualPinjaman !== undefined ? parseFloat(manualPinjaman) : undefined,
      potonganKasbon: manualKasbon !== undefined ? parseFloat(manualKasbon) : undefined,
      hitungLembur: hitungLembur !== false,
      hitungUangMakan: hitungUangMakan !== false,
      hitungUangMakanLembur: hitungUangMakanLembur !== false,
    };

    const k = await kalkulasiGaji(existing.karyawan, absensiList, kegiatanList, loanDetails, kasbonList, config, overrides);

    const updated = await prisma.gaji.update({
      where: { id },
      data: {
        gajiPokok: k.gajiKerja,
        tunjangan: k.tunjangan,
        tunjanganJabatan: k.tunjanganJabatan,
        tunjanganKeluarga: k.tunjanganKeluarga,
        tunjanganMakan: k.tunjanganMakan,
        uangMakanLembur: k.uangMakanLembur,
        tunjanganTransport: k.tunjanganTransport,
        tunjanganKehadiran: k.tunjanganKehadiran,
        tunjanganShift: k.tunjanganShift,
        potongan: k.potonganLain + k.potonganTerlambat,
        upahLembur: k.upahLembur,
        totalJamLembur: k.totalJamLembur,
        pajak: k.pajak,
        potonganPinjaman: k.potonganPinjaman,
        potonganKasbon: k.potonganKasbon,
        potonganDpGaji: k.potonganDpGaji,
        total: k.total,
        hariKerja: k.hariHadir,
      },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error("Error updateGaji:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /payroll/bulk-preview?periode=YYYY-MM-DD
 */
export const getBulkPayrollPreview = async (req, res) => {
  try {
    const { periode } = req.query;
    if (!periode) return res.status(400).json({ message: "periode wajib diisi" });

    const { gajiStart, gajiEnd, cutoffStart, cutoffEnd } = getPayrollDateRanges(periode);

    const karyawanList = await prisma.karyawan.findMany({
      where: { isActive: true, gajiPokok: { not: null } },
      select: { id: true, namaLengkap: true, nik: true, jabatan: true, departemen: true, gajiPokok: true, tunjangan: true, potongan: true, tipeKontrak: true },
      orderBy: { namaLengkap: "asc" },
    });

    const sudahDiprosesRows = await prisma.gaji.findMany({
      where: { periode: { gte: gajiStart, lte: gajiEnd } },
      select: { karyawanId: true },
    });
    const sudahDiprosesSet = new Set(sudahDiprosesRows.map((g) => g.karyawanId));

    const previews = await Promise.all(
      karyawanList.map(async (karyawan) => {
        const sudah = sudahDiprosesSet.has(karyawan.id);
        const { absensiList, kegiatanList, loanDetails, kasbonList, config } = await fetchPayrollData(karyawan.id, cutoffStart, cutoffEnd, gajiStart, gajiEnd);
        const k = await kalkulasiGaji(karyawan, absensiList, kegiatanList, loanDetails, kasbonList, config);
        return { karyawan, sudahDiproses: sudah, kalkulasi: k };
      })
    );

    const belumDiproses = previews.filter((p) => !p.sudahDiproses);

    res.json({
      periode,
      totalKaryawan: karyawanList.length,
      totalBelumDiproses: belumDiproses.length,
      totalSudahDiproses: sudahDiprosesRows.length,
      totalGajiBersih: belumDiproses.reduce((s, p) => s + p.kalkulasi.total, 0),
      previews,
    });
  } catch (error) {
    console.error("Error getBulkPayrollPreview:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /payroll/bulk-process
 */
export const processBulkPayroll = async (req, res) => {
  try {
    const { periode } = req.body;
    if (!periode) return res.status(400).json({ message: "periode wajib diisi" });

    const { periodDate, gajiStart, gajiEnd, cutoffStart, cutoffEnd } = getPayrollDateRanges(periode);

    const karyawanList = await prisma.karyawan.findMany({
      where: { isActive: true, gajiPokok: { not: null } },
      select: { id: true, namaLengkap: true, nik: true, gajiPokok: true, tunjangan: true, potongan: true, tipeKontrak: true },
    });

    const sudahDiprosesRows = await prisma.gaji.findMany({
      where: { periode: { gte: gajiStart, lte: gajiEnd } },
      select: { karyawanId: true },
    });
    const sudahDiprosesSet = new Set(sudahDiprosesRows.map((g) => g.karyawanId));
    const toBeProcesed = karyawanList.filter((k) => !sudahDiprosesSet.has(k.id));

    if (toBeProcesed.length === 0) {
      return res.status(400).json({ message: "Semua karyawan sudah diproses untuk periode ini" });
    }

    const results = { success: [], failed: [] };

    for (const karyawan of toBeProcesed) {
      try {
        const { absensiList, kegiatanList, loanDetails, kasbonList, config } = await fetchPayrollData(karyawan.id, cutoffStart, cutoffEnd, gajiStart, gajiEnd);
        const k = await kalkulasiGaji(karyawan, absensiList, kegiatanList, loanDetails, kasbonList, config);

        await prisma.$transaction(async (tx) => {
          const gaji = await tx.gaji.create({
            data: {
              karyawanId: karyawan.id,
              periode: periodDate,
              periodeMulai: cutoffStart,
              periodeSelesai: cutoffEnd,
              gajiPokok: k.gajiKerja,
              tunjangan: k.tunjangan,
              tunjanganJabatan: k.tunjanganJabatan,
              tunjanganKeluarga: k.tunjanganKeluarga,
              tunjanganMakan: k.tunjanganMakan,
              tunjanganTransport: k.tunjanganTransport,
              tunjanganKehadiran: k.tunjanganKehadiran,
              tunjanganShift: k.tunjanganShift,
              potongan: k.potonganLain + k.potonganTerlambat,
              totalJamLembur: k.totalJamLembur,
              upahLembur: k.upahLembur,
              pajak: k.pajak,
              potonganPinjaman: k.potonganPinjaman,
              potonganKasbon: k.potonganKasbon,
              potonganDpGaji: k.potonganDpGaji,
              total: k.total,
              hariKerja: k.hariHadir,
              status: "DRAFT",
            },
          });

          results.success.push({ karyawanId: karyawan.id, namaLengkap: karyawan.namaLengkap, gajiId: gaji.id });
        }, { timeout: 30000 });
      } catch (err) {
        results.failed.push({ karyawanId: karyawan.id, namaLengkap: karyawan.namaLengkap, error: err.message });
      }
    }

    res.json({
      message: `Berhasil memproses ${results.success.length} karyawan, ${results.failed.length} gagal`,
      totalSuccess: results.success.length,
      totalFailed: results.failed.length,
      success: results.success,
      failed: results.failed,
    });
  } catch (error) {
    console.error("Error processBulkPayroll:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * Helper terpusat untuk mem-posting satu slip gaji ke GL + melunasi angsuran Pinjaman & Kasbon.
 * Dipakai oleh postGaji dan postBulkPayroll agar jurnal & pemotongan selalu 100% konsisten.
 */
async function postSingleGajiInTx(tx, gaji, loanDetails, kasbonList, userId, options = {}) {
  const referenceNumber = `PAYROLL-${gaji.id.substring(0, 8).toUpperCase()}`;

  // Guard anti double-posting: pastikan belum ada jurnal aktif untuk slip gaji ini
  const existingLedger = await tx.ledger.findFirst({
    where: {
      referenceNumber,
      referenceType: "JOURNAL",
      status: { not: "VOID" },
    },
    select: { id: true },
  });
  if (existingLedger) {
    throw new Error(`Jurnal ${referenceNumber} sudah pernah di-posting sebelumnya`);
  }

  // A. Update status detail pinjaman (sesuai potonganPinjaman di record Gaji)
  let remainingPinjamanToDeduct = Number(gaji.potonganPinjaman || 0);
  for (const detail of loanDetails) {
    if (remainingPinjamanToDeduct <= 0) break;

    const currentLoan = await tx.pinjaman.findUnique({ where: { id: detail.pinjamanId } });
    if (!currentLoan || Number(currentLoan.sisaPinjaman) <= 0) continue;

    // Clamp agar sisaPinjaman tidak pernah negatif karena pembulatan Math.ceil angsuran
    const toDeduct = Math.min(
      remainingPinjamanToDeduct,
      Number(detail.jumlahBayar),
      Number(currentLoan.sisaPinjaman)
    );

    await tx.pinjamanDetail.update({
      where: { id: detail.id },
      data: { status: "PAID", tanggalBayar: options.paymentDate || new Date() },
    });

    const newSisa = Math.max(0, Number(currentLoan.sisaPinjaman) - toDeduct);
    await tx.pinjaman.update({
      where: { id: detail.pinjamanId },
      data: {
        sisaPinjaman: newSisa,
        ...(newSisa <= 0 ? { status: "COMPLETED" } : {}),
      },
    });

    remainingPinjamanToDeduct -= Math.min(remainingPinjamanToDeduct, Number(detail.jumlahBayar));
  }

  // B. Settle kasbon
  let remainingKasbonToDeduct = Number(gaji.potonganKasbon || 0);
  for (const kasbon of kasbonList) {
    if (remainingKasbonToDeduct <= 0) break;

    const toDeduct = Math.min(remainingKasbonToDeduct, Number(kasbon.jumlah));

    await tx.kasbonSementara.update({
      where: { id: kasbon.id },
      data: { status: "SETTLED", tanggalPenyelesaian: options.paymentDate || new Date() },
    });
    remainingKasbonToDeduct -= toDeduct;
  }

  // C. GL Journal (lengkap & seimbang: Gross Debit == Total Potongan + Net Credit)
  const totalPendapatan = gaji.gajiPokok + (gaji.tunjangan || 0) + gaji.upahLembur;

  const ledgerEntries = [
    // DEBIT: Beban Gaji (Gross)
    { systemAccountKey: "EXPENSE_SALARY", debit: totalPendapatan, karyawanId: gaji.karyawanId },
  ];

  if (gaji.potonganPinjaman > 0) {
    ledgerEntries.push({ systemAccountKey: "EMPLOYEE_LOAN_ACCOUNT", credit: gaji.potonganPinjaman, karyawanId: gaji.karyawanId });
  }
  if (gaji.potonganKasbon > 0) {
    ledgerEntries.push({ systemAccountKey: "EMPLOYEE_CASH_ADVANCE", credit: gaji.potonganKasbon, karyawanId: gaji.karyawanId });
  }
  if (gaji.potonganDpGaji > 0) {
    ledgerEntries.push({ systemAccountKey: "STAFF_ADVANCE", credit: gaji.potonganDpGaji, karyawanId: gaji.karyawanId });
  }
  if (gaji.pajak > 0) {
    ledgerEntries.push({ systemAccountKey: "ACCOUNTS_PAYABLE", credit: gaji.pajak, keterangan: "Potongan Pajak PPh21" });
  }

  const totalPotonganLain = gaji.potongan || 0;
  if (totalPotonganLain > 0) {
    ledgerEntries.push({ systemAccountKey: "ACCOUNTS_PAYABLE", credit: totalPotonganLain, keterangan: "Potongan Lain-lain & Terlambat" });
  }

  // KREDIT: Net Salary (Hutang Gaji ke Karyawan)
  ledgerEntries.push({ systemAccountKey: "ACCOUNTS_PAYABLE", credit: gaji.total, keterangan: `Hutang Gaji - ${gaji.karyawan.namaLengkap}` });

  const periodLabel = gaji.periode.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  await createLedgerEntry({
    referenceType: "JOURNAL",
    referenceId: gaji.id,
    referenceNumber,
    tanggal: options.journalDate || gaji.periode,
    keterangan: options.journalDescription || `Payroll POSTING ${periodLabel} - ${gaji.karyawan.namaLengkap}`,
    entries: ledgerEntries,
    createdById: userId,
    tx,
  });

  // D. Update status Gaji ke POSTED (kecuali keepPublished untuk rekonsiliasi)
  if (options.keepPublished) {
    return gaji;
  }

  return tx.gaji.update({
    where: { id: gaji.id },
    data: { status: "POSTED" },
  });
}

/**
 * POST /payroll/gaji/:id/post
 * Finalisasi draft gaji ke General Ledger dan update status pinjaman/kasbon
 */
export const postGaji = async (req, res) => {
  try {
    const { id } = req.params;

    // 1. Ambil data draft gaji
    const gaji = await prisma.gaji.findUnique({
      where: { id },
      include: { karyawan: true },
    });

    if (!gaji) return res.status(404).json({ message: "Data gaji tidak ditemukan" });
    if (gaji.status !== "DRAFT") {
      return res.status(400).json({ message: `Gaji berstatus ${gaji.status} tidak dapat di-posting ulang` });
    }

    const { gajiStart, gajiEnd } = getPayrollDateRanges(gaji.periode);
    const { loanDetails, kasbonList } = await fetchPayrollData(gaji.karyawanId, gaji.periodeMulai, gaji.periodeSelesai, gajiStart, gajiEnd);

    const result = await prisma.$transaction(async (tx) => {
      return postSingleGajiInTx(tx, gaji, loanDetails, kasbonList, req.user?.id || "SYSTEM");
    }, { timeout: 30000 });

    res.json({ message: "Gaji berhasil di-posting ke General Ledger", data: result });
  } catch (error) {
    console.error("Error postGaji:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /payroll/bulk-post
 * Posting massal semua draft gaji untuk periode tertentu
 */
export const postBulkPayroll = async (req, res) => {
  try {
    const { periode } = req.body;
    if (!periode) return res.status(400).json({ message: "periode wajib diisi" });

    const { gajiStart, gajiEnd } = getPayrollDateRanges(periode);

    // Ambil semua draft gaji untuk periode tersebut
    const drafts = await prisma.gaji.findMany({
      where: {
        status: "DRAFT",
        periode: { gte: gajiStart, lte: gajiEnd },
      },
      include: { karyawan: true },
    });

    if (drafts.length === 0) {
      return res.status(400).json({ message: "Tidak ada draft gaji yang perlu di-posting untuk periode ini" });
    }

    const results = { success: [], failed: [] };

    for (const gaji of drafts) {
      try {
        const { gajiStart: gStart, gajiEnd: gEnd } = getPayrollDateRanges(gaji.periode);
        const { loanDetails, kasbonList } = await fetchPayrollData(gaji.karyawanId, gaji.periodeMulai, gaji.periodeSelesai, gStart, gEnd);

        await prisma.$transaction(async (tx) => {
          await postSingleGajiInTx(tx, gaji, loanDetails, kasbonList, req.user?.id || "SYSTEM");
        }, { timeout: 30000 });

        results.success.push({ gajiId: gaji.id, namaLengkap: gaji.karyawan.namaLengkap });
      } catch (err) {
        console.error(`Gagal posting gaji ${gaji.id}:`, err);
        results.failed.push({ gajiId: gaji.id, namaLengkap: gaji.karyawan.namaLengkap, error: err.message });
      }
    }

    res.json({
      message: `Berhasil mem-posting ${results.success.length} gaji, ${results.failed.length} gagal`,
      totalSuccess: results.success.length,
      totalFailed: results.failed.length,
      results,
    });
  } catch (error) {
    console.error("Error postBulkPayroll:", error);
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /payroll/gaji/:id/void
 * Batalkan posting gaji: hapus jurnal, kembalikan status pinjaman/kasbon, set kembali ke DRAFT
 */
export const voidGaji = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = "Pembatalan Payroll" } = req.body;
    const userId = req.user?.id || "SYSTEM";

    // 1. Ambil data gaji
    const gaji = await prisma.gaji.findUnique({
      where: { id },
      include: { karyawan: true },
    });

    if (!gaji) return res.status(404).json({ message: "Data gaji tidak ditemukan" });
    if (gaji.status === "DRAFT") return res.status(400).json({ message: "Gaji ini masih berstatus DRAFT" });

    // 2. Cari jurnal terkait berdasarkan referenceNumber (kolom valid di model Ledger)
    const payrollRefNumber = `PAYROLL-${gaji.id.substring(0, 8).toUpperCase()}`;
    const ledger = await prisma.ledger.findFirst({
      where: {
        referenceNumber: payrollRefNumber,
        referenceType: "JOURNAL",
        status: { not: "VOID" },
      },
      include: { ledgerLines: true },
    });

    const result = await prisma.$transaction(async (tx) => {
      // A. Jika ada jurnal, lakukan VOID (mirip ledgerController.voidLedger)
      if (ledger && ledger.status !== "VOID") {
        for (const line of ledger.ledgerLines) {
          const normalizedDate = new Date(ledger.transactionDate);
          normalizedDate.setHours(0, 0, 0, 0);

          // Update Summary
          const summary = await tx.generalLedgerSummary.findUnique({
            where: {
              coaId_periodId_date: {
                coaId: line.coaId,
                periodId: ledger.periodId,
                date: normalizedDate,
              },
            },
          });
          if (summary) {
            const newDebit = Math.max(0, Number(summary.debitTotal) - line.debitAmount);
            const newCredit = Math.max(0, Number(summary.creditTotal) - line.creditAmount);
            await tx.generalLedgerSummary.update({
              where: { id: summary.id },
              data: {
                debitTotal: newDebit,
                creditTotal: newCredit,
                closingBalance: Number(summary.openingBalance) + newDebit - newCredit,
                transactionCount: { decrement: 1 },
              },
            });
          }

          // Update Trial Balance — atomic upsert biar ga "Transaction not found"
          const tb = await tx.trialBalance.findUnique({
            where: { periodId_coaId: { periodId: ledger.periodId, coaId: line.coaId } },
          });
          if (tb) {
            const newPD = Math.max(0, Number(tb.periodDebit) - line.debitAmount);
            const newPC = Math.max(0, Number(tb.periodCredit) - line.creditAmount);
            await tx.trialBalance.update({
              where: { id: tb.id },
              data: {
                periodDebit: newPD,
                periodCredit: newPC,
                endingDebit: Number(tb.openingDebit) + newPD,
                endingCredit: Number(tb.openingCredit) + newPC,
                ytdDebit: Number(tb.openingDebit) + newPD,
                ytdCredit: Number(tb.openingCredit) + newPC,
              },
            });
          }
        }

        // Mark Ledger as VOID
        await tx.ledger.update({
          where: { id: ledger.id },
          data: {
            status: "VOID",
            voidBy: userId,
            voidAt: new Date(),
            voidReason: reason,
          },
        });
      }

      // B. Kembalikan status Pinjaman & Kasbon
      // Cari detail pinjaman yang statusnya PAID di periode ini untuk karyawan ini
      const loanDetailsToRevert = await tx.pinjamanDetail.findMany({
        where: {
          status: "PAID",
          OR: [
            { tanggalBayar: { gte: gaji.periodeMulai, lte: gaji.periodeSelesai } },
            { tanggalJatuhTempo: { gte: gaji.periodeMulai, lte: gaji.periodeSelesai } }
          ],
          pinjaman: { is: { karyawanId: gaji.karyawanId } }
        }
      });
      
      for (const detail of loanDetailsToRevert) {
        await tx.pinjamanDetail.update({ where: { id: detail.id }, data: { status: "PENDING", tanggalBayar: null } });
        await tx.pinjaman.update({ where: { id: detail.pinjamanId }, data: { sisaPinjaman: { increment: detail.jumlahBayar }, status: "ACTIVE" } });
      }

      // Cari kasbon yang statusnya SETTLED di periode ini untuk karyawan ini
      const kasbonToRevert = await tx.kasbonSementara.findMany({
        where: {
          status: "SETTLED",
          karyawanId: gaji.karyawanId,
          OR: [
            { tanggalPenyelesaian: { gte: gaji.periodeMulai, lte: gaji.periodeSelesai } },
            { bulanPotong: { gte: gaji.periodeMulai, lte: gaji.periodeSelesai } }
          ]
        }
      });

      for (const kasbon of kasbonToRevert) {
        await tx.kasbonSementara.update({ where: { id: kasbon.id }, data: { status: "APPROVED", tanggalPenyelesaian: null } });
      }

      // D. Update status Gaji kembali ke DRAFT
      const updatedGaji = await tx.gaji.update({
        where: { id: gaji.id },
        data: { status: "DRAFT" },
      });

      return updatedGaji;
    }, { timeout: 30000 });

    res.json({ message: "Posting gaji berhasil dibatalkan dan dikembalikan ke DRAFT", data: result });
  } catch (error) {
    console.error("Error voidGaji:", error);
    res.status(500).json({ message: error.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PAYROLL CONFIG
// ─────────────────────────────────────────────────────────────────────────────

export const getPayrollConfigs = async (req, res) => {
  try {
    const configs = await prisma.payrollConfig.findMany();
    res.json(configs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const createPayrollConfig = async (req, res) => {
  try {
    const { 
      name, gajiPerHari, lemburPerJam, jamKerjaPerHari = 8, 
      toleransiTerlambat = 15, potonganTerlambat = 0, isActive,
      minJamKerjaUangMakan = 4, minJamLemburUangMakan = 3,
      pengaliLemburJam1 = 1.5, pengaliLemburJam2 = 2.0,
      pengaliLemburJam3 = 2.0, pengaliLemburJam4 = 2.0,
      pengaliLemburJam5 = 2.0, pengaliLemburJam6 = 2.0
    } = req.body;
    
    const config = await prisma.payrollConfig.create({
      data: {
        name,
        gajiPerHari: parseFloat(gajiPerHari),
        lemburPerJam: parseFloat(lemburPerJam),
        jamKerjaPerHari: parseFloat(jamKerjaPerHari),
        toleransiTerlambat: parseInt(toleransiTerlambat),
        potonganTerlambat: parseFloat(potonganTerlambat),
        minJamKerjaUangMakan: parseFloat(minJamKerjaUangMakan),
        minJamLemburUangMakan: parseFloat(minJamLemburUangMakan),
        pengaliLemburJam1: parseFloat(pengaliLemburJam1),
        pengaliLemburJam2: parseFloat(pengaliLemburJam2),
        pengaliLemburJam3: parseFloat(pengaliLemburJam3),
        pengaliLemburJam4: parseFloat(pengaliLemburJam4),
        pengaliLemburJam5: parseFloat(pengaliLemburJam5),
        pengaliLemburJam6: parseFloat(pengaliLemburJam6),
        isActive: isActive !== undefined ? isActive : true,
      },
    });
    res.status(201).json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updatePayrollConfig = async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      name, gajiPerHari, lemburPerJam, jamKerjaPerHari, 
      toleransiTerlambat, potonganTerlambat, isActive,
      minJamKerjaUangMakan, minJamLemburUangMakan,
      pengaliLemburJam1, pengaliLemburJam2, pengaliLemburJam3,
      pengaliLemburJam4, pengaliLemburJam5, pengaliLemburJam6
    } = req.body;
    
    const config = await prisma.payrollConfig.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(gajiPerHari !== undefined && { gajiPerHari: parseFloat(gajiPerHari) }),
        ...(lemburPerJam !== undefined && { lemburPerJam: parseFloat(lemburPerJam) }),
        ...(jamKerjaPerHari !== undefined && { jamKerjaPerHari: parseFloat(jamKerjaPerHari) }),
        ...(toleransiTerlambat !== undefined && { toleransiTerlambat: parseInt(toleransiTerlambat) }),
        ...(potonganTerlambat !== undefined && { potonganTerlambat: parseFloat(potonganTerlambat) }),
        ...(minJamKerjaUangMakan !== undefined && { minJamKerjaUangMakan: parseFloat(minJamKerjaUangMakan) }),
        ...(minJamLemburUangMakan !== undefined && { minJamLemburUangMakan: parseFloat(minJamLemburUangMakan) }),
        ...(pengaliLemburJam1 !== undefined && { pengaliLemburJam1: parseFloat(pengaliLemburJam1) }),
        ...(pengaliLemburJam2 !== undefined && { pengaliLemburJam2: parseFloat(pengaliLemburJam2) }),
        ...(pengaliLemburJam3 !== undefined && { pengaliLemburJam3: parseFloat(pengaliLemburJam3) }),
        ...(pengaliLemburJam4 !== undefined && { pengaliLemburJam4: parseFloat(pengaliLemburJam4) }),
        ...(pengaliLemburJam5 !== undefined && { pengaliLemburJam5: parseFloat(pengaliLemburJam5) }),
        ...(pengaliLemburJam6 !== undefined && { pengaliLemburJam6: parseFloat(pengaliLemburJam6) }),
        ...(isActive !== undefined && { isActive }),
      },
    });
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * PATCH /payroll/gaji/:id/publish
 * Publikasikan slip gaji agar bisa dilihat karyawan di mobile
 */
export const publishGaji = async (req, res) => {
  try {
    const { id } = req.params;
    const gaji = await prisma.gaji.findUnique({ 
      where: { id },
      include: { karyawan: true }
    });

    if (!gaji) return res.status(404).json({ message: "Data gaji tidak ditemukan" });
    if (gaji.status === "PUBLISHED") return res.status(400).json({ message: "Gaji ini sudah dipublikasikan" });
    if (gaji.status !== "POSTED") {
      return res.status(400).json({
        message: "Slip gaji masih berstatus DRAFT. Harap lakukan Posting terlebih dahulu agar potongan pinjaman, kasbon, dan jurnal akuntansi tercatat sebelum dipublikasikan.",
      });
    }
    
    const updated = await prisma.gaji.update({
      where: { id },
      data: { status: "PUBLISHED" },
    });

    // Send push notification to the Employee
    try {
      if (gaji.karyawan?.userId) {
        const periodStr = new Date(gaji.periode).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
        await NotificationService.sendToUser(gaji.karyawan.userId, {
          title: "💸 Slip Gaji Dirilis!",
          body: `Halo ${gaji.karyawan.namaLengkap}, slip gaji Anda untuk periode ${periodStr} telah dirilis oleh Admin. Silakan periksa di aplikasi.`,
          type: "payroll_published",
          data: {
            id: gaji.id,
            periode: gaji.periode.toISOString(),
            click_action: "FLUTTER_NOTIFICATION_CLICK"
          }
        });
      }
    } catch (notifError) {
      console.error("[Notification] Failed to send payroll publication notification:", notifError.message);
    }

    res.json({ success: true, message: "Gaji berhasil dipublikasikan", data: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * POST /payroll/bulk-publish
 * Publikasikan massal semua gaji yang sudah di-POSTED untuk periode tertentu
 */
export const publishBulkPayroll = async (req, res) => {
  try {
    const { periode } = req.body;
    if (!periode) return res.status(400).json({ message: "periode wajib diisi" });

    const { periodDate, gajiStart: startOfMonth, gajiEnd: endOfMonth } = getPayrollDateRanges(periode);

    // Hanya slip gaji berstatus POSTED yang boleh dipublikasikan (mencegah DRAFT melompati pemotongan pinjaman/kasbon & GL)
    const publishedGaji = await prisma.gaji.findMany({
      where: {
        status: "POSTED",
        periode: { gte: startOfMonth, lte: endOfMonth },
      },
      include: { karyawan: true },
    });

    if (publishedGaji.length === 0) {
      return res.status(400).json({
        message: "Tidak ada slip gaji berstatus POSTED untuk dipublikasikan. Harap lakukan Posting Massal terlebih dahulu.",
      });
    }

    const result = await prisma.gaji.updateMany({
      where: {
        status: "POSTED",
        periode: { gte: startOfMonth, lte: endOfMonth },
      },
      data: { status: "PUBLISHED" },
    });

    // Notify each employee in parallel
    const periodStr = periodDate.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    for (const gaji of publishedGaji) {
      try {
        if (gaji.karyawan?.userId) {
          await NotificationService.sendToUser(gaji.karyawan.userId, {
            title: "💸 Slip Gaji Dirilis!",
            body: `Halo ${gaji.karyawan.namaLengkap}, slip gaji Anda untuk periode ${periodStr} telah dirilis oleh Admin. Silakan periksa di aplikasi.`,
            type: "payroll_published",
            data: {
              id: gaji.id,
              periode: gaji.periode.toISOString(),
              click_action: "FLUTTER_NOTIFICATION_CLICK"
            }
          });
        }
      } catch (notifError) {
        console.error(`[Notification] Failed to send bulk payroll notification to user ${gaji.karyawanId}:`, notifError.message);
      }
    }

    res.json({ 
      success: true, 
      message: `Berhasil mempublikasikan ${result.count} slip gaji`,
      count: result.count 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /payroll/my-salary
 * Mobile: Mengambil daftar slip gaji milik karyawan yang login
 */
export const getMyGaji = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const karyawan = await prisma.karyawan.findUnique({ where: { userId } });
    if (!karyawan) return res.status(404).json({ message: "Data karyawan tidak ditemukan" });

    const gaji = await prisma.gaji.findMany({
      where: {
        karyawanId: karyawan.id,
        status: "PUBLISHED", // Hanya yang sudah dipublish oleh Admin
      },
      include: {
        karyawan: {
          select: { 
            id: true, 
            namaLengkap: true, 
            nik: true, 
            jabatan: true, 
            departemen: true, 
            gajiPokok: true, 
            tunjangan: true, 
            tipeKontrak: true,
            tunjanganKehadiran: true,
            namaBank: true,
            nomorRekening: true,
            namaRekening: true,
            pinjaman: {
              where: { status: { in: ["ACTIVE", "COMPLETED"] } },
              select: { id: true, sisaPinjaman: true, jumlahPinjaman: true, status: true },
              orderBy: { createdAt: "desc" },
            },
          }
        }
      },
      orderBy: { periode: "desc" },
    });

    const gajiWithLainLain = gaji.map(g => {
      const totalTunjanganDiketahui = 
        (g.tunjanganJabatan || 0) + 
        (g.tunjanganKeluarga || 0) + 
        (g.tunjanganMakan || 0) + 
        (g.uangMakanLembur || 0) + 
        (g.tunjanganTransport || 0) + 
        (g.tunjanganKehadiran || 0) + 
        (g.tunjanganShift || 0);
      
      return {
        ...g,
        tunjanganLainLain: Math.max(0, (g.tunjangan || 0) - totalTunjanganDiketahui)
      };
    });

    res.json({ success: true, data: gajiWithLainLain });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

/**
 * GET /payroll/my-salary/:id
 * Mobile: Mengambil detail slip gaji
 */
export const getMyGajiDetail = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    const gaji = await prisma.gaji.findUnique({
      where: { id },
      include: { 
        karyawan: {
          select: { 
            id: true, 
            namaLengkap: true, 
            nik: true, 
            jabatan: true, 
            departemen: true, 
            gajiPokok: true, 
            tunjangan: true, 
            tipeKontrak: true,
            tunjanganKehadiran: true,
            namaBank: true,
            nomorRekening: true,
            namaRekening: true,
            pinjaman: {
              where: { status: { in: ["ACTIVE", "COMPLETED"] } },
              select: { id: true, sisaPinjaman: true, jumlahPinjaman: true, status: true },
              orderBy: { createdAt: "desc" },
            },
          }
        } 
      },
    });

    if (!gaji) return res.status(404).json({ message: "Slip gaji tidak ditemukan" });
    
    // Pastikan user hanya bisa melihat gajinya sendiri
    const karyawan = await prisma.karyawan.findUnique({ where: { userId } });
    if (gaji.karyawanId !== karyawan?.id) {
      return res.status(403).json({ message: "Anda tidak memiliki akses ke data ini" });
    }

    const totalTunjanganDiketahui = 
      (gaji.tunjanganJabatan || 0) + 
      (gaji.tunjanganKeluarga || 0) + 
      (gaji.tunjanganMakan || 0) + 
      (gaji.uangMakanLembur || 0) + 
      (gaji.tunjanganTransport || 0) + 
      (gaji.tunjanganKehadiran || 0) + 
      (gaji.tunjanganShift || 0);

    const gajiWithLainLain = {
      ...gaji,
      tunjanganLainLain: Math.max(0, (gaji.tunjangan || 0) - totalTunjanganDiketahui)
    };

    res.json({ success: true, data: gajiWithLainLain });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};



export const getGlobalPayrollConfig = async (req, res) => {
  try {
    let config = await prisma.globalPayrollConfig.findFirst();
    if (!config) {
      config = await prisma.globalPayrollConfig.create({
        data: {}
      });
    }
    res.json({ data: config });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const updateGlobalPayrollConfig = async (req, res) => {
  try {
    let config = await prisma.globalPayrollConfig.findFirst();
    if (config) {
      config = await prisma.globalPayrollConfig.update({
        where: { id: config.id },
        data: req.body
      });
    } else {
      config = await prisma.globalPayrollConfig.create({
        data: req.body
      });
    }
    res.json({ data: config, message: "Global config updated" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

