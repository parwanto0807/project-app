"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DollarSign, Printer, Package, ArrowRight, Loader2 } from 'lucide-react';
import { getTopValue, TopValueItem } from '@/lib/action/inventory/inventoryAction';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { toast } from 'sonner';
import TopValuePdf from './TopValuePdf';
import { Badge } from '@/components/ui/badge';

interface TopValueWidgetProps {
  period: string;
  warehouseId?: string;
  warehouseName?: string;
}

function formatCompactCurrency(amount: number) {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    return `Rp ${(abs / 1_000_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  }
  if (abs >= 1_000_000) {
    return `Rp ${(abs / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} Jt`;
  }
  return `Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(amount)}`;
}

export default function TopValueWidget({ period, warehouseId, warehouseName = 'All Warehouses' }: TopValueWidgetProps) {
  const [top5, setTop5] = useState<TopValueItem[]>([]);
  const [top20, setTop20] = useState<TopValueItem[]>([]);
  const [loadingTop5, setLoadingTop5] = useState(true);
  const [loadingTop20, setLoadingTop20] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  useEffect(() => {
    const fetchTop5 = async () => {
      setLoadingTop5(true);
      const data = await getTopValue(period, 5, warehouseId);
      setTop5(data);
      setLoadingTop5(false);
    };
    fetchTop5();
  }, [period, warehouseId]);

  const fetchTop20 = async () => {
    if (top20.length > 0) return;
    setLoadingTop20(true);
    const data = await getTopValue(period, 20, warehouseId);
    setTop20(data);
    setLoadingTop20(false);
  };

  const handleDialogOpen = (open: boolean) => {
    setIsDialogOpen(open);
    if (open) {
      fetchTop20();
    }
  };

  const handlePrintPdf = async () => {
    if (isGeneratingPdf || top20.length === 0) return;
    setIsGeneratingPdf(true);
    try {
      toast.info("Membuat PDF...", { duration: 2000 });
      import('@react-pdf/renderer').then(async (mod) => {
        const { pdf } = mod;
        const displayPeriod = period ? format(new Date(period + '-01T00:00:00'), 'MMMM yyyy', { locale: idLocale }) : format(new Date(), 'MMMM yyyy', { locale: idLocale });
        const blob = await pdf(
          <TopValuePdf
            data={top20}
            period={displayPeriod}
            warehouseName={warehouseName}
          />
        ).toBlob();
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setIsGeneratingPdf(false);
        toast.success("PDF berhasil dibuat!");
      }).catch(err => {
        console.error("PDF Error:", err);
        setIsGeneratingPdf(false);
        toast.error("Gagal memuat modul PDF");
      });
    } catch (error) {
      console.error(error);
      setIsGeneratingPdf(false);
      toast.error("Gagal membuat PDF");
    }
  };

  if (loadingTop5) {
    return (
      <Card className="border border-slate-200/80 dark:border-slate-800 shadow-2xs bg-white dark:bg-slate-900 rounded-xl h-full">
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <DollarSign className="h-3.5 w-3.5" />
          </div>
          <div className="text-xs font-bold text-slate-900 dark:text-white">Top 5 Nilai Tertinggi</div>
        </div>
        <div className="flex items-center justify-center min-h-[160px]">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
        </div>
      </Card>
    );
  }

  if (top5.length === 0) {
    return (
      <Card className="border border-slate-200/80 dark:border-slate-800 shadow-2xs bg-white dark:bg-slate-900 rounded-xl h-full">
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <DollarSign className="h-3.5 w-3.5" />
          </div>
          <div className="text-xs font-bold text-slate-900 dark:text-white">Top 5 Nilai Tertinggi</div>
        </div>
        <CardContent className="p-4 flex flex-col items-center justify-center min-h-[160px] text-center">
          <Package className="w-8 h-8 text-slate-300 mb-2" />
          <p className="text-[11px] font-semibold text-slate-500">Belum Ada Data Nilai</p>
          <p className="text-[10px] text-slate-400">Tidak ada barang yang memiliki nilai di periode ini.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Dialog open={isDialogOpen} onOpenChange={handleDialogOpen}>
      <Card className="border border-emerald-100/80 dark:border-emerald-900/50 shadow-2xs bg-white dark:bg-slate-900 h-full relative overflow-hidden rounded-xl">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-emerald-100/70 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/20">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 rounded-lg bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 shrink-0">
              <DollarSign className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 dark:text-white text-xs truncate">Top 5 Nilai Tertinggi</h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">Valuasi persediaan terbesar</p>
            </div>
          </div>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 px-2 gap-1 text-[10px] font-semibold text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100/60 dark:text-emerald-400 dark:hover:bg-emerald-950/40 shrink-0">
              Top 20
              <ArrowRight className="w-3 h-3" />
            </Button>
          </DialogTrigger>
        </div>

        <CardContent className="p-2 space-y-1">
          {top5.map((item, index) => (
            <div key={item.id} className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-slate-50/70 dark:bg-slate-800/40">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex-shrink-0 h-5 w-5 rounded-md bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300 text-[10px] font-bold flex items-center justify-center">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">{item.productName}</p>
                  <p className="text-[9px] text-slate-400 truncate">{item.warehouseName}</p>
                </div>
              </div>
              <div className="flex-shrink-0 text-right">
                <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatCompactCurrency(item.inventoryValue)}
                </p>
                <p className="text-[9px] text-slate-400 uppercase">Stok: {item.stockAkhir} {item.unit}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <DialogContent className="sm:max-w-[1200px] w-[95vw] max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
            <div>
              <DialogTitle className="flex items-center gap-2 text-base">
                <DollarSign className="w-4 h-4 text-emerald-500" />
                Top 20 Nilai Bersih Tertinggi
              </DialogTitle>
              <DialogDescription className="text-xs">
                Daftar barang dengan nilai investasi/stok (Inventory Value) paling tinggi pada periode yang dipilih.
              </DialogDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrintPdf}
              disabled={isGeneratingPdf || loadingTop20}
              className="gap-1.5 h-8 text-xs border-emerald-200 text-emerald-600 hover:bg-emerald-50"
            >
              {isGeneratingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
              Print PDF
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-auto mt-3 border border-slate-200 dark:border-slate-800 rounded-lg">
          <Table>
            <TableHeader className="bg-slate-50 dark:bg-slate-800 sticky top-0 z-10">
              <TableRow>
                <TableHead className="w-16 text-center text-[11px]">Peringkat</TableHead>
                <TableHead className="text-[11px]">Kode</TableHead>
                <TableHead className="text-[11px]">Nama Barang</TableHead>
                <TableHead className="text-[11px]">Gudang</TableHead>
                <TableHead className="text-right text-[11px]">Sisa Stok</TableHead>
                <TableHead className="text-right text-[11px]">Nilai Bersih</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loadingTop20 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-500" />
                  </TableCell>
                </TableRow>
              ) : top20.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-xs text-slate-500">
                    Tidak ada data nilai stok.
                  </TableCell>
                </TableRow>
              ) : (
                top20.map((item, idx) => (
                  <TableRow key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <TableCell className="text-center">
                      <Badge variant={idx < 3 ? "default" : "secondary"} className={idx < 3 ? "bg-emerald-500" : ""}>
                        #{idx + 1}
                      </Badge>
                    </TableCell>
                    <TableCell><code className="text-[11px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{item.productCode}</code></TableCell>
                    <TableCell className="font-semibold text-xs">{item.productName}</TableCell>
                    <TableCell><span className="text-[11px] text-slate-500">{item.warehouseName}</span></TableCell>
                    <TableCell className="text-right">
                      <span className="font-medium text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                        {new Intl.NumberFormat('id-ID').format(item.stockAkhir)} {item.unit}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs tabular-nums">
                        {formatCompactCurrency(item.inventoryValue)}
                      </span>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
