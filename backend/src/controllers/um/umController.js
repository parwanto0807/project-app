// import { PrismaClient } from "@prisma/client";
import { prisma } from "../../config/db.js";
import { generateUangMukaNumber } from "../../utils/umGenerateNumber.js";
import { UangMukaStatus } from "@prisma/client";
import { createLedgerEntry } from "../../utils/journalHelper.js";
import {
  createUangMukaValidation,
  updateUangMukaValidation,
  updateStatusValidation,
  uangMukaIdValidation,
  uangMukaQueryValidation,
} from "../../validations/umValidation.js";
import fs from "fs";
import { deleteFinanceFile } from "../../utils/deleteFileImage.js";
import { updatePRRemainingBudget } from "../../utils/prParentChildHelpers.js";

// const prisma = new PrismaClient();

function safeUnlinkFiles(req) {
  try {
    if (Array.isArray(req.files)) {
      req.files.forEach((f) => {
        if (f?.path && fs.existsSync(f.path)) {
          fs.unlinkSync(f.path);
        }
      });
    }
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
  } catch (cleanupErr) {
    console.error("Failed to cleanup uploaded files:", cleanupErr);
  }
}

function handleAccountingOrBusinessError(error, res) {
  const rawMessage = typeof error?.message === "string" ? error.message : "";

  // 1. Accounting period CLOSED
  const closedMatch = rawMessage.match(/Accounting period\s+(\S+)\s+is CLOSED/i);
  if (closedMatch) {
    const periodCode = closedMatch[1];
    return res.status(400).json({
      success: false,
      code: "ACCOUNTING_PERIOD_CLOSED",
      message: `Periode akuntansi ${periodCode} sudah ditutup (CLOSED). Silakan gunakan Tanggal Pencairan di periode aktif atau kosongkan agar otomatis memakai tanggal hari ini.`,
      errors: [
        {
          field: "tanggalPencairan",
          message: `Periode akuntansi ${periodCode} sudah ditutup (CLOSED). Pilih tanggal di periode aktif.`,
        },
      ],
    });
  }

  // 2. Known accounting / business validation errors thrown inside transactions
  const businessErrorPatterns = [
    /Tidak ada periode akuntansi terbuka/i,
    /Pemetaan akun sistem/i,
    /System account/i,
    /Akun sumber pencairan/i,
    /Saldo tidak mencukupi/i,
    /Tidak dapat mencairkan dana/i,
    /Journal is not balanced/i,
  ];

  if (businessErrorPatterns.some((pattern) => pattern.test(rawMessage))) {
    return res.status(400).json({
      success: false,
      code: "ACCOUNTING_VALIDATION_ERROR",
      message: rawMessage,
    });
  }

  // 3. Prisma unique constraint conflict (e.g., concurrent UM number generation)
  if (error?.code === "P2002") {
    return res.status(409).json({
      success: false,
      code: "DUPLICATE_RECORD",
      message: "Terjadi bentrok nomor dokumen karena pengiriman bersamaan. Silakan coba submit ulang.",
    });
  }

  return null;
}

