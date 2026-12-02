"use client";

import React, { useEffect, useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { id } from "date-fns/locale";
import { pdf } from "@react-pdf/renderer";
import PayrollSlipPdf from "./PayrollSlipPdf";
import { toast } from "sonner";
import {
  Building2, User, Printer, FileText, ListChecks, Loader2,
  CheckCircle2, AlertTriangle, Wallet, Banknote, BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchGajiDeductionDetails } from "@/lib/action/hr/payroll";

interface PayrollSlipDialogProps {
  gaji: any;
  open: boolean;
  onClose: () => void;
  initialTab?: "slip" | "crosscheck";
}

const fmt = (v: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(v || 0);

const fmtDate = (d?: string | Date | null, pattern = "dd MMM yyyy") => {
  if (!d) return "—";
  try {
    return format(new Date(d), pattern, { locale: id });
  } catch {
    return "—";
  }
};

const Row = ({ label, value, bold, color }: { label: string; value: string; bold?: boolean; color?: string }) => (
  <div className="flex justify-between items-center py-1.5">
    <span className={`text-sm ${bold ? "font-bold text-gray-800" : "text-gray-600"}`}>{label}</span>
    <span className={`text-sm font-semibold ${color || (bold ? "text-gray-900" : "text-gray-700")}`}>{value}</span>
  </div>
);

const countWorkingDays = (start: Date, end: Date): number => {
  let count = 0;
  const d = new Date(start);
  d.setHours(0, 0, 0, 0);
  const e = new Date(end);
  e.setHours(0, 0, 0, 0);
  while (d <= e) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) count++;
    d.setDate(d.getDate() + 1);
  }
  return count;
};

