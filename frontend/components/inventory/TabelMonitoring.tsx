"use client";

import React, { useState } from "react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import PaginationComponent from "@/components/ui/paginationNew";
import InventoryFilterBar from "./InventoryFilterBar";
import StockDetailSheet from "./StockDetailSheet";
import { PaginationMeta } from "@/types/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    RefreshCw,
    AlertTriangle,
    CheckCircle,
    XCircle,
    Package,
    WarehouseIcon,
    ArrowUpRight,
    ArrowDownRight,
    Smartphone,
    Eye,
    DollarSign,
    ChevronRight,
    Activity,
    Printer,
    Loader2,
    FileCheck,
    ArrowRight,
    Layers,
    Boxes,
    TrendingUp,
    History,
} from "lucide-react";
import StockBalancePdf from "./StockBalancePdf";
import StockOpnamePdf from "./StockOpnamePdf";
import { toast } from "sonner";
import TopUsageWidget from "./TopUsageWidget";
import TopValueWidget from "./TopValueWidget";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { StockMonitoringItem } from "@/types/inventoryType";
import type { StockOpnameExportGroup } from "@/lib/action/inventory/inventoryAction";

interface TabelMonitoringProps {
    data: StockMonitoringItem[];
    loading: boolean;
    searchTerm: string;
    setSearchTerm: (value: string) => void;
    warehouseFilter: string;
    setWarehouseFilter: (value: string) => void;
    statusFilter: string;
    setStatusFilter: (value: string) => void;
    warehouses: { id: string; name: string; isMain: boolean; isWip: boolean }[];
    lastUpdated: Date;
    viewMode: 'desktop' | 'mobile';
    onViewModeChange: (mode: 'desktop' | 'mobile') => void;
    onRefresh: () => void;
    stats: {
        total: number;
        critical: number;
        warning: number;
        safe: number;
        inactive: number;
    };
    pagination?: PaginationMeta | null;
    onPageChange?: (page: number) => void;
    startDate?: string;
    setStartDate?: (date: string) => void;
    endDate?: string;
    setEndDate?: (date: string) => void;
    period?: string;
    setPeriod?: (value: string) => void;
    role: string;
    totalInventoryValue?: number;
    onFetchAllData: () => Promise<StockMonitoringItem[]>;
    onFetchStockOpnameData?: () => Promise<StockOpnameExportGroup[]>;
}

const TONE_STYLES: Record<
    string,
    { iconBg: string; iconText: string; bar: string; valueText: string }
> = {
    purple: {
        iconBg: "bg-purple-50 dark:bg-purple-950/40",
        iconText: "text-purple-600 dark:text-purple-400",
        bar: "bg-purple-500",
        valueText: "text-purple-700 dark:text-purple-400",
    },
    blue: {
        iconBg: "bg-blue-50 dark:bg-blue-950/40",
        iconText: "text-blue-600 dark:text-blue-400",
        bar: "bg-blue-500",
        valueText: "text-slate-900 dark:text-white",
    },
    emerald: {
        iconBg: "bg-emerald-50 dark:bg-emerald-950/40",
        iconText: "text-emerald-600 dark:text-emerald-400",
        bar: "bg-emerald-500",
        valueText: "text-emerald-700 dark:text-emerald-400",
    },
    amber: {
        iconBg: "bg-amber-50 dark:bg-amber-950/40",
        iconText: "text-amber-600 dark:text-amber-400",
        bar: "bg-amber-500",
        valueText: "text-amber-700 dark:text-amber-400",
    },
    rose: {
        iconBg: "bg-rose-50 dark:bg-rose-950/40",
        iconText: "text-rose-600 dark:text-rose-400",
        bar: "bg-rose-500",
        valueText: "text-rose-700 dark:text-rose-400",
    },
    slate: {
        iconBg: "bg-slate-100 dark:bg-slate-800",
        iconText: "text-slate-500 dark:text-slate-400",
        bar: "bg-slate-400",
        valueText: "text-slate-600 dark:text-slate-300",
    },
};

const STATUS_LABEL: Record<string, string> = {
    SAFE: "Aman",
    WARNING: "Menipis",
    CRITICAL: "Kritis",
};