export const uangMukaController = {
  async getAllUangMuka(req, res, next) {
    try {
      // Validasi query parameters
      const validationResult = uangMukaQueryValidation.safeParse(req.query);
      if (!validationResult.success) {
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: validationResult.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const {
        page,
        limit,
        search,
        status,
        metodePencairan,
        karyawanId,
        spkId,
        startDate,
        endDate,
      } = validationResult.data;

      const skip = (page - 1) * limit;

      // Build where clause
      const where = {};

      if (search) {
        where.OR = [
          { nomor: { contains: search, mode: "insensitive" } },
          { keterangan: { contains: search, mode: "insensitive" } },
          {
            karyawan: {
              namaLengkap: { contains: search, mode: "insensitive" },
            },
          },
        ];
      }

      if (status) where.status = status;
      if (metodePencairan) where.metodePencairan = metodePencairan;
      if (karyawanId) where.karyawanId = karyawanId;
      if (spkId) where.spkId = spkId;

      if (startDate || endDate) {
        where.tanggalPengajuan = {};
        if (startDate) where.tanggalPengajuan.gte = new Date(startDate);
        if (endDate) where.tanggalPengajuan.lte = new Date(endDate);
      }

      // Query database
      const [uangMukaList, totalCount] = await Promise.all([
        prisma.uangMuka.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: "desc" },
          include: {
            karyawan: { select: { id: true, namaLengkap: true } },
            spk: {
              select: {
                id: true,
                spkNumber: true,
                salesOrder: {
                  select: {
                    id: true,
                    soNumber: true,
                    project: { select: { id: true, name: true } },
                  },
                },
              },
            },
            purchaseRequest: {
              select: { id: true, nomorPr: true, keterangan: true },
            },
            pertanggungjawaban: {
              select: { id: true, nomor: true },
            },
          },
        }),
        prisma.uangMuka.count({ where }),
      ]);

      // 🔥 Aman untuk semua jenis data
      const formattedList = uangMukaList.map((item) => {
        let bukti = [];

        try {
          if (item.buktiPencairanUrl) {
            // Jika JSON Valid → parse
            if (
              item.buktiPencairanUrl.trim().startsWith("[") &&
              item.buktiPencairanUrl.trim().endsWith("]")
            ) {
              bukti = JSON.parse(item.buktiPencairanUrl);
            }
            // Jika multi string dipisah koma
            else if (item.buktiPencairanUrl.includes(",")) {
              bukti = item.buktiPencairanUrl.split(",").map((v) => v.trim());
            }
            // Jika single string
            else {
              bukti = [item.buktiPencairanUrl.trim()];
            }
          }
        } catch (err) {
          // Jika parsing gagal → fallback string tunggal
          bukti = [item.buktiPencairanUrl];
        }

        return {
          ...item,
          buktiPencairanUrl: bukti,
        };
      });

      res.json({
        success: true,
        data: formattedList,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async getUangMukaById(req, res, next) {
    try {
      // Validasi params dengan Zod
      const validationResult = uangMukaIdValidation.safeParse(req.params);
      if (!validationResult.success) {
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: validationResult.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const { id } = validationResult.data;

      const uangMuka = await prisma.uangMuka.findUnique({
        where: { id },
        include: {
          karyawan: {
            select: {
              id: true,
              namaLengkap: true,
              department: true,
              position: true,
            },
          },
          spk: {
            select: {
              id: true,
              spkNumber: true,
              project: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          purchaseRequest: {
            select: {
              id: true,
              nomorPr: true,
              keterangan: true,
              status: true,
              details: {
                select: {
                  id: true,
                  catatanItem: true,
                  jumlah: true,
                  satuan: true,
                  estimasiHargaSatuan: true,
                  estimasiTotalHarga: true,
                },
              },
            },
          },
          pertanggungjawaban: {
            select: {
              id: true,
              nomor: true,
              status: true,
              tanggalPengajuan: true,
              totalBiaya: true,
            },
          },
        },
      });

      if (!uangMuka) {
        return res.status(404).json({
          success: false,
          message: "Uang muka tidak ditemukan",
        });
      }

      // 🟣 Parse buktiPencairanUrl dari JSON string → array
      let buktiPencairanUrl = [];
      if (uangMuka.buktiPencairanUrl) {
        try {
          buktiPencairanUrl = JSON.parse(uangMuka.buktiPencairanUrl);
        } catch {
          buktiPencairanUrl = [];
        }
      }

      res.json({
        success: true,
        data: {
          ...uangMuka,
          buktiPencairanUrl,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async createUangMuka(req, res, next) {
    try {
      // -----------------------------
      // HANDLE UPLOAD (multi/single)
      // -----------------------------
      let buktiPencairanArray = [];

      // Jika multiple upload: req.files (multer.array)
      if (req.files && req.files.length > 0) {
        const baseUrl = process.env.BASE_URL || "http://localhost:3000";
        buktiPencairanArray = req.files.map(
          (file) => `/images/finance/${file.filename}`
        );
      }

      // Jika masih pakai single upload
      if (req.file) {
        const baseUrl = process.env.BASE_URL || "http://localhost:3000";
        buktiPencairanArray.push(`/images/finance/${req.file.filename}`);
      }

      // Ubah ke JSON string agar bisa disimpan di 1 field String
      const buktiPencairanUrl =
        buktiPencairanArray.length > 0
          ? JSON.stringify(buktiPencairanArray)
          : null;

      // -----------------------------
      // NORMALISASI BODY
      // -----------------------------
      if (req.body.jumlah) {
        req.body.jumlah = Number(req.body.jumlah);
      }

      // -----------------------------
      // VALIDASI BODY + FILE
      // -----------------------------
      const validationResult = createUangMukaValidation.safeParse({
        ...req.body,
        buktiPencairanUrl:
          buktiPencairanArray.length > 0 ? buktiPencairanArray : undefined,
      });

      if (!validationResult.success) {
        // Hapus file ketika gagal
        if (req.files) {
          req.files.forEach((f) => fs.unlinkSync(f.path));
        }
        if (req.file) {
          fs.unlinkSync(req.file.path);
        }

        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: validationResult.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const {
        tanggalPengajuan,
        tanggalPencairan,
        jumlah,
        keterangan,
        purchaseRequestId,
        karyawanId,
        spkId,
        metodePencairan,
        namaBankTujuan,
        nomorRekeningTujuan,
        namaEwalletTujuan,
        accountPencairanId: accountPencairanIdInput,
        salesOrderId,
      } = validationResult.data;

      // Initialize accountPencairanId (will be auto-selected later if needed)
      let accountPencairanId =
        typeof accountPencairanIdInput === "string" && accountPencairanIdInput.trim() !== ""
          ? accountPencairanIdInput.trim()
          : undefined;
      const normalizedSalesOrderId =
        typeof salesOrderId === "string" && salesOrderId.trim() !== ""
          ? salesOrderId.trim()
          : null;

      // -----------------------------
      // CEK RELASI
      // -----------------------------
      const [karyawan, spk, existingPR] = await Promise.all([
        prisma.karyawan.findUnique({ where: { id: karyawanId } }),
        spkId ? prisma.sPK.findUnique({ where: { id: spkId } }) : Promise.resolve(null),
        purchaseRequestId
          ? prisma.purchaseRequest.findUnique({
              where: { id: purchaseRequestId },
              include: { 
                uangMuka: true,
                details: true,
                project: true,
                spk: true
              },
            })
          : Promise.resolve(null),
      ]);

      // -----------------------------
      // AUTO-SELECT ACCOUNT FOR MOBILIZATION
      // -----------------------------
      // ✅ Jika ada spkId DAN ada PR dengan OPERATIONAL items
      // → Otomatis gunakan PETTY_CASH dari SystemAccount
      if (spkId && existingPR && !accountPencairanId) {
        const hasOperationalItems = existingPR.details?.some(d => d.sourceProduct === "OPERATIONAL");
        
        if (hasOperationalItems) {
          ;(() => {})(`🔧 [UM-AUTO] Detecting OPERATIONAL items for SPK, auto-selecting PETTY_CASH`);
          
          // Ambil PETTY_CASH dari SystemAccount
          const pettyCashAccount = await prisma.systemAccount.findUnique({
            where: { key: "PETTY_CASH" },
            include: { coa: true }
          });

          if (pettyCashAccount) {
            accountPencairanId = pettyCashAccount.coaId;
            ;(() => {})(`✅ [UM-AUTO] Auto-selected account: ${pettyCashAccount.coa.name} (${pettyCashAccount.coa.code})`);
          } else {
            console.warn(`⚠️ [UM-AUTO] PETTY_CASH SystemAccount not found, will require manual selection`);
          }
        }
      }

      if (!karyawan) {
        if (req.files) req.files.forEach((f) => fs.unlinkSync(f.path));
        if (req.file) fs.unlinkSync(req.file.path);
        return res
          .status(400)
          .json({ success: false, message: "Karyawan tidak ditemukan" });
      }

      // Only check SPK if spkId is provided
      if (spkId && !spk) {
        if (req.files) req.files.forEach((f) => fs.unlinkSync(f.path));
        if (req.file) fs.unlinkSync(req.file.path);
        return res
          .status(400)
          .json({ success: false, message: "SPK tidak ditemukan" });
      }

      // Cek jika PR sudah ada uang mukanya
      if (existingPR && existingPR.uangMuka.length > 0) {
        if (req.files) req.files.forEach((f) => fs.unlinkSync(f.path));
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({
          success: false,
          message: "Biaya Purchase request ini sudah diajukan",
        });
      }

      // ✅ FIX: Jika ada spkId, OTOMATIS set tanggalPencairan agar status = DISBURSED
      // Ini penting agar logic accounting jalan untuk PR proyek
      let finalTanggalPencairan = tanggalPencairan;
      if (spkId && !tanggalPencairan) {
        finalTanggalPencairan = new Date();
        ;(() => {})(`🔧 [UM-FIX] Auto-setting tanggalPencairan for SPK-related UM`);
      }

      // Set status to DISBURSED if spkId exists OR tanggalPencairan is provided
      const status = spkId || finalTanggalPencairan
        ? UangMukaStatus.DISBURSED
        : UangMukaStatus.PENDING;

      // -----------------------------
      // VALIDASI PERIODE AKUNTANSI (STANDAR VALIDITAS DATA)
      // -----------------------------
      if (status === UangMukaStatus.DISBURSED) {
        const postingDate = finalTanggalPencairan ? new Date(finalTanggalPencairan) : new Date();
        const targetPeriod = await prisma.accountingPeriod.findFirst({
          where: {
            startDate: { lte: postingDate },
            endDate: { gte: postingDate },
          },
          select: {
            id: true,
            periodCode: true,
            periodName: true,
            isClosed: true,
          },
        });

        if (targetPeriod?.isClosed) {
          const latestOpenPeriod = await prisma.accountingPeriod.findFirst({
            where: { isClosed: false },
            orderBy: { startDate: "desc" },
            select: { periodName: true, periodCode: true },
          });

          const openHint = latestOpenPeriod
            ? `Periode aktif saat ini: ${latestOpenPeriod.periodName} (${latestOpenPeriod.periodCode}).`
            : "Silakan buka periode akuntansi aktif terlebih dahulu.";

          safeUnlinkFiles(req);
          return res.status(400).json({
            success: false,
            code: "ACCOUNTING_PERIOD_CLOSED",
            message: `Periode akuntansi ${targetPeriod.periodName} (${targetPeriod.periodCode}) sudah ditutup (CLOSED). ${openHint} Gunakan Tanggal Pencairan di periode aktif atau kosongkan agar otomatis memakai tanggal hari ini.`,
            errors: [
              {
                field: "tanggalPencairan",
                message: `Periode ${targetPeriod.periodName} sudah CLOSED. ${openHint}`,
              },
            ],
          });
        }
      }

      // -----------------------------
      // GENERATE NOMOR
      // -----------------------------
      const nomor = await generateUangMukaNumber();

      ;(() => {})(`📋 [UM-STATUS] UM Status determined:`, {
        nomor,
        status,
        spkId: !!spkId,
        tanggalPencairan: finalTanggalPencairan,
        accountPencairanId: !!accountPencairanId,
      });

      // -----------------------------
      // CREATE (TRANSACTION)
      // -----------------------------
      const result = await prisma.$transaction(async (prismaTx) => {
        const uangMuka = await prismaTx.uangMuka.create({
          data: {
            nomor,
            tanggalPengajuan: tanggalPengajuan || new Date(),
            tanggalPencairan: finalTanggalPencairan,
            jumlah,
            keterangan,
            buktiPencairanUrl, // <-- JSON string!!
            status,
            purchaseRequestId: purchaseRequestId || null,
            karyawanId,
            spkId: spkId || null,
            metodePencairan,
            namaBankTujuan,
            nomorRekeningTujuan,
            namaEwalletTujuan,
            accountPencairanId: accountPencairanId || null,
            salesOrderId: normalizedSalesOrderId || (spkId ? spk?.salesOrderId || null : null),
          },
          include: {
            karyawan: { select: { id: true, namaLengkap: true } },
            spk: {
              select: {
                id: true,
                spkNumber: true,
                project: { select: { id: true, name: true } },
              },
            },
            purchaseRequest: { select: { id: true, nomorPr: true } },
          },
        });

        // Jika langsung cair → PR completed
        if (status === UangMukaStatus.DISBURSED && purchaseRequestId) {
          await prismaTx.purchaseRequest.update({
            where: { id: purchaseRequestId },
            data: { status: "COMPLETED" },
          });
        }

        // -----------------------------------------------------------------
        // 🚀 LOGIKA AKUNTANSI KONSOLIDASI (DISBURSED)
        // -----------------------------------------------------------------
        ;(() => {})(`🔍 [UM-DEBUG] Checking Accounting Logic Conditions:`, {
          status,
          accountPencairanId,
          hasAccountPencairanId: !!accountPencairanId,
          isDisbursed: status === UangMukaStatus.DISBURSED,
          willExecuteAccounting: status === UangMukaStatus.DISBURSED && !!accountPencairanId,
          spkId,
          hasSpk: !!spkId,
          prId: purchaseRequestId,
          hasPR: !!existingPR,
          prDetailsCount: existingPR?.details?.length || 0,
        });

        if (status === UangMukaStatus.DISBURSED && accountPencairanId) {
          ;(() => {})(`💰 [UM-ACCOUNTING] Processing Disbursement for UM: ${nomor}`);

          // A. DETEKSI MOBILISASI / OPERASIONAL PROYEK
          // ✅ Hanya cek sourceProduct = "OPERATIONAL" dari PR details
          const hasOperationalItems = existingPR?.details?.some(d => d.sourceProduct === "OPERATIONAL");
          const isMobilization = hasOperationalItems;

          ;(() => {})(`📊 [UM-ACCOUNTING] Mobilization Detection:`, {
            hasOperationalItems,
            isMobilization,
            spkId: !!spkId,
          });

          // B. JURNAL PEMBAYARAN (D: Staff Advance, C: Kas/Bank)
          // ✅ SKIP untuk mobilisasi karena uang muka sudah dicairkan sebelumnya
          // ✅ HANYA buat untuk non-mobilisasi (material, dll)
          if (!isMobilization) {
            ;(() => {})(`📝 [UM-PAYMENT] Creating payment entry (non-mobilization):`, {
              nomor,
              accountPencairanId,
              jumlah,
              karyawanId,
            });

            await createLedgerEntry({
              referenceType: "PAYMENT",
              referenceId: uangMuka.id,
              referenceNumber: nomor,
              tanggal: finalTanggalPencairan || new Date(),
              keterangan: (keterangan || `Pencairan Uang Muka #${nomor} - ${karyawan.namaLengkap}`).trim(),
              entries: [
                {
                  systemAccountKey: "STAFF_ADVANCE",
                  debit: jumlah,
                  karyawanId: karyawanId,
                  salesOrderId: normalizedSalesOrderId || (spkId ? spk?.salesOrderId : null),
                },
                {
                  coaId: accountPencairanId,
                  credit: jumlah,
                  salesOrderId: normalizedSalesOrderId || (spkId ? spk?.salesOrderId : null),
                },
              ],
              createdById: req.user?.id || "SYSTEM",
              tx: prismaTx,
            });
          } else {
            ;(() => {})(`⏭️ [UM-SKIP] Skipping payment entry for mobilization (advance already disbursed)`);
          }

          // C. SETTLEMENT KE PROYEK (Jika ada spkId)
          if (spkId) {
            ;(() => {})(`🚀 [UM-ACCOUNTING] Project Expense Detection for UM: ${nomor}`);
            ;(() => {})(`📊 [UM-ACCOUNTING] PR Details:`, existingPR?.details?.map(d => ({ sourceProduct: d.sourceProduct })));
            ;(() => {})(`� [UM-ACCOUNTING] Has Operational Items: ${hasOperationalItems}`);
            
            // Tentukan apakah masuk Beban Mobilisasi (5-10102) atau Biaya Material (5-10101)
            // ✅ HANYA berdasarkan sourceProduct = "OPERATIONAL"
            const isMobilization = hasOperationalItems;
            const expenseSystemKey = isMobilization ? "PROJECT_MOBILIZATION" : "PURCHASE_EXPENSE";
            
            ;(() => {})(`📌 [UM-ACCOUNTING] Using Account Key: ${expenseSystemKey} for Project Settlement`);

            // JURNAL 2: AUTO-SETTLEMENT (D: Project Expense, C: Staff Advance)
            await createLedgerEntry({
              referenceType: "JOURNAL",
              referenceId: uangMuka.id,
              referenceNumber: nomor,
              tanggal: finalTanggalPencairan || new Date(),
              keterangan: `Auto-Settlement: ${isMobilization ? 'Beban Mobilisasi' : 'Biaya Project'} ${existingPR?.project?.name || ''} (${existingPR?.nomorPr || nomor})`,
              entries: [
                {
                  systemAccountKey: expenseSystemKey,
                  debit: jumlah,
                  projectId: existingPR?.projectId || null,
                  spkId: spkId,
                  salesOrderId: normalizedSalesOrderId || (spkId ? spk?.salesOrderId : null),
                },
                {
                  systemAccountKey: "STAFF_ADVANCE",
                  credit: jumlah,
                  karyawanId: karyawanId,
                  salesOrderId: normalizedSalesOrderId || (spkId ? spk?.salesOrderId : null),
                },
              ],
              createdById: req.user?.id || "SYSTEM",
              tx: prismaTx,
            });


            /* DISABLED: Staff Ledger & Balance (Mobilization/Standard)
            const currentBalanceRecord = await prismaTx.staffBalance.findUnique({
              where: { karyawanId_category: { karyawanId, category: "OPERASIONAL_PROYEK" } }
            });
            const currentBalance = currentBalanceRecord ? Number(currentBalanceRecord.amount) : 0;

            if (spkId) {
              // UPDATE STAFF BALANCE - HANYA totalOut (saldo berkurang)
              await prismaTx.staffBalance.upsert({
                where: {
                  karyawanId_category: {
                    karyawanId,
                    category: "OPERASIONAL_PROYEK",
                  },
                },
                update: {
                  totalOut: { increment: Number(jumlah) },
                  amount: { decrement: Number(jumlah) },
                },
                create: {
                  karyawanId,
                  category: "OPERASIONAL_PROYEK",
                  amount: -Number(jumlah), // Negative karena langsung keluar
                  totalIn: 0,
                  totalOut: jumlah,
                },
              });

              // STAFF LEDGER - HANYA 1 Entry: OUT (Settlement)
              await prismaTx.staffLedger.create({
                data: {
                  karyawanId,
                  tanggal: finalTanggalPencairan || new Date(),
                  keterangan: `Settlement Mobilisasi Proyek: ${existingPR?.project?.name || ''} (${existingPR?.nomorPr || nomor})`,
                  saldoAwal: currentBalance,
                  debit: 0,
                  kredit: jumlah,
                  saldo: currentBalance - Number(jumlah),
                  category: "OPERASIONAL_PROYEK",
                  type: "EXPENSE_REPORT",
                  purchaseRequestId: purchaseRequestId || null,
                  refId: uangMuka.id,
                  createdBy: req.user?.id || "SYSTEM",
                },
              });
            } else {
              // C. FLOW STANDAR (Potong Piutang Staff - Tanpa SPK)
              const existingBalance = await prismaTx.staffBalance.findUnique({
                where: {
                  karyawanId_category: {
                    karyawanId,
                    category: "OPERASIONAL_PROYEK",
                  },
                },
              });

              const currentBalance = existingBalance ? Number(existingBalance.amount) : 0;
              const newBalance = currentBalance + Number(jumlah);

              await prismaTx.staffBalance.upsert({
                where: {
                  karyawanId_category: {
                    karyawanId,
                    category: "OPERASIONAL_PROYEK",
                  },
                },
                update: {
                  amount: newBalance,
                  totalIn: { increment: Number(jumlah) },
                },
                create: {
                  karyawanId,
                  category: "OPERASIONAL_PROYEK",
                  amount: jumlah,
                  totalIn: jumlah,
                  totalOut: 0,
                },
              });

              await prismaTx.staffLedger.create({
                data: {
                  karyawanId,
                  tanggal: finalTanggalPencairan || new Date(),
                  keterangan: (keterangan || `Pencairan uang muka ${nomor}`).trim(),
                  saldoAwal: currentBalance,
                  debit: jumlah,
                  kredit: 0,
                  saldo: newBalance,
                  category: "OPERASIONAL_PROYEK",
                  type: "CASH_ADVANCE",
                  purchaseRequestId: purchaseRequestId || null,
                  refId: uangMuka.id,
                  createdBy: req.user?.id || "SYSTEM",
                },
              });
            }
            */
          }
        }

        // Update PR budget if linked to a PR
        if (purchaseRequestId) {
          await updatePRRemainingBudget(purchaseRequestId, prismaTx);
        }

        return uangMuka;
      }, { timeout: 15000 });

      res.status(201).json({
        success: true,
        message: "Uang muka berhasil dibuat",
        data: {
          ...result,
          buktiPencairanUrl: buktiPencairanArray, // kirim array, bukan JSON string
        },
      });
    } catch (error) {
      // Hapus file jika terjadi error besar
      safeUnlinkFiles(req);

      if (handleAccountingOrBusinessError(error, res)) {
        return;
      }

      next(error);
    }
  },

  async updateUangMuka(req, res, next) {
    try {
      // Validasi params
      const paramsValidation = uangMukaIdValidation.safeParse(req.params);
      if (!paramsValidation.success) {
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: paramsValidation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      // Handle upload gambar baru (opsional)
      let uploadedImages = null;
      if (req.files && req.files.length > 0) {
        const baseUrl = process.env.BASE_URL || "http://localhost:3000";
        uploadedImages = req.files.map(
          (file) => `/images/finance/${file.filename}`
        );
      }

      // body validation dulu
      const bodyValidation = updateUangMukaValidation.safeParse({
        ...req.body,
        buktiPencairanUrl: req.body.buktiPencairanUrl || undefined,
      });

      if (!bodyValidation.success) {
        // Hapus file jika upload gagal validasi
        if (req.files) {
          req.files.forEach((file) => fs.unlinkSync(file.path));
        }

        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: bodyValidation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const { id } = paramsValidation.data;
      let updateData = bodyValidation.data;

      // Ambil data existing
      const existingUangMuka = await prisma.uangMuka.findUnique({
        where: { id },
      });

      if (!existingUangMuka) {
        return res.status(404).json({
          success: false,
          message: "Uang muka tidak ditemukan",
        });
      }

      // Jika ada upload baru → gabungkan atau timpa total
      if (uploadedImages) {
        // Jika user mengirim "replace": true → timpa semua gambar
        if (req.body.replace === "true") {
          updateData.buktiPencairanUrl = JSON.stringify(uploadedImages);
        } else {
          // Jika tidak → tambahkan ke list lama
          const oldImages = existingUangMuka.buktiPencairanUrl
            ? JSON.parse(existingUangMuka.buktiPencairanUrl)
            : [];

          const merged = [...oldImages, ...uploadedImages];
          updateData.buktiPencairanUrl = JSON.stringify(merged);
        }
      } else if (updateData.buktiPencairanUrl) {
        // Jika hanya diupdate tanpa upload → pastikan tetap JSON string
        updateData.buktiPencairanUrl = JSON.stringify(
          JSON.parse(updateData.buktiPencairanUrl)
        );
      }

      // Atur tanggal otomatis saat status DISBURSED
      if (
        updateData.status === UangMukaStatus.DISBURSED &&
        !updateData.tanggalPencairan
      ) {
        updateData.tanggalPencairan = new Date();
      }

      // Update database
      const uangMuka = await prisma.uangMuka.update({
        where: { id },
        data: updateData,
        include: {
          karyawan: { select: { id: true, namaLengkap: true } },
          spk: {
            select: {
              id: true,
              spkNumber: true,
              project: { select: { id: true, name: true } },
            },
          },
          purchaseRequest: { select: { id: true, nomorPr: true } },
        },
      });

      return res.json({
        success: true,
        message: "Uang muka berhasil diupdate",
        data: uangMuka,
      });
    } catch (error) {
      // jika error → hapus file
      if (req.files) {
        req.files.forEach((file) => fs.unlinkSync(file.path));
      }
      next(error);
    }
  },

  async updateUangMukaStatus(req, res, next) {
    ;(() => {})("Data Received", req.body);

    try {
      // 1. Validasi params
      const paramsValidation = uangMukaIdValidation.safeParse(req.params);
      if (!paramsValidation.success) {
        if (req.files) req.files.forEach((f) => fs.unlinkSync(f.path));
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: paramsValidation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      // 2. Kumpulkan gambar upload (support multiple)
      let uploadedImages = null;
      if (req.files && req.files.length > 0) {
        uploadedImages = req.files.map(
          (file) => `/images/finance/${file.filename}`
        );
      }

      // 3. Validasi body Zod
      const bodyValidation = updateStatusValidation.safeParse({
        ...req.body,
        buktiPencairanUrl: req.body.buktiPencairanUrl || undefined,
      });

      if (!bodyValidation.success) {
        if (req.files) req.files.forEach((f) => fs.unlinkSync(f.path));
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: bodyValidation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const { id } = paramsValidation.data;
      const {
        status,
        tanggalPencairan,
        buktiPencairanUrl,
        metodePencairan,
        namaBankTujuan,
        nomorRekeningTujuan,
        namaEwalletTujuan,
        replaceImages, // opsional: true | false
        accountPencairanId,
      } = bodyValidation.data;

      // 4. Ambil data existing
      const existingUangMuka = await prisma.uangMuka.findUnique({
        where: { id },
        include: {
          purchaseRequest: { select: { id: true, status: true } },
          spk: { select: { salesOrderId: true } },
        },
      });

      if (!existingUangMuka) {
        if (req.files) req.files.forEach((f) => fs.unlinkSync(f.path));
        return res.status(404).json({
          success: false,
          message: "Uang muka tidak ditemukan",
        });
      }

      // 5. Build updateData
      let finalImages = null;

      // Jika ada upload baru
      if (uploadedImages) {
        if (replaceImages === "true") {
          finalImages = uploadedImages; // timpa total
        } else {
          // merge dengan lama
          const oldList = existingUangMuka.buktiPencairanUrl
            ? JSON.parse(existingUangMuka.buktiPencairanUrl)
            : [];
          finalImages = [...oldList, ...uploadedImages];
        }
      } else if (buktiPencairanUrl) {
        // raw string from form → convert ke array
        finalImages = JSON.parse(buktiPencairanUrl);
      }

      const updateData = {
        status,
        metodePencairan,
        namaBankTujuan,
        nomorRekeningTujuan,
        namaEwalletTujuan,
        ...(status === UangMukaStatus.DISBURSED && {
          tanggalPencairan: tanggalPencairan || new Date(),
        }),
        ...(finalImages && {
          buktiPencairanUrl: JSON.stringify(finalImages),
        }),
        accountPencairanId: accountPencairanId || null,
      };

      // 6. Transaction update
      const result = await prisma.$transaction(async (prismaTx) => {
        const uangMuka = await prismaTx.uangMuka.update({
          where: { id },
          data: updateData,
          include: {
            karyawan: { select: { id: true, namaLengkap: true } },
            spk: {
              select: {
                id: true,
                spkNumber: true,
                project: { select: { id: true, name: true } },
              },
            },
          },
        });

        // Update PR status jika ada
        if (status === UangMukaStatus.DISBURSED && existingUangMuka.purchaseRequest) {
          await prismaTx.purchaseRequest.update({
            where: { id: existingUangMuka.purchaseRequest.id },
            data: { 
              status: "COMPLETED",
              accountPencairanId: accountPencairanId || null
            },
          });
        }

        // ✅ LOGIKA BARU: Jika spkId = null/kosong DAN status berubah menjadi DISBURSED
        // DAN sebelumnya belum DISBURSED (untuk menghindari duplikasi)
        if (
          !existingUangMuka.spkId &&
          status === UangMukaStatus.DISBURSED &&
          existingUangMuka.status !== UangMukaStatus.DISBURSED
        ) {
          /* DISABLED: StaffBalance & StaffLedger (UM Update Disbursed)
          // 1. Cari atau buat StaffBalance untuk kategori OPERASIONAL_PROYEK
          const existingBalance = await prismaTx.staffBalance.findUnique({
            where: {
              karyawanId_category: {
                karyawanId: existingUangMuka.karyawanId,
                category: "OPERASIONAL_PROYEK",
              },
            },
          });

          const currentBalance = existingBalance ? Number(existingBalance.amount) : 0;
          const currentTotalIn = existingBalance ? Number(existingBalance.totalIn) : 0;
          const currentTotalOut = existingBalance ? Number(existingBalance.totalOut) : 0;
          
          const newBalance = currentBalance + Number(existingUangMuka.jumlah);
          const newTotalIn = currentTotalIn + Number(existingUangMuka.jumlah);

          // Upsert StaffBalance (update jika ada, create jika tidak)
          await prismaTx.staffBalance.upsert({
            where: {
              karyawanId_category: {
                karyawanId: existingUangMuka.karyawanId,
                category: "OPERASIONAL_PROYEK",
              },
            },
            update: {
              amount: newBalance,
              totalIn: newTotalIn,
            },
            create: {
              karyawanId: existingUangMuka.karyawanId,
              category: "OPERASIONAL_PROYEK",
              amount: existingUangMuka.jumlah,
              totalIn: existingUangMuka.jumlah,
              totalOut: 0,
            },
          });

          // 2. Tambahkan record di StaffLedger
          await prismaTx.staffLedger.create({
            data: {
              karyawanId: existingUangMuka.karyawanId,
              tanggal: tanggalPencairan || new Date(),
              keterangan: existingUangMuka.keterangan || `Pencairan uang muka ${existingUangMuka.nomor}`,
              saldoAwal: currentBalance, // Saldo sebelum transaksi
              debit: existingUangMuka.jumlah, // Uang bertambah bagi karyawan
              kredit: 0,
              saldo: newBalance, // Running balance setelah transaksi
              category: "OPERASIONAL_PROYEK",
              type: "CASH_ADVANCE",
              purchaseRequestId: existingUangMuka.purchaseRequestId || null,
              refId: existingUangMuka.id, // ID UangMuka sebagai referensi
              createdBy: req.user?.id || "SYSTEM", // Ambil dari user yang login
            },
          });
          */

          // 3. LOGIKA AKUNTANSI: Generate Jurnal Otomatis
          const effectiveDate = tanggalPencairan || new Date();
          
          // A. Dapatkan Periode Akuntansi yang Terbuka
          const period = await prismaTx.accountingPeriod.findFirst({
            where: {
              startDate: { lte: effectiveDate },
              endDate: { gte: effectiveDate },
              isClosed: false
            }
          });

          if (!period) {
            throw new Error(`Tidak ada periode akuntansi terbuka untuk tanggal ${effectiveDate.toISOString().split('T')[0]}. Silakan buat periode baru untuk bulan berjalan atau gunakan tanggal transaksi yang sesuai dengan periode aktif.`);
          }

          // B. Dapatkan Akun STAFF_ADVANCE (Uang Muka Kerja Staff) dari System Account
          const staffAdvanceAccount = await prismaTx.systemAccount.findUnique({
            where: { key: 'STAFF_ADVANCE' },
            include: { coa: true }
          });

          if (!staffAdvanceAccount || !staffAdvanceAccount.coa) {
            throw new Error("Pemetaan akun sistem 'STAFF_ADVANCE' tidak ditemukan. Mohon konfigurasi di Mapping Akun Sistem.");
          }

          // C. Tentukan Akun Kas/Bank (Kredit)
          const targetCoaId = accountPencairanId || existingUangMuka.accountPencairanId;
          if (!targetCoaId) {
            throw new Error("Akun sumber pencairan (Kas/Bank) harus ditentukan untuk mencatat jurnal.");
          }

          // C2. VALIDASI SALDO: Cek apakah saldo Kas/Bank mencukupi
          const disbursementAmount = Number(existingUangMuka.jumlah);
          const sourceAccount = await prismaTx.chartOfAccounts.findUnique({
            where: { id: targetCoaId },
            include: {
              TrialBalance: {
                orderBy: { period: { startDate: 'desc' } },
                take: 1
              }
            }
          });

          if (sourceAccount && sourceAccount.TrialBalance.length > 0) {
            const tb = sourceAccount.TrialBalance[0];
            const currentBalance = Number(tb.endingDebit) - Number(tb.endingCredit);

            if (currentBalance < disbursementAmount) {
              const formattedBalance = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(currentBalance);
              const formattedAmount = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(disbursementAmount);
              throw new Error(`Saldo tidak mencukupi pada akun ${sourceAccount.name}. Saldo terakhir: ${formattedBalance}, Jumlah pencairan: ${formattedAmount}`);
            }
          } else {
            // Jika belum ada TrialBalance di periode manapun
            console.warn(`⚠️ [UM-BALANCE] No TrialBalance found for account ${sourceAccount?.name || targetCoaId}. Assuming zero balance.`);
            throw new Error(`Tidak dapat mencairkan dana. Akun ${sourceAccount?.name || 'Kas/Bank'} belum memiliki saldo atau transaksi sama sekali.`);
          }

          // D. Buat Ledger Header
          const ledgerNumber = `JV-UM-${existingUangMuka.nomor.replace(/\//g, '-')}`;
          const ledger = await prismaTx.ledger.create({
            data: {
              ledgerNumber,
              referenceNumber: existingUangMuka.nomor,
              referenceType: 'PAYMENT',
              transactionDate: effectiveDate,
              postingDate: new Date(),
              description: `Pencairan Uang Muka #${existingUangMuka.nomor} - ${existingUangMuka.karyawan?.namaLengkap || 'Staff'}`,
              periodId: period.id,
              status: 'POSTED',
              currency: 'IDR',
              exchangeRate: 1.0,
              createdBy: req.user?.id || 'SYSTEM',
              postedBy: req.user?.id || 'SYSTEM',
              postedAt: new Date(),
            }
          });

          // E. Buat Ledger Lines
          const amount = Number(existingUangMuka.jumlah);

          // E1. Debit: Uang Muka Kerja (Staff)
          await prismaTx.ledgerLine.create({
            data: {
              ledgerId: ledger.id,
              coaId: staffAdvanceAccount.coa.id,
              lineNumber: 1,
              description: `Debit Uang Muka Kerja - ${existingUangMuka.nomor}`,
              debitAmount: amount,
              creditAmount: 0,
              localAmount: amount,
              karyawanId: existingUangMuka.karyawanId,
              salesOrderId: existingUangMuka.salesOrderId || existingUangMuka.spk?.salesOrderId || null
            }
          });

          // E2. Kredit: Kas/Bank
          await prismaTx.ledgerLine.create({
            data: {
              ledgerId: ledger.id,
              coaId: targetCoaId,
              lineNumber: 2,
              description: `Kredit Kas/Bank - ${existingUangMuka.nomor}`,
              debitAmount: 0,
              creditAmount: amount,
              localAmount: -amount,
              salesOrderId: existingUangMuka.salesOrderId || existingUangMuka.spk?.salesOrderId || null
            }
          });

          // F. Update Trial Balance & GL Summary
          const affectedCoas = [
            { id: staffAdvanceAccount.coa.id, debit: amount, credit: 0 },
            { id: targetCoaId, debit: 0, credit: amount }
          ];

          for (const item of affectedCoas) {
            // F1. Update Trial Balance
            const tb = await prismaTx.trialBalance.findUnique({
              where: {
                periodId_coaId: {
                  periodId: period.id,
                  coaId: item.id
                }
              }
            });

            if (tb) {
              await prismaTx.trialBalance.update({
                where: { id: tb.id },
                data: {
                  periodDebit: { increment: item.debit },
                  periodCredit: { increment: item.credit },
                  endingDebit: { increment: item.debit },
                  endingCredit: { increment: item.credit },
                  ytdDebit: { increment: item.debit },
                  ytdCredit: { increment: item.credit },
                  calculatedAt: new Date()
                }
              });
            } else {
              await prismaTx.trialBalance.create({
                data: {
                  periodId: period.id,
                  coaId: item.id,
                  openingDebit: 0,
                  openingCredit: 0,
                  periodDebit: item.debit,
                  periodCredit: item.credit,
                  endingDebit: item.debit,
                  endingCredit: item.credit,
                  ytdDebit: item.debit,
                  ytdCredit: item.credit,
                  calculatedAt: new Date()
                }
              });
            }

            // F2. Update GL Summary
            const dayDate = new Date(effectiveDate);
            dayDate.setHours(0, 0, 0, 0);

            const summary = await prismaTx.generalLedgerSummary.findUnique({
              where: {
                coaId_periodId_date: {
                  coaId: item.id,
                  periodId: period.id,
                  date: dayDate
                }
              }
            });

            if (summary) {
              // Update existing summary
              await prismaTx.generalLedgerSummary.update({
                where: { id: summary.id },
                data: {
                  debitTotal: { increment: item.debit },
                  creditTotal: { increment: item.credit },
                  closingBalance: { increment: item.debit - item.credit },
                  transactionCount: { increment: 1 }
                }
              });
            } else {
              // Create new summary - need to get opening balance from previous day
              // Find the most recent GL Summary before this date for this COA
              const previousSummary = await prismaTx.generalLedgerSummary.findFirst({
                where: {
                  coaId: item.id,
                  periodId: period.id,
                  date: { lt: dayDate }
                },
                orderBy: { date: 'desc' }
              });

              // Opening balance = previous day's closing balance
              const openingBalance = previousSummary ? Number(previousSummary.closingBalance) : 0;
              
              // Closing balance = opening + debit - credit
              const closingBalance = openingBalance + item.debit - item.credit;

              await prismaTx.generalLedgerSummary.create({
                data: {
                  coaId: item.id,
                  periodId: period.id,
                  date: dayDate,
                  openingBalance: openingBalance,
                  debitTotal: item.debit,
                  creditTotal: item.credit,
                  closingBalance: closingBalance,
                  transactionCount: 1
                }
              });

              // IMPORTANT: Update all future dates' opening and closing balances
              // This ensures the carry-forward effect
              const futureSummaries = await prismaTx.generalLedgerSummary.findMany({
                where: {
                  coaId: item.id,
                  periodId: period.id,
                  date: { gt: dayDate }
                },
                orderBy: { date: 'asc' }
              });

              // Cascade update for all future dates
              let runningBalance = closingBalance;
              for (const futureSummary of futureSummaries) {
                const newOpening = runningBalance;
                const newClosing = newOpening + Number(futureSummary.debitTotal) - Number(futureSummary.creditTotal);
                
                await prismaTx.generalLedgerSummary.update({
                  where: { id: futureSummary.id },
                  data: {
                    openingBalance: newOpening,
                    closingBalance: newClosing
                  }
                });

                runningBalance = newClosing;
              }
            }
          }
        }

        // Update PR budget if linked to a PR
        if (existingUangMuka.purchaseRequestId) {
          await updatePRRemainingBudget(existingUangMuka.purchaseRequestId, prismaTx);
        }

        return uangMuka;
      }, { timeout: 15000 });

      res.json({
        success: true,
        message: `Status uang muka berhasil diupdate menjadi ${status}`,
        data: result,
      });
    } catch (error) {
      safeUnlinkFiles(req);

      if (handleAccountingOrBusinessError(error, res)) {
        return;
      }

      next(error);
    }
  },

  async deleteUangMuka(req, res, next) {
    try {
      // Validasi params dengan Zod
      const validationResult = uangMukaIdValidation.safeParse(req.params);
      if (!validationResult.success) {
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: validationResult.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const { id } = validationResult.data;

      const existingUangMuka = await prisma.uangMuka.findUnique({
        where: { id },
        include: {
          pertanggungjawaban: true,
        },
      });

      if (!existingUangMuka) {
        return res.status(404).json({
          success: false,
          message: "Uang muka tidak ditemukan",
        });
      }

      // Cek jika sudah ada pertanggungjawaban
      if (existingUangMuka.pertanggungjawaban) {
        return res.status(400).json({
          success: false,
          message:
            "Tidak dapat menghapus uang muka yang sudah memiliki pertanggungjawaban",
        });
      }

      // Hapus file image jika ada
      if (existingUangMuka.buktiPencairanUrl) {
        await deleteFinanceFile(existingUangMuka.buktiPencairanUrl);
      }

      // Hapus data dari database
      await prisma.uangMuka.delete({
        where: { id },
      });

      res.json({
        success: true,
        message: "Uang muka dan file berhasil dihapus",
      });
    } catch (error) {
      console.error("Error deleting uang muka:", error);
      next(error);
    }
  },

  async getUangMukaByKaryawan(req, res, next) {
    try {
      // Validasi params dengan Zod
      const paramsValidation = uangMukaIdValidation.safeParse(req.params);
      if (!paramsValidation.success) {
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: paramsValidation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      // Validasi query dengan Zod
      const queryValidation = uangMukaQueryValidation.safeParse(req.query);
      if (!queryValidation.success) {
        return res.status(400).json({
          success: false,
          message: "Validation error",
          errors: queryValidation.error.issues.map((issue) => ({
            field: issue.path.join("."),
            message: issue.message,
          })),
        });
      }

      const { id: karyawanId } = paramsValidation.data;
      const { page, limit, status, metodePencairan } = queryValidation.data;

      const skip = (page - 1) * limit;

      const where = { karyawanId };
      if (status) {
        where.status = status;
      }
      if (metodePencairan) {
        where.metodePencairan = metodePencairan;
      }

      const [uangMukaList, totalCount] = await Promise.all([
        prisma.uangMuka.findMany({
          where,
          skip,
          take: limit,
          orderBy: {
            createdAt: "desc",
          },
          include: {
            spk: {
              select: {
                id: true,
                spkNumber: true,
                project: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
            purchaseRequest: {
              select: {
                id: true,
                nomorPr: true,
              },
            },
            pertanggungjawaban: {
              select: {
                id: true,
                nomor: true,
                status: true,
              },
            },
          },
        }),
        prisma.uangMuka.count({ where }),
      ]);

      const totalPages = Math.ceil(totalCount / limit);

      res.json({
        success: true,
        data: uangMukaList,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages,
        },
      });
    } catch (error) {
      next(error);
    }
  },
};