const PayrollSlipDialog: React.FC<PayrollSlipDialogProps> = ({
  gaji,
  open,
  onClose,
  initialTab = "slip",
}) => {
  const [isPrinting, setIsPrinting] = useState(false);
  const [activeTab, setActiveTab] = useState<"slip" | "crosscheck">(initialTab);
  const [deductionData, setDeductionData] = useState<any | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setDeductionData(null);
      setDetailError(null);
    }
  }, [open, gaji?.id, initialTab]);

  useEffect(() => {
    if (!open || !gaji?.id || activeTab !== "crosscheck") return;
    if (deductionData?.gaji?.id === gaji.id) return;

    let cancelled = false;
    setIsLoadingDetail(true);
    setDetailError(null);

    fetchGajiDeductionDetails(gaji.id)
      .then((res) => {
        if (cancelled) return;
        if (res.data) {
          setDeductionData(res.data);
        } else {
          setDetailError(res.error || "Gagal memuat detail potongan");
        }
      })
      .catch(() => {
        if (!cancelled) setDetailError("Terjadi kesalahan saat memuat data crosscheck");
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDetail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, gaji?.id, activeTab, deductionData?.gaji?.id]);

  if (!gaji) return null;

  const totalPotongan =
    (gaji.potongan || 0) + gaji.pajak + gaji.potonganPinjaman + gaji.potonganKasbon + gaji.potonganDpGaji;
  const totalPendapatan = gaji.gajiPokok + (gaji.tunjangan || 0) + (gaji.upahLembur || 0);

  const handlePrint = () => window.print();

  const handleDownloadPdf = async () => {
    setIsPrinting(true);
    try {
      const blob = await pdf(<PayrollSlipPdf gaji={gaji} />).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Slip_Gaji_${gaji.karyawan?.namaLengkap}_${gaji.periode}.pdf`;
      link.click();
      toast.success("Slip gaji berhasil didownload");
    } catch {
      toast.error("Gagal mendownload slip gaji");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-[600px] rounded-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-6">
            <span className="flex items-center gap-2 text-lg font-black">
              <Building2 className="h-5 w-5 text-blue-600" />
              Slip Gaji &amp; Crosscheck
            </span>
            {activeTab === "slip" && (
              <Button variant="outline" size="sm" className="rounded-xl" onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-1" />Cetak
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Header Info (selalu tampil) */}
        <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-blue-200 text-[11px] font-bold uppercase tracking-wider">Karyawan</p>
              <p className="text-lg font-black mt-0.5">{gaji.karyawan?.namaLengkap}</p>
              <p className="text-blue-200 text-xs mt-0.5">{gaji.karyawan?.nik} · {gaji.karyawan?.jabatan}</p>
            </div>
            <div className="text-right">
              <p className="text-blue-200 text-[11px] font-bold uppercase tracking-wider">Periode</p>
              <p className="text-base font-black mt-0.5">
                {format(new Date(gaji.periode), "MMMM yyyy", { locale: id })}
              </p>
              <p className="text-blue-200 text-[11px] mt-0.5">
                {format(new Date(gaji.periodeMulai), "dd MMM", { locale: id })} –{" "}
                {format(new Date(gaji.periodeSelesai), "dd MMM yyyy", { locale: id })}
              </p>
              <p className="text-blue-100 text-[11px] mt-0.5 font-semibold">
                Hari Kerja: {gaji.hariKerja ? gaji.hariKerja : countWorkingDays(new Date(gaji.periodeMulai), new Date(gaji.periodeSelesai))} hari
              </p>
            </div>
          </div>
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "slip" | "crosscheck")}
          className="w-full"
        >
          <TabsList className="grid grid-cols-2 w-full rounded-xl bg-gray-100 p-1 print:hidden">
            <TabsTrigger value="slip" className="rounded-lg text-xs font-semibold gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              Slip Gaji
            </TabsTrigger>
            <TabsTrigger value="crosscheck" className="rounded-lg text-xs font-semibold gap-1.5">
              <ListChecks className="h-3.5 w-3.5" />
              Detail Potongan &amp; Pinjaman
            </TabsTrigger>
          </TabsList>

          {/* ── TAB 1: SLIP GAJI ── */}
          <TabsContent value="slip" className="space-y-4 pt-2" id="slip-print">
            {/* Pendapatan */}
            <div className="bg-gray-50 rounded-2xl p-4 space-y-1">
              <p className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2">Pendapatan</p>
              <Row label={`Gaji Pokok (${gaji.hariKerja ? gaji.hariKerja : countWorkingDays(new Date(gaji.periodeMulai), new Date(gaji.periodeSelesai))} hari)`} value={fmt(gaji.gajiPokok)} />
              {gaji.tunjanganJabatan > 0 && <Row label="Tunjangan Jabatan" value={fmt(gaji.tunjanganJabatan)} />}
              {gaji.tunjanganKeluarga > 0 && <Row label="Tunjangan Keluarga" value={fmt(gaji.tunjanganKeluarga)} />}
              {gaji.tunjanganMakan > 0 && <Row label="Tunjangan Makan" value={fmt(gaji.tunjanganMakan)} />}
              {gaji.tunjanganTransport > 0 && <Row label="Tunjangan Transport" value={fmt(gaji.tunjanganTransport)} />}
              {gaji.tunjanganKehadiran > 0 && <Row label="Premi Hadir" value={fmt(gaji.tunjanganKehadiran)} />}
              {gaji.tunjanganShift > 0 && <Row label="Tunjangan Shift" value={fmt(gaji.tunjanganShift)} />}
              {gaji.uangMakanLembur > 0 && <Row label="Tunjangan Makan Lembur" value={fmt(gaji.uangMakanLembur)} />}
              {gaji.tunjangan > (gaji.tunjanganJabatan||0) + (gaji.tunjanganKeluarga||0) + (gaji.tunjanganMakan||0) + (gaji.tunjanganTransport||0) + (gaji.tunjanganKehadiran||0) + (gaji.tunjanganShift||0) + (gaji.uangMakanLembur||0) &&
                <Row label="Tunjangan Lainnya" value={fmt(gaji.tunjangan - ((gaji.tunjanganJabatan||0) + (gaji.tunjanganKeluarga||0) + (gaji.tunjanganMakan||0) + (gaji.tunjanganTransport||0) + (gaji.tunjanganKehadiran||0) + (gaji.tunjanganShift||0) + (gaji.uangMakanLembur||0)))} />
              }
              {gaji.totalJamLembur > 0 && (
                <Row label={`Lembur (${gaji.totalJamLembur} jam)`} value={fmt(gaji.upahLembur || 0)} />
              )}
              <Separator className="my-2" />
              <Row label="Total Pendapatan" value={fmt(totalPendapatan)} bold />
            </div>

            {/* Potongan */}
            <div className="bg-red-50/50 rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-black text-red-500 uppercase tracking-wider">Potongan</p>
                {totalPotongan > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("crosscheck")}
                    className="text-[11px] font-semibold text-blue-600 hover:underline print:hidden"
                  >
                    Lihat rincian crosscheck →
                  </button>
                )}
              </div>
              {(gaji.potongan || 0) > 0 && <Row label="Potongan Lain" value={fmt(gaji.potongan)} color="text-red-600" />}
              {gaji.pajak > 0 && <Row label="Pajak PPh21" value={fmt(gaji.pajak)} color="text-red-600" />}
              {gaji.potonganPinjaman > 0 && <Row label="Cicilan Pinjaman" value={fmt(gaji.potonganPinjaman)} color="text-red-600" />}
              {gaji.potonganKasbon > 0 && <Row label="Pelunasan Kasbon" value={fmt(gaji.potonganKasbon)} color="text-red-600" />}
              {gaji.potonganDpGaji > 0 && <Row label="DP Gaji" value={fmt(gaji.potonganDpGaji)} color="text-red-600" />}
              {totalPotongan === 0 && <p className="text-sm text-gray-400 italic">Tidak ada potongan</p>}
              <Separator className="my-2" />
              <Row label="Total Potongan" value={fmt(totalPotongan)} bold color="text-red-600" />
            </div>

            {/* Gaji Bersih */}
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5">
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-xs font-black text-emerald-600 uppercase tracking-wider">Gaji Bersih Diterima</p>
                  <p className="text-2xl font-black text-emerald-700 mt-1">{fmt(gaji.total)}</p>
                </div>
                <div className="w-14 h-14 bg-emerald-100 rounded-2xl flex items-center justify-center">
                  <User className="h-7 w-7 text-emerald-600" />
                </div>
              </div>
            </div>

            {/* Sisa Pinjaman Info */}
            {(() => {
              const activeLoans = gaji.karyawan?.pinjaman?.filter((p: any) => p.status === "ACTIVE") || [];
              if (activeLoans.length === 0 || !(gaji.potonganPinjaman > 0)) return null;
              const totalSisa = activeLoans.reduce((sum: number, p: any) => sum + Number(p.sisaPinjaman || 0), 0);
              const sisaAfter = gaji.status === "DRAFT"
                ? totalSisa - (gaji.potonganPinjaman || 0)
                : totalSisa;
              return (
                <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-2.5 flex justify-between items-center">
                  <p className="text-xs text-orange-700 italic">Sisa Pinjaman setelah potongan bulan ini</p>
                  <p className="text-sm font-bold text-orange-700">{fmt(Math.max(0, sisaAfter))}</p>
                </div>
              );
            })()}

            <p className="text-center text-xs text-gray-400">
              Digenerate pada {format(new Date(gaji.createdAt), "dd MMMM yyyy HH:mm", { locale: id })}
            </p>
            <DialogFooter>
              <Button onClick={handleDownloadPdf} disabled={isPrinting} className="w-full">
                {isPrinting ? "Menyiapkan PDF..." : "Cetak Slip PDF"}
              </Button>
            </DialogFooter>
          </TabsContent>

          {/* ── TAB 2: DETAIL CROSSCHECK POTONGAN & PINJAMAN (READ-ONLY) ── */}
          <TabsContent value="crosscheck" className="space-y-4 pt-2 print:hidden">
            {isLoadingDetail ? (
              <div className="flex flex-col items-center justify-center py-12 text-gray-500 gap-2">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                <p className="text-xs">Memuat rincian potongan &amp; pinjaman...</p>
              </div>
            ) : detailError ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                {detailError}
              </div>
            ) : deductionData ? (
              <>
                {/* Banner Status Posting & Jurnal GL */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <BookOpen className="h-4 w-4 text-slate-500" />
                      <span>Status Jurnal &amp; Crosscheck (Read-Only)</span>
                    </div>
                    <Badge
                      variant="outline"
                      className={
                        deductionData.gaji.status === "PUBLISHED"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : deductionData.gaji.status === "POSTED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-orange-50 text-orange-700 border-orange-200"
                      }
                    >
                      {deductionData.gaji.status}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      Jurnal GL:{" "}
                      {deductionData.ledger ? (
                        <strong className="text-emerald-700">
                          {deductionData.ledger.ledgerNumber} ({fmtDate(deductionData.ledger.transactionDate)})
                        </strong>
                      ) : (
                        <strong className="text-amber-700">Belum di-posting ke GL</strong>
                      )}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {deductionData.pinjaman.selisih === 0 && deductionData.kasbon.selisih === 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 font-semibold">
                          <CheckCircle2 className="h-3 w-3" /> Cocok 100%
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 font-semibold">
                          <AlertTriangle className="h-3 w-3" /> Ada Selisih
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1. Rincian Cicilan Pinjaman Periode Ini */}
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/30 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-indigo-600" />
                      <p className="text-xs font-black text-indigo-900 uppercase tracking-wider">
                        Rincian Cicilan Pinjaman ({deductionData.pinjaman.items.length})
                      </p>
                    </div>
                    <span className="text-xs font-bold text-indigo-700">
                      Slip: {fmt(deductionData.pinjaman.slipAmount)}
                    </span>
                  </div>

                  {deductionData.pinjaman.items.length === 0 ? (
                    <p className="text-xs text-gray-500 italic py-1">
                      {deductionData.pinjaman.slipAmount > 0
                        ? "Tidak ditemukan rincian cicilan terbayar di periode ini (kemungkinan potongan manual atau belum di-posting)."
                        : "Tidak ada potongan pinjaman pada periode ini."}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {deductionData.pinjaman.items.map((item: any) => (
                        <div
                          key={item.detailId}
                          className="rounded-xl bg-white border border-indigo-100 p-3 flex items-start justify-between gap-3"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-gray-900 truncate">
                                {item.keterangan}
                              </span>
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-indigo-200 text-indigo-700 bg-indigo-50">
                                Bln {item.bulanKe}/{item.tenor}
                              </Badge>
                              <Badge
                                variant="outline"
                                className={
                                  item.statusDetail === "PAID"
                                    ? "text-[10px] px-1.5 py-0 border-emerald-200 text-emerald-700 bg-emerald-50"
                                    : "text-[10px] px-1.5 py-0 border-amber-200 text-amber-700 bg-amber-50"
                                }
                              >
                                {item.statusDetail}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-gray-500">
                              Pinjam {fmtDate(item.tanggalPinjam)} ({fmt(item.jumlahPinjaman)}) · Jatuh tempo {fmtDate(item.tanggalJatuhTempo, "MMM yyyy")}
                            </p>
                            <p className="text-[11px] text-gray-500">
                              {item.tanggalBayar ? `Bayar: ${fmtDate(item.tanggalBayar)}` : "Belum dibayar"} · Sisa sekarang:{" "}
                              <strong className={item.sisaPinjaman <= 0 ? "text-emerald-700" : "text-gray-800"}>
                                {item.sisaPinjaman <= 0 ? "LUNAS" : fmt(item.sisaPinjaman)}
                              </strong>
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xs font-bold text-red-600">-{fmt(item.jumlahBayar)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-indigo-100 text-xs">
                    <span className="text-gray-600 font-medium">Total Rincian Cicilan</span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">{fmt(deductionData.pinjaman.matchedAmount)}</span>
                      {deductionData.pinjaman.selisih !== 0 && (
                        <Badge className="bg-amber-100 text-amber-800 border-none text-[10px]">
                          Selisih {fmt(deductionData.pinjaman.selisih)}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Rincian Potongan Kasbon Periode Ini */}
                <div className="rounded-2xl border border-rose-100 bg-rose-50/30 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Banknote className="h-4 w-4 text-rose-600" />
                      <p className="text-xs font-black text-rose-900 uppercase tracking-wider">
                        Rincian Pelunasan Kasbon ({deductionData.kasbon.items.length})
                      </p>
                    </div>
                    <span className="text-xs font-bold text-rose-700">
                      Slip: {fmt(deductionData.kasbon.slipAmount)}
                    </span>
                  </div>

                  {deductionData.kasbon.items.length === 0 ? (
                    <p className="text-xs text-gray-500 italic py-1">
                      {deductionData.kasbon.slipAmount > 0
                        ? "Tidak ditemukan rincian kasbon di periode ini (kemungkinan potongan manual)."
                        : "Tidak ada potongan kasbon pada periode ini."}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {deductionData.kasbon.items.map((kb: any) => (
                        <div
                          key={kb.id}
                          className="rounded-xl bg-white border border-rose-100 px-3 py-2 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-gray-900 truncate">
                                {kb.keperluan || "Kasbon Sementara"}
                              </span>
                              <Badge
                                variant="outline"
                                className={
                                  kb.status === "SETTLED"
                                    ? "text-[10px] px-1.5 py-0 border-emerald-200 text-emerald-700 bg-emerald-50"
                                    : "text-[10px] px-1.5 py-0 border-amber-200 text-amber-700 bg-amber-50"
                                }
                              >
                                {kb.status}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-gray-500">
                              Tgl {fmtDate(kb.tanggal)} · Bln Potong {fmtDate(kb.bulanPotong, "MMM yyyy")}
                              {kb.tanggalPenyelesaian ? ` · Lunas ${fmtDate(kb.tanggalPenyelesaian)}` : ""}
                            </p>
                          </div>
                          <span className="text-xs font-bold text-red-600 shrink-0">-{fmt(kb.jumlah)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 border-t border-rose-100 text-xs">
                    <span className="text-gray-600 font-medium">Total Rincian Kasbon</span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900">{fmt(deductionData.kasbon.matchedAmount)}</span>
                      {deductionData.kasbon.selisih !== 0 && (
                        <Badge className="bg-amber-100 text-amber-800 border-none text-[10px]">
                          Selisih {fmt(deductionData.kasbon.selisih)}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Potongan Lainnya (jika ada) */}
                {(deductionData.gaji.potonganDpGaji > 0 || deductionData.gaji.pajak > 0 || deductionData.gaji.potongan > 0) && (
                  <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3.5 space-y-1">
                    <p className="text-[11px] font-black text-gray-500 uppercase tracking-wider mb-1">Potongan Lainnya</p>
                    {deductionData.gaji.potonganDpGaji > 0 && <Row label="DP Gaji" value={fmt(deductionData.gaji.potonganDpGaji)} color="text-red-600" />}
                    {deductionData.gaji.pajak > 0 && <Row label="Pajak PPh21" value={fmt(deductionData.gaji.pajak)} color="text-red-600" />}
                    {deductionData.gaji.potongan > 0 && <Row label="Potongan Lain-lain" value={fmt(deductionData.gaji.potongan)} color="text-red-600" />}
                  </div>
                )}

                {/* 4. Posisi Pinjaman & Kasbon Aktif Saat Ini (untuk Crosscheck Saldo Berjalan) */}
                <div className="rounded-2xl border border-orange-200 bg-orange-50/40 p-4 space-y-2.5">
                  <p className="text-xs font-black text-orange-900 uppercase tracking-wider">
                    Posisi Pinjaman &amp; Kasbon Aktif Saat Ini
                  </p>
                  {deductionData.pinjaman.activeLoans.length === 0 ? (
                    <p className="text-xs text-gray-500 italic">Tidak ada pinjaman aktif saat ini.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {deductionData.pinjaman.activeLoans.map((l: any) => (
                        <div key={l.id} className="rounded-xl bg-white border border-orange-100 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate">{l.keterangan}</p>
                            <p className="text-[11px] text-gray-500">
                              Terbayar {l.paidCount}/{l.tenor} bln · Angsuran {fmt(l.angsuranBulanan)}/bln
                              {l.nextDueDate ? ` · Berikutnya ${fmtDate(l.nextDueDate, "MMM yyyy")}` : ""}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[10px] text-gray-400">Sisa</p>
                            <p className="font-bold text-orange-700">{fmt(l.sisaPinjaman)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {deductionData.kasbon.openKasbons.length > 0 && (
                    <div className="pt-2 border-t border-orange-200/70 space-y-1">
                      <p className="text-[11px] font-bold text-orange-800">
                        Kasbon Terbuka (Menunggu Potong Gaji Berikutnya): {deductionData.kasbon.openKasbons.length}
                      </p>
                      {deductionData.kasbon.openKasbons.map((k: any) => (
                        <div key={k.id} className="flex justify-between text-[11px] text-gray-700">
                          <span className="truncate">
                            {fmtDate(k.tanggal)} · {k.keperluan} (potong {fmtDate(k.bulanPotong, "MMM yyyy")})
                          </span>
                          <span className="font-semibold text-orange-700 shrink-0 ml-2">{fmt(k.jumlah)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default PayrollSlipDialog;