export default function TabelMonitoring({
    data = [],
    loading,
    searchTerm,
    setSearchTerm,
    warehouseFilter,
    setWarehouseFilter,
    statusFilter,
    setStatusFilter,
    warehouses = [],
    lastUpdated,
    viewMode,
    onViewModeChange,
    onRefresh,
    stats,
    pagination,
    onPageChange,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    period,
    setPeriod,
    role,
    totalInventoryValue,
    onFetchAllData,
    onFetchStockOpnameData,
}: TabelMonitoringProps) {
    const [selectedItem, setSelectedItem] = useState<StockMonitoringItem | null>(null);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
    const [isGeneratingSoPdf, setIsGeneratingSoPdf] = useState(false);

    const canViewFinancials = role === "admin" || role === "super_admin";
    const displayTotalValue =
        totalInventoryValue ??
        data.reduce((acc, item) => acc + (Number(item.inventoryValue) || 0), 0);

    const periodLabel = period
        ? format(new Date(`${period}-01T00:00:00`), "MMMM yyyy", { locale: idLocale })
        : format(new Date(), "MMMM yyyy", { locale: idLocale });

    const handlePrintReport = async () => {
        if (isGeneratingPdf) return;
        setIsGeneratingPdf(true);
        try {
            toast.info("Mengambil semua data untuk laporan...", { duration: 2000 });
            const allData = await onFetchAllData();

            if (!allData || allData.length === 0) {
                toast.error("Tidak ada data untuk dicetak");
                setIsGeneratingPdf(false);
                return;
            }

            toast.info("Membuat PDF...", { duration: 2000 });

            const reportData = allData.map((item) => ({
                id: item.id,
                productId: item.productId,
                warehouseId: item.warehouseId,
                warehouseName: item.warehouse || "",
                stockAwal: Number(item.stockAwal || 0),
                stockIn: Number(item.stockIn || 0),
                stockOut: Number(item.stockOut || 0),
                stockAkhir: Number(item.stockAkhir || 0),
                bookedStock: Number(item.bookedStock || 0),
                availableStock: Number(item.availableStock || 0),
                onPR: Number(item.onPR || 0),
                inventoryValue: Number(item.inventoryValue || 0),
                product: {
                    name: item.name,
                    code: item.code,
                },
                storageUnit: item.storageUnit,
            }));

            import("@react-pdf/renderer")
                .then(async (mod) => {
                    const { pdf } = mod;
                    const blob = await pdf(
                        <StockBalancePdf
                            data={reportData}
                            warehouseName={
                                warehouseFilter
                                    ? warehouses.find((w) => w.id === warehouseFilter)?.name ||
                                      "All Warehouses"
                                    : "All Warehouses"
                            }
                            period={period || format(new Date(), "MMMM yyyy", { locale: idLocale })}
                            companyInfo={{
                                name: "PT. Your Company Name",
                                address: "Jl. Company Address, Jakarta",
                            }}
                            warehouses={warehouses}
                        />
                    ).toBlob();

                    const url = URL.createObjectURL(blob);
                    window.open(url, "_blank");
                    setIsGeneratingPdf(false);
                    toast.success("Laporan berhasil dibuat");
                })
                .catch((err) => {
                    console.error("PDF Module Error:", err);
                    toast.error("Gagal memuat modul PDF");
                    setIsGeneratingPdf(false);
                });
        } catch (error) {
            console.error("PDF Generation Error:", error);
            toast.error("Gagal membuat laporan PDF");
            setIsGeneratingPdf(false);
        }
    };

    const handlePrintStockOpname = async () => {
        if (!onFetchStockOpnameData) return;
        if (isGeneratingSoPdf) return;
        setIsGeneratingSoPdf(true);
        try {
            toast.info("Mengambil data stock opname...", { duration: 2000 });
            const soData = await onFetchStockOpnameData();

            if (!soData || soData.length === 0) {
                toast.error("Tidak ada data stock opname untuk dicetak");
                setIsGeneratingSoPdf(false);
                return;
            }

            toast.info("Membuat PDF Stock Opname...", { duration: 2000 });

            import("@react-pdf/renderer")
                .then(async (mod) => {
                    const { pdf } = mod;
                    const blob = await pdf(
                        <StockOpnamePdf
                            data={soData}
                            period={period || format(new Date(), "MMMM yyyy", { locale: idLocale })}
                            warehouses={warehouses}
                        />
                    ).toBlob();

                    const url = URL.createObjectURL(blob);
                    window.open(url, "_blank");
                    setIsGeneratingSoPdf(false);
                    toast.success("Laporan Stock Opname berhasil dibuat");
                })
                .catch((err) => {
                    console.error("Stock Opname PDF Module Error:", err);
                    toast.error("Gagal memuat modul PDF");
                    setIsGeneratingSoPdf(false);
                });
        } catch (error) {
            console.error("Stock Opname PDF Error:", error);
            toast.error("Gagal membuat laporan stock opname");
            setIsGeneratingSoPdf(false);
        }
    };

    const handleViewDetail = (item: StockMonitoringItem) => {
        setSelectedItem(item);
        setIsSheetOpen(true);
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0,
        }).format(amount);

    const formatCompactCurrency = (amount: number) => {
        const abs = Math.abs(amount);
        if (abs >= 1_000_000_000) {
            return `Rp ${(abs / 1_000_000_000).toLocaleString("id-ID", {
                maximumFractionDigits: 2,
            })} M`;
        }
        if (abs >= 1_000_000) {
            return `Rp ${(abs / 1_000_000).toLocaleString("id-ID", {
                maximumFractionDigits: 1,
            })} Jt`;
        }
        return formatCurrency(amount);
    };

    const formatNumber = (num: number) =>
        new Intl.NumberFormat("id-ID", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2,
        }).format(num);

    const displayValue = (num: number) => (num === 0 ? "—" : formatNumber(num));

    const getStatusIcon = (status: string, isActive: boolean) => {
        if (!isActive) return <XCircle className="w-3 h-3" />;
        switch (status) {
            case "CRITICAL":
                return <AlertTriangle className="w-3 h-3" />;
            case "WARNING":
                return <AlertCircleIcon />;
            default:
                return <CheckCircle className="w-3 h-3" />;
        }
    };

    const getStatusStyles = (status: string, isActive: boolean) => {
        if (!isActive)
            return {
                bg: "bg-slate-100/80 dark:bg-slate-800/50",
                text: "text-slate-500 dark:text-slate-400",
                border: "border-slate-200 dark:border-slate-700",
                icon: <XCircle className="w-3 h-3" />,
            };
        switch (status) {
            case "CRITICAL":
                return {
                    bg: "bg-rose-50/80 dark:bg-rose-900/20",
                    text: "text-rose-600 dark:text-rose-400",
                    border: "border-rose-100 dark:border-rose-900/50",
                    icon: <AlertTriangle className="w-3 h-3" />,
                };
            case "WARNING":
                return {
                    bg: "bg-amber-50/80 dark:bg-amber-900/20",
                    text: "text-amber-600 dark:text-amber-400",
                    border: "border-amber-100 dark:border-amber-900/50",
                    icon: <AlertTriangle className="w-3 h-3" />,
                };
            default:
                return {
                    bg: "bg-emerald-50/80 dark:bg-emerald-900/20",
                    text: "text-emerald-600 dark:text-emerald-400",
                    border: "border-emerald-100 dark:border-emerald-900/50",
                    icon: <CheckCircle className="w-3 h-3" />,
                };
        }
    };

    const getWarehouseStyles = (warehouse: string) => {
        const colors = [
            "bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300 border-blue-200 dark:border-blue-800",
            "bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300 border-purple-200 dark:border-purple-800",
            "bg-pink-50 text-pink-700 dark:bg-pink-900/20 dark:text-pink-300 border-pink-200 dark:border-pink-800",
            "bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300 border-orange-200 dark:border-orange-800",
            "bg-teal-50 text-teal-700 dark:bg-teal-900/20 dark:text-teal-300 border-teal-200 dark:border-teal-800",
            "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/20 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
        ];

        let hash = 0;
        for (let i = 0; i < warehouse.length; i++) {
            hash = warehouse.charCodeAt(i) + ((hash << 5) - hash);
        }
        return colors[Math.abs(hash) % colors.length];
    };

    const statCards = [
        ...(canViewFinancials
            ? [
                  {
                      label: "Total Valuasi",
                      value: formatCompactCurrency(displayTotalValue),
                      fullValue: formatCurrency(displayTotalValue),
                      subtitle: `${stats.total.toLocaleString("id-ID")} SKU tercatat`,
                      icon: DollarSign,
                      tone: "purple",
                      pct: undefined as number | undefined,
                      wide: true,
                  },
              ]
            : []),
        {
            label: "Total Item",
            value: stats.total.toLocaleString("id-ID"),
            fullValue: `${stats.total} item`,
            subtitle: `${warehouses.length} lokasi gudang`,
            icon: Boxes,
            tone: "blue",
            pct: undefined as number | undefined,
            wide: false,
        },
        {
            label: "Stok Aman",
            value: stats.safe.toLocaleString("id-ID"),
            fullValue: `${stats.safe} item`,
            subtitle: "Di atas batas minimum",
            icon: CheckCircle,
            tone: "emerald",
            pct: stats.total ? Math.round((stats.safe / stats.total) * 100) : 0,
            wide: false,
        },
        {
            label: "Stok Menipis",
            value: stats.warning.toLocaleString("id-ID"),
            fullValue: `${stats.warning} item`,
            subtitle: "Perlu restock",
            icon: AlertTriangle,
            tone: "amber",
            pct: stats.total ? Math.round((stats.warning / stats.total) * 100) : 0,
            wide: false,
        },
        {
            label: "Stok Kritis",
            value: stats.critical.toLocaleString("id-ID"),
            fullValue: `${stats.critical} item`,
            subtitle: "Segera tindak lanjut",
            icon: AlertTriangle,
            tone: "rose",
            pct: stats.total ? Math.round((stats.critical / stats.total) * 100) : 0,
            wide: false,
        },
        {
            label: "Nonaktif",
            value: stats.inactive.toLocaleString("id-ID"),
            fullValue: `${stats.inactive} item`,
            subtitle: "Tidak dipakai",
            icon: XCircle,
            tone: "slate",
            pct: stats.total ? Math.round((stats.inactive / stats.total) * 100) : 0,
            wide: false,
        },
    ];

    const columnCount = canViewFinancials ? 8 : 7;

    /* --------------------------------- Icons --------------------------------- */
    function AlertCircleIcon() {
        return <AlertTriangle className="w-3 h-3" />;
    }

    /* ------------------------------ Mobile Card ------------------------------ */
    const MobileCardView = ({ item }: { item: StockMonitoringItem }) => {
        const statusStyles = getStatusStyles(item.status, item.isActive);
        return (
            <Drawer>
                <DrawerTrigger asChild>
                    <Card className="border border-slate-200/80 dark:border-slate-800 shadow-2xs bg-white dark:bg-slate-900 hover:shadow-md transition-shadow h-full cursor-pointer overflow-hidden rounded-xl">
                        <CardContent className="p-3 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                    <div
                                        className={cn(
                                            "h-8 w-8 shrink-0 rounded-lg border flex items-center justify-center",
                                            statusStyles.bg,
                                            statusStyles.border
                                        )}
                                    >
                                        <Package className="h-4 w-4" />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-semibold text-slate-900 dark:text-white text-xs leading-tight truncate">
                                            {item.name}
                                        </h3>
                                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                            <code className="text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 px-1.5 py-0.5 rounded">
                                                {item.code}
                                            </code>
                                            <span className="text-[10px] text-slate-400 truncate">
                                                {item.warehouse}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        "shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide border",
                                        statusStyles.bg,
                                        statusStyles.text,
                                        statusStyles.border
                                    )}
                                >
                                    {getStatusIcon(item.status, item.isActive)}
                                    {!item.isActive ? "Nonaktif" : STATUS_LABEL[item.status] || item.status}
                                </Badge>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div className="rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-2.5 py-1.5">
                                    <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                                        Stok Akhir
                                    </p>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                        {displayValue(item.stockAkhir)}{" "}
                                        <span className="text-[9px] font-medium text-slate-400">
                                            {item.storageUnit}
                                        </span>
                                    </p>
                                </div>
                                <div className="rounded-lg border border-emerald-200/70 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20 px-2.5 py-1.5">
                                    <p className="text-[9px] font-semibold uppercase tracking-wide text-emerald-500">
                                        Tersedia
                                    </p>
                                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                        {displayValue(item.availableStock)}{" "}
                                        <span className="text-[9px] font-medium text-emerald-500/70">
                                            {item.storageUnit}
                                        </span>
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 text-[10px]">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-600">
                                        <ArrowUpRight className="h-3 w-3" />
                                        {displayValue(item.stockIn)}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 font-semibold text-rose-500">
                                        <ArrowDownRight className="h-3 w-3" />
                                        {displayValue(item.stockOut)}
                                    </span>
                                </div>
                                {canViewFinancials && (
                                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                        {formatCompactCurrency(item.inventoryValue)}
                                    </span>
                                )}
                            </div>

                            <Button
                                variant="ghost"
                                size="sm"
                                className="w-full h-7 rounded-lg text-[10px] font-semibold text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                                onClick={(e) => {
                                    e.preventDefault();
                                    handleViewDetail(item);
                                }}
                            >
                                <Eye className="h-3 w-3 mr-1" />
                                Lihat Detail
                                <ChevronRight className="h-3 w-3 ml-0.5" />
                            </Button>
                        </CardContent>
                    </Card>
                </DrawerTrigger>
                <DrawerContent className="h-[85vh]">
                    <DrawerHeader className="border-b">
                        <DrawerTitle className="flex items-center gap-3">
                            <div className={cn("p-2 rounded-lg border", statusStyles.bg, statusStyles.border)}>
                                <Package className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                                <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                                    {item.name}
                                </p>
                                <DrawerDescription className="flex items-center gap-2 text-[11px]">
                                    <code>{item.code}</code>• {item.warehouse}
                                </DrawerDescription>
                            </div>
                        </DrawerTitle>
                    </DrawerHeader>
                    <div className="p-4 overflow-auto">
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { label: "Stok Awal", value: displayValue(item.stockAwal) },
                                { label: "Stok Akhir", value: displayValue(item.stockAkhir) },
                                { label: "Masuk", value: displayValue(item.stockIn) },
                                { label: "Keluar", value: displayValue(item.stockOut) },
                                { label: "Tersedia", value: displayValue(item.availableStock) },
                                { label: "On PO", value: displayValue(item.onPR) },
                                { label: "Alokasi", value: displayValue(item.bookedStock) },
                                {
                                    label: "Nilai",
                                    value: formatCompactCurrency(item.inventoryValue),
                                },
                            ].map((row) => (
                                <div
                                    key={row.label}
                                    className="rounded-lg border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-2.5"
                                >
                                    <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                                        {row.label}
                                    </p>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                                        {row.value}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </DrawerContent>
            </Drawer>
        );
    };

    /* -------------------------------- Skeletons ------------------------------- */
    const DesktopTableSkeleton = () => (
        <>
            {[...Array(8)].map((_, i) => (
                <TableRow key={i} className="border-b border-slate-100 dark:border-slate-800/70">
                    <TableCell className="px-3 py-2.5">
                        <div className="flex items-center gap-2.5">
                            <Skeleton className="h-8 w-8 rounded-lg" />
                            <div className="space-y-1.5">
                                <Skeleton className="h-3 w-40 rounded" />
                                <Skeleton className="h-2.5 w-28 rounded" />
                            </div>
                        </div>
                    </TableCell>
                    <TableCell>
                        <Skeleton className="h-4 w-20 rounded mx-auto" />
                    </TableCell>
                    <TableCell>
                        <Skeleton className="h-4 w-16 rounded mx-auto" />
                    </TableCell>
                    <TableCell>
                        <Skeleton className="h-4 w-16 rounded mx-auto" />
                    </TableCell>
                    <TableCell>
                        <Skeleton className="h-6 w-16 rounded mx-auto" />
                    </TableCell>
                    {canViewFinancials && (
                        <TableCell>
                            <Skeleton className="h-4 w-20 rounded ml-auto" />
                        </TableCell>
                    )}
                    <TableCell>
                        <Skeleton className="h-5 w-16 rounded-full mx-auto" />
                    </TableCell>
                    <TableCell>
                        <Skeleton className="h-7 w-7 rounded-lg mx-auto" />
                    </TableCell>
                </TableRow>
            ))}
        </>
    );

    const MobileSkeleton = () => (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[...Array(4)].map((_, i) => (
                <Card key={i} className="border border-slate-200/80 dark:border-slate-800 shadow-2xs rounded-xl">
                    <CardContent className="p-3 space-y-2.5">
                        <div className="flex items-center gap-2">
                            <Skeleton className="h-8 w-8 rounded-lg" />
                            <div className="space-y-1.5 flex-1">
                                <Skeleton className="h-3 w-32 rounded" />
                                <Skeleton className="h-2.5 w-20 rounded" />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <Skeleton className="h-12 rounded-lg" />
                            <Skeleton className="h-12 rounded-lg" />
                        </div>
                        <Skeleton className="h-7 w-full rounded-lg" />
                    </CardContent>
                </Card>
            ))}
        </div>
    );

    return (
        <div className="w-full min-w-0 space-y-3 font-sans text-slate-900 dark:text-slate-50 antialiased">
            {/* ============================ HEADER BAR ============================ */}
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-8 w-1 bg-blue-600 rounded-full shrink-0" />
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                                Inventory Monitoring
                            </h1>
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                Live
                            </span>
                            {pagination && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800">
                                    {pagination.totalCount.toLocaleString("id-ID")} SKU
                                </span>
                            )}
                        </div>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {periodLabel} • {warehouses.length} gudang • Pemantauan stok real-time
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                    <div className="hidden sm:flex items-center gap-1.5 px-2 h-8 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        <History className="h-3 w-3" />
                        Sync {format(lastUpdated, "HH:mm")}
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handlePrintReport}
                        disabled={isGeneratingPdf}
                        className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold border-slate-200 dark:border-slate-700"
                    >
                        {isGeneratingPdf ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                            <Printer className="h-3.5 w-3.5" />
                        )}
                        {isGeneratingPdf ? "Membuat..." : "Laporan"}
                    </Button>

                    {(role === "admin" || role === "super_admin") && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handlePrintStockOpname}
                            disabled={isGeneratingSoPdf || !onFetchStockOpnameData}
                            className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold border-slate-200 dark:border-slate-700"
                        >
                            {isGeneratingSoPdf ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <FileCheck className="h-3.5 w-3.5" />
                            )}
                            {isGeneratingSoPdf ? "Membuat..." : "Stock Opname"}
                        </Button>
                    )}

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={onRefresh}
                        disabled={loading}
                        className="h-8 gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold border-slate-200 dark:border-slate-700"
                    >
                        <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                        Refresh
                    </Button>
                </div>
            </div>

            {/* ============================= KPI STRIP ============================ */}
            <div
                className={cn(
                    "grid grid-cols-2 sm:grid-cols-3 gap-2.5",
                    canViewFinancials ? "lg:grid-cols-6" : "lg:grid-cols-5"
                )}
            >
                {statCards.map((stat) => {
                    const tone = TONE_STYLES[stat.tone] || TONE_STYLES.slate;
                    const Icon = stat.icon;
                    return (
                        <div
                            key={stat.label}
                            className="group relative overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 sm:p-3 shadow-2xs hover:shadow-md transition-shadow"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 truncate">
                                        {stat.label}
                                    </p>
                                    <p
                                        className={cn(
                                            "mt-0.5 font-bold tabular-nums tracking-tight",
                                            tone.valueText,
                                            stat.wide ? "text-sm sm:text-base" : "text-lg sm:text-xl"
                                        )}
                                        title={stat.fullValue}
                                    >
                                        {stat.value}
                                    </p>
                                </div>
                                <div
                                    className={cn(
                                        "shrink-0 p-1.5 rounded-lg transition-transform group-hover:scale-105",
                                        tone.iconBg,
                                        tone.iconText
                                    )}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                </div>
                            </div>

                            <div className="mt-1 flex items-center justify-between gap-2">
                                <p className="text-[9px] sm:text-[10px] text-slate-400 truncate">
                                    {stat.subtitle}
                                </p>
                                {stat.pct !== undefined && (
                                    <span className={cn("text-[9px] font-semibold tabular-nums", tone.iconText)}>
                                        {stat.pct}%
                                    </span>
                                )}
                            </div>

                            {stat.pct !== undefined && (
                                <div className="mt-1.5 h-1 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                    <div
                                        className={cn("h-full rounded-full transition-all", tone.bar)}
                                        style={{ width: `${Math.max(stat.pct, 2)}%` }}
                                    />
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* =========================== TOP WIDGETS ============================ */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                <TopUsageWidget
                    period={period || format(new Date(), "yyyy-MM")}
                    warehouseId={warehouseFilter}
                    warehouseName={
                        warehouseFilter
                            ? warehouses.find((w) => w.id === warehouseFilter)?.name
                            : "All Warehouses"
                    }
                />
                <TopValueWidget
                    period={period || format(new Date(), "yyyy-MM")}
                    warehouseId={warehouseFilter}
                    warehouseName={
                        warehouseFilter
                            ? warehouses.find((w) => w.id === warehouseFilter)?.name
                            : "All Warehouses"
                    }
                />
            </div>

            {/* ============================= FILTERS ============================== */}
            <InventoryFilterBar
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                startDate={startDate}
                setStartDate={setStartDate}
                endDate={endDate}
                setEndDate={setEndDate}
                period={period}
                setPeriod={setPeriod}
                warehouseFilter={warehouseFilter}
                setWarehouseFilter={setWarehouseFilter}
                warehouses={warehouses}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                viewMode={viewMode}
                onViewModeChange={onViewModeChange}
                lastUpdated={lastUpdated}
                onRefresh={onRefresh}
                loading={loading}
            />

            {/* ========================== CARD / MOBILE VIEW ===================== */}
            <div className={viewMode === "mobile" ? "block" : "lg:hidden"}>
                <Card className="border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden bg-white dark:bg-slate-900 rounded-xl">
                    <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                Daftar Stok
                            </h2>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                                Menampilkan {data.length} dari {stats.total} SKU
                            </p>
                        </div>
                        <Badge
                            variant="outline"
                            className="shrink-0 gap-1 text-[10px] rounded-full border-slate-200 dark:border-slate-700"
                        >
                            <Smartphone className="w-3 h-3" />
                            Card View
                        </Badge>
                    </div>
                    <CardContent className="p-2">
                        {loading ? (
                            <MobileSkeleton />
                        ) : data.length === 0 ? (
                            <div className="text-center py-10 px-4">
                                <div className="mx-auto w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center mb-3">
                                    <Package className="h-6 w-6 text-slate-400" />
                                </div>
                                <h3 className="font-semibold text-sm text-slate-900 dark:text-white mb-1">
                                    Tidak ada item ditemukan
                                </h3>
                                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                                    Coba ubah kata kunci pencarian atau filter untuk melihat data lainnya.
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {data.map((item) => (
                                    <MobileCardView key={item.id} item={item} />
                                ))}
                            </div>
                        )}
                    </CardContent>
                    {pagination && (
                        <div className="px-2 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                            <PaginationComponent
                                currentPage={pagination.currentPage}
                                totalPages={pagination.totalPages}
                                onPageChange={onPageChange || (() => {})}
                            />
                        </div>
                    )}
                </Card>
            </div>

            {/* ============================ DESKTOP TABLE ========================= */}
            <div className={viewMode === "mobile" ? "hidden" : "hidden lg:block"}>
                <Card className="border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-hidden bg-white dark:bg-slate-900 rounded-xl">
                    <div className="px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
                                <Activity className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                    Daftar Stok per SKU
                                </h2>
                                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    Menampilkan {data.length} dari {stats.total} SKU • {warehouses.length} lokasi
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <Badge
                                variant="outline"
                                className="hidden sm:inline-flex text-[10px] rounded-full border-slate-200 dark:border-slate-700"
                            >
                                <Layers className="w-3 h-3 mr-1" />
                                {periodLabel}
                            </Badge>
                            <Badge
                                variant="outline"
                                className="inline-flex items-center gap-1 text-[10px] rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border-emerald-200/60 dark:border-emerald-800"
                            >
                                <TrendingUp className="w-3 h-3" />
                                Real-time
                            </Badge>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <Table className="w-full min-w-[860px] xl:min-w-0">
                            <TableHeader className="bg-slate-50/80 dark:bg-slate-800/60 sticky top-0 z-10">
                                <TableRow className="hover:bg-transparent border-b border-slate-200/80 dark:border-slate-800">
                                    <TableHead className="h-9 px-3 text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                        Produk / Material
                                    </TableHead>
                                    <TableHead
                                        className="h-9 px-2 w-[130px] text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                                        title="Stok awal periode → stok akhir periode"
                                    >
                                        Stok Awal → Akhir
                                    </TableHead>
                                    <TableHead
                                        className="h-9 px-2 w-[110px] text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                                        title="Total stok masuk / keluar pada periode ini"
                                    >
                                        Mutasi
                                    </TableHead>
                                    <TableHead
                                        className="h-9 px-2 w-[100px] text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                                        title="On Purchase Request / stok yang sudah dialokasikan"
                                    >
                                        PO / Alokasi
                                    </TableHead>
                                    <TableHead
                                        className="h-9 px-3 w-[110px] text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                                        title="Stok yang siap tersedia (available stock)"
                                    >
                                        Tersedia
                                    </TableHead>
                                    {canViewFinancials && (
                                        <TableHead className="h-9 px-3 w-[110px] text-right text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                            Nilai
                                        </TableHead>
                                    )}
                                    <TableHead className="h-9 px-2 w-[96px] text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                                        Status
                                    </TableHead>
                                    <TableHead className="h-9 w-9" />
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    <DesktopTableSkeleton />
                                ) : data.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={columnCount} className="py-12 text-center">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-center justify-center">
                                                    <Package className="h-6 w-6 text-slate-400" />
                                                </div>
                                                <div>
                                                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white mb-1">
                                                        Tidak ada item ditemukan
                                                    </h3>
                                                    <p className="text-[11px] text-slate-500 max-w-md">
                                                        Coba ubah kata kunci pencarian atau filter untuk melihat data lainnya.
                                                    </p>
                                                </div>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data.map((item) => {
                                        const statusStyles = getStatusStyles(item.status, item.isActive);
                                        const whStyles = getWarehouseStyles(item.warehouse);
                                        return (
                                            <TableRow
                                                key={item.id}
                                                className={cn(
                                                    "group border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors",
                                                    !item.isActive && "opacity-60"
                                                )}
                                            >
                                                {/* Product */}
                                                <TableCell className="px-3 py-2.5">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div
                                                            className={cn(
                                                                "h-8 w-8 shrink-0 rounded-lg flex items-center justify-center border",
                                                                statusStyles.bg,
                                                                statusStyles.border
                                                            )}
                                                        >
                                                            <Package className="h-4 w-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p
                                                                className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[280px]"
                                                                title={item.name}
                                                            >
                                                                {item.name}
                                                            </p>
                                                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                                <code className="text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded">
                                                                    {item.code}
                                                                </code>
                                                                <Badge
                                                                    variant="outline"
                                                                    className={cn(
                                                                        "inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0 h-4 rounded font-medium",
                                                                        whStyles
                                                                    )}
                                                                >
                                                                    <WarehouseIcon className="w-2.5 h-2.5" />
                                                                    {item.warehouse}
                                                                </Badge>
                                                                {item.category && (
                                                                    <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
                                                                        {item.category}
                                                                    </span>
                                                                )}
                                                                <span className="hidden xl:inline text-[9px] text-slate-400">
                                                                    • {format(new Date(item.updatedAt), "dd MMM yy HH:mm", { locale: idLocale })}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </TableCell>

                                                {/* Stock awal -> akhir */}
                                                <TableCell className="px-2 py-2.5">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <span className="text-[11px] text-slate-400 tabular-nums">
                                                            {displayValue(item.stockAwal)}
                                                        </span>
                                                        <ArrowRight className="h-3 w-3 text-slate-300 dark:text-slate-600 shrink-0" />
                                                        <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums">
                                                            {displayValue(item.stockAkhir)}
                                                        </span>
                                                        <span className="text-[9px] text-slate-400 font-medium">
                                                            {item.storageUnit}
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                {/* Mutasi in/out */}
                                                <TableCell className="px-2 py-2.5">
                                                    <div
                                                        className="flex items-center justify-center gap-2"
                                                        title={`Aktivitas terbaru — Just In: ${formatNumber(item.justIn)} • Just Out: ${formatNumber(item.justOut)}`}
                                                    >
                                                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                                            <ArrowUpRight className="h-3 w-3" />
                                                            {displayValue(item.stockIn)}
                                                        </span>
                                                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-500 dark:text-rose-400 tabular-nums">
                                                            <ArrowDownRight className="h-3 w-3" />
                                                            {displayValue(item.stockOut)}
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                {/* PO / Alokasi */}
                                                <TableCell className="px-2 py-2.5">
                                                    <div className="flex flex-col items-center justify-center gap-0.5 leading-tight">
                                                        <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                                                            {displayValue(item.onPR)}{" "}
                                                            <span className="text-[9px] font-medium text-slate-400">
                                                                PO
                                                            </span>
                                                        </span>
                                                        <span className="text-[10px] font-semibold text-orange-500 dark:text-orange-400 tabular-nums">
                                                            {displayValue(item.bookedStock)}{" "}
                                                            <span className="text-[9px] font-medium text-slate-400">
                                                                Alokasi
                                                            </span>
                                                        </span>
                                                    </div>
                                                </TableCell>

                                                {/* Tersedia */}
                                                <TableCell className="px-3 py-2.5 text-right">
                                                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/30 px-2 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                                        {displayValue(item.availableStock)}
                                                        <span className="text-[9px] font-medium text-emerald-500/70 dark:text-emerald-400/70">
                                                            {item.storageUnit}
                                                        </span>
                                                    </span>
                                                </TableCell>

                                                {/* Nilai */}
                                                {canViewFinancials && (
                                                    <TableCell className="px-3 py-2.5 text-right">
                                                        <span
                                                            className="text-[11px] font-bold text-slate-900 dark:text-white tabular-nums"
                                                            title={formatCurrency(item.inventoryValue)}
                                                        >
                                                            {formatCompactCurrency(item.inventoryValue)}
                                                        </span>
                                                    </TableCell>
                                                )}

                                                {/* Status */}
                                                <TableCell className="px-2 py-2.5 text-center">
                                                    <Badge
                                                        variant="outline"
                                                        className={cn(
                                                            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide border",
                                                            statusStyles.bg,
                                                            statusStyles.text,
                                                            statusStyles.border
                                                        )}
                                                    >
                                                        {statusStyles.icon}
                                                        {!item.isActive
                                                            ? "Nonaktif"
                                                            : STATUS_LABEL[item.status] || item.status}
                                                    </Badge>
                                                </TableCell>

                                                {/* Action */}
                                                <TableCell className="px-1 py-2.5 text-center">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => handleViewDetail(item)}
                                                        className="h-7 w-7 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                                                        title="Lihat detail"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {pagination && (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                Menampilkan{" "}
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    {data.length}
                                </span>{" "}
                                dari{" "}
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    {(pagination.totalCount ?? stats.total).toLocaleString("id-ID")}
                                </span>{" "}
                                SKU
                            </p>
                            <PaginationComponent
                                currentPage={pagination.currentPage}
                                totalPages={pagination.totalPages}
                                onPageChange={onPageChange || (() => {})}
                            />
                        </div>
                    )}
                </Card>
            </div>

            {/* Detail Sheet */}
            <StockDetailSheet
                isOpen={isSheetOpen}
                onClose={() => setIsSheetOpen(false)}
                item={selectedItem}
                period={period || format(new Date(), "yyyy-MM")}
                warehouseId={selectedItem?.warehouseId || warehouseFilter}
            />

            {/* Footer note */}
            <div className="text-center text-[10px] text-slate-400 dark:text-slate-500 pt-1">
                <p className="flex items-center justify-center gap-1.5">
                    <RefreshCw className="w-3 h-3" />
                    Data diperbarui otomatis setiap 5 menit • Refresh sistem terakhir{" "}
                    {format(lastUpdated, "dd MMM yyyy HH:mm:ss", { locale: idLocale })}
                </p>
            </div>
        </div>
    );
}
