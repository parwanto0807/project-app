"use client";

import { useState, Fragment, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
    FileText,
    Search,
    Filter,
    X,
    Calendar,
    Building,
    User,
    CheckCircle,
    AlertCircle,
    ThumbsUp,
    ThumbsDown,
    Clock,
    Eye,
    RefreshCw,
} from "lucide-react";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { PurchaseRequest, PurchaseRequestFilters, PaginationInfo } from "@/types/pr";
import SimplePurchaseRequestPdfDialog from "../pr/prPdfDialog";
import { PurchaseRequestSheet } from "./statusActions";
import { PurchaseRequestDetailSheet } from "../pr/detailSheetPr";
import { api, ensureFreshToken } from "@/lib/http";
import { toast } from "sonner";

interface PurchaseRequestTableProps {
    purchaseRequests: PurchaseRequest[];
    isLoading: boolean;
    isError: boolean;
    role: "admin" | "user";
    pagination: PaginationInfo;
    onDelete: (id: string) => void;
    isDeleting: boolean;
    onPageChange: (page: number) => void;
    onLimitChange: (limit: number) => void;
    onSearchChange: (search: string) => void;
    onStatusFilterChange: (status: PurchaseRequestFilters["status"]) => void;
    onProjectFilterChange: (projectId: string) => void;
    onDateFilterChange: (dateFrom?: Date, dateTo?: Date) => void;
    onClearFilters: () => void;
    onStatusUpdate: (
        id: string,
        status: PurchaseRequest["status"],
        catatan?: string,
        warehouseAllocations?: Record<string, any[]>
    ) => void;
    onRefresh?: () => void;
    currentSearch?: string;
    currentStatus?: PurchaseRequestFilters["status"];
    currentProjectId?: string;
    currentDateFrom?: Date;
    currentDateTo?: Date;
}

const prStatusConfig: Record<
    PurchaseRequest["status"],
    { label: string; className: string; dotColor: string; icon: typeof Clock }
> = {
    DRAFT: {
        label: "Draft",
        className:
            "bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
        dotColor: "bg-slate-400",
        icon: Clock,
    },
    REVISION_NEEDED: {
        label: "Revision",
        className:
            "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
        dotColor: "bg-amber-500",
        icon: AlertCircle,
    },
    SUBMITTED: {
        label: "Submitted",
        className:
            "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
        dotColor: "bg-blue-500",
        icon: CheckCircle,
    },
    APPROVED: {
        label: "Approved",
        className:
            "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
        dotColor: "bg-emerald-500",
        icon: ThumbsUp,
    },
    REJECTED: {
        label: "Rejected",
        className:
            "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
        dotColor: "bg-rose-500",
        icon: ThumbsDown,
    },
    COMPLETED: {
        label: "Completed",
        className:
            "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
        dotColor: "bg-purple-500",
        icon: CheckCircle,
    },
};

export const statusApproveLabels = {
    PENDING: "Menunggu Cair",
    DISBURSED: "Sudah Cair",
    SETTLED: "On LPP",
    REJECTED: "Ditolak",
    DEFAULT: "On Progress",
} as const;

const fncStatusConfig: Record<
    keyof typeof statusApproveLabels,
    { label: string; className: string; dotColor: string }
> = {
    PENDING: {
        label: "Menunggu Cair",
        className:
            "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
        dotColor: "bg-amber-500",
    },
    DISBURSED: {
        label: "Sudah Cair",
        className:
            "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
        dotColor: "bg-sky-500",
    },
    SETTLED: {
        label: "On LPP",
        className:
            "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
        dotColor: "bg-emerald-500",
    },
    REJECTED: {
        label: "Ditolak",
        className:
            "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
        dotColor: "bg-rose-500",
    },
    DEFAULT: {
        label: "On Progress",
        className:
            "bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
        dotColor: "bg-slate-400",
    },
};

const cleanNumber = (value: string | number | null | undefined): number => {
    if (value === null || value === undefined) return 0;
    if (typeof value === "number") return value;

    const asNum = Number(value);
    if (!isNaN(asNum)) return asNum;

    const strVal = String(value).trim();
    if (strVal.includes(",") && strVal.includes(".")) {
        if (strVal.lastIndexOf(",") > strVal.lastIndexOf(".")) {
            return Number(strVal.replace(/\./g, "").replace(",", ".")) || 0;
        }
    }
    if (strVal.includes(",") && !strVal.includes(".")) {
        return Number(strVal.replace(",", ".")) || 0;
    }
    return Number(strVal.replace(/[^\d.-]/g, "")) || 0;
};

const formatIDR = (amount: number) =>
    `Rp ${new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(amount || 0)}`;

const formatDateShort = (date: Date | string | null | undefined): string => {
    if (!date) return "-";
    try {
        const dateObj = typeof date === "string" ? new Date(date) : date;
        if (isNaN(dateObj.getTime())) return "-";
        return new Intl.DateTimeFormat("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        }).format(dateObj);
    } catch {
        return "-";
    }
};

const calculatePoAmount = (po: any): number => {
    if (po.status === "CANCELLED" || po.status === "REJECTED") return 0;
    if (po.lines && po.lines.length > 0) {
        return po.lines.reduce((lSum: number, line: any) => {
            const upActual = cleanNumber(line.unitPriceActual);
            const qActual = cleanNumber(line.qtyActual);
            const upEstimate = cleanNumber(line.unitPrice);
            const qEstimate = cleanNumber(line.quantity);
            return lSum + (upActual !== 0 ? upActual * qActual : upEstimate * qEstimate);
        }, 0);
    }
    return cleanNumber(po.totalAmount);
};

export function PurchaseRequestVerifyTable({
    purchaseRequests,
    isLoading,
    isError,
    role,
    pagination,
    onPageChange,
    onLimitChange,
    onSearchChange,
    onStatusFilterChange,
    onProjectFilterChange,
    onDateFilterChange,
    onClearFilters,
    onStatusUpdate,
    onRefresh,
    currentSearch = "",
    currentStatus,
    currentProjectId,
    currentDateFrom,
    currentDateTo,
}: PurchaseRequestTableProps) {
    const [searchInput, setSearchInput] = useState(currentSearch);
    const [showFilters, setShowFilters] = useState(false);
    const [localDateFrom, setLocalDateFrom] = useState<string>(
        currentDateFrom?.toISOString().split("T")[0] || ""
    );
    const [localDateTo, setLocalDateTo] = useState<string>(
        currentDateTo?.toISOString().split("T")[0] || ""
    );
    const [selectedPurchaseRequest, setSelectedPurchaseRequest] =
        useState<PurchaseRequest | null>(null);
    const [detailSheetOpen, setDetailSheetOpen] = useState(false);
    const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
    const [detailOpen, setDetailOpen] = useState(false);
    const [selectedPR, setSelectedPR] = useState<PurchaseRequest | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchInput !== currentSearch) {
                onSearchChange(searchInput);
            }
        }, 450);
        return () => clearTimeout(timer);
    }, [searchInput, currentSearch, onSearchChange]);

    useEffect(() => {
        setSearchInput(currentSearch);
    }, [currentSearch]);

    useEffect(() => {
        setLocalDateFrom(currentDateFrom?.toISOString().split("T")[0] || "");
    }, [currentDateFrom]);

    useEffect(() => {
        setLocalDateTo(currentDateTo?.toISOString().split("T")[0] || "");
    }, [currentDateTo]);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onSearchChange(searchInput);
    };

    const handleDateFilterApply = () => {
        const dateFrom = localDateFrom ? new Date(localDateFrom) : undefined;
        const dateTo = localDateTo ? new Date(localDateTo) : undefined;
        onDateFilterChange(dateFrom, dateTo);
    };

    const handleClearDateFilters = () => {
        setLocalDateFrom("");
        setLocalDateTo("");
        onDateFilterChange(undefined, undefined);
    };

    const handleStatusFilter = (value: string) => {
        onStatusFilterChange(
            value === "ALL" ? undefined : (value as PurchaseRequestFilters["status"])
        );
    };

    const handleClearAllFilters = () => {
        setSearchInput("");
        setLocalDateFrom("");
        setLocalDateTo("");
        setShowFilters(false);
        onClearFilters();
    };

    const handleViewDetail = (pr: PurchaseRequest) => {
        setSelectedPurchaseRequest(pr);
        setDetailSheetOpen(true);
    };

    const handleViewPdf = (pr: PurchaseRequest) => {
        setSelectedPurchaseRequest(pr);
        setPdfDialogOpen(true);
    };

    const handleStatusUpdate = useCallback(
        (
            id: string,
            status: PurchaseRequest["status"],
            catatan?: string,
            warehouseAllocations?: Record<string, any[]>
        ) => {
            onStatusUpdate(id, status, catatan, warehouseAllocations);
            setDetailSheetOpen(false);
        },
        [onStatusUpdate]
    );

    const handleDeleteItem = async (detailId: string) => {
        if (!selectedPurchaseRequest) return;

        const currentDetails = selectedPurchaseRequest.details || [];
        const updatedDetails = currentDetails.filter((d) => d.id !== detailId);

        const updatedPR = {
            ...selectedPurchaseRequest,
            details: updatedDetails,
        };

        setSelectedPurchaseRequest(updatedPR as PurchaseRequest);

        try {
            await ensureFreshToken();
            const payload = {
                projectId: selectedPurchaseRequest.projectId,
                spkId: selectedPurchaseRequest.spkId,
                keterangan: selectedPurchaseRequest.keterangan,
                details: updatedDetails.map((detail) => {
                    const detailPayload: any = {
                        id: detail.id,
                        productId: detail.productId,
                        jumlah: detail.jumlah,
                        satuan: detail.satuan,
                        estimasiHargaSatuan: detail.estimasiHargaSatuan,
                        catatanItem: detail.catatanItem,
                        sourceProduct: detail.sourceProduct,
                    };
                    if (detail.projectBudgetId) {
                        detailPayload.projectBudgetId = detail.projectBudgetId;
                    }
                    return detailPayload;
                }),
            };

            const response = await api.put(
                `/api/pr/updatePurchaseRequest/${selectedPurchaseRequest.id}`,
                payload
            );

            if (response.data.success) {
                toast.success("Item berhasil dihapus");
                onRefresh?.();
            } else {
                throw new Error("Gagal mengupdate PR");
            }
        } catch (error) {
            console.error("Error deleting item:", error);
            toast.error("Gagal menghapus item PR");
            onRefresh?.();
        }
    };

    const totalPages = Math.max(1, Math.ceil(pagination.totalCount / pagination.limit));

    const projects = useMemo(
        () =>
            Array.from(
                new Map(
                    purchaseRequests
                        .filter((pr) => pr.projectId && pr.project?.name)
                        .map((pr) => [
                            pr.projectId,
                            {
                                id: pr.projectId as string,
                                name: pr.project?.name || (pr.projectId as string),
                            },
                        ])
                ).values()
            ),
        [purchaseRequests]
    );

    const hasActiveExtraFilter =
        Boolean(currentSearch) ||
        Boolean(currentProjectId) ||
        Boolean(currentDateFrom) ||
        Boolean(currentDateTo) ||
        currentStatus !== "SUBMITTED";

    const generatePaginationNumbers = () => {
        const currentPage = pagination.page;
        if (totalPages <= 5) {
            return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        if (currentPage <= 3) {
            return [1, 2, 3, 4, "...", totalPages];
        }
        if (currentPage >= totalPages - 2) {
            return [1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        }
        return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
    };

    if (isError) {
        return (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-center text-xs text-rose-700 font-sans">
                Gagal memuat daftar Purchase Request.
            </div>
        );
    }

    const areaPrefix = role === "admin" ? "/admin-area" : "/pic-area";

    return (
        <div className="space-y-3 font-sans">
            {/* SLEEK COMPACT HEADER & INTEGRATED FILTER TOOLBAR (Matches Sales Order) */}
            <div className="flex flex-col gap-2.5 bg-white dark:bg-slate-900 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
                    {/* Left: Title & Subtitle */}
                    <div className="flex items-center justify-between xl:justify-start gap-2.5 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                            <div className="h-5 w-1 bg-blue-600 rounded-full shrink-0" />
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                                        Verifikasi Purchase Request
                                    </h1>
                                    <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800 shrink-0 tabular-nums">
                                        {pagination.totalCount.toLocaleString("id-ID")} PR
                                    </span>
                                </div>
                                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    Verifikasi Stok Gudang • Approval PR &amp; PO • Pengajuan Uang Muka Finance
                                </p>
                            </div>
                        </div>

                        {onRefresh && (
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={onRefresh}
                                disabled={isLoading}
                                className="xl:hidden h-7 w-7 rounded-lg border-slate-200 dark:border-slate-700 shrink-0"
                                title="Refresh Data"
                            >
                                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                            </Button>
                        )}
                    </div>

                    {/* Right: Integrated Compact Search & Filters */}
                    <div className="flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap items-stretch sm:items-center gap-1.5">
                        <form onSubmit={handleSearchSubmit} className="w-full sm:w-52 xl:w-56 relative">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                            <Input
                                placeholder="Cari No. PR, Proyek, Ket..."
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                className="h-8 pl-8 pr-7 text-xs rounded-lg border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 focus-visible:ring-1"
                            />
                            {searchInput && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchInput("");
                                        onSearchChange("");
                                    }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </form>

                        <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
                            <Select
                                value={currentStatus || "ALL"}
                                onValueChange={handleStatusFilter}
                            >
                                <SelectTrigger className="h-8 w-full sm:w-[130px] text-xs rounded-lg border-slate-200 dark:border-slate-700">
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL" className="text-xs">Semua Status</SelectItem>
                                    <SelectItem value="SUBMITTED" className="text-xs">Submitted</SelectItem>
                                    <SelectItem value="APPROVED" className="text-xs">Approved</SelectItem>
                                    <SelectItem value="COMPLETED" className="text-xs">Completed</SelectItem>
                                    <SelectItem value="REVISION_NEEDED" className="text-xs">Revision</SelectItem>
                                    <SelectItem value="REJECTED" className="text-xs">Rejected</SelectItem>
                                    <SelectItem value="DRAFT" className="text-xs">Draft</SelectItem>
                                </SelectContent>
                            </Select>

                            <Select
                                value={currentProjectId || "ALL"}
                                onValueChange={onProjectFilterChange}
                            >
                                <SelectTrigger className="h-8 w-full sm:w-[155px] text-xs rounded-lg border-slate-200 dark:border-slate-700">
                                    <SelectValue placeholder="Semua Proyek" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL" className="text-xs">Semua Proyek</SelectItem>
                                    {projects.map((project) => (
                                        <SelectItem key={project.id} value={project.id} className="text-xs">
                                            {project.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <Select
                                value={pagination.limit.toString()}
                                onValueChange={(value) => onLimitChange(Number(value))}
                            >
                                <SelectTrigger className="h-8 w-[68px] text-xs rounded-lg border-slate-200 dark:border-slate-700">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="50" className="text-xs">50</SelectItem>
                                    <SelectItem value="100" className="text-xs">100</SelectItem>
                                    <SelectItem value="200" className="text-xs">200</SelectItem>
                                    <SelectItem value="300" className="text-xs">300</SelectItem>
                                </SelectContent>
                            </Select>

                            <Button
                                variant={showFilters || currentDateFrom || currentDateTo ? "secondary" : "outline"}
                                size="sm"
                                onClick={() => setShowFilters((v) => !v)}
                                className="h-8 px-2.5 text-xs rounded-lg border-slate-200 dark:border-slate-700 gap-1 relative"
                                title="Filter Tanggal"
                            >
                                <Filter className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Tanggal</span>
                                {(currentDateFrom || currentDateTo) && (
                                    <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                                )}
                            </Button>

                            {hasActiveExtraFilter && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClearAllFilters}
                                    className="h-8 px-2 text-xs rounded-lg text-slate-500 hover:text-rose-600"
                                    title="Reset Filter ke Submitted"
                                >
                                    <X className="w-3.5 h-3.5 mr-1" />
                                    Reset
                                </Button>
                            )}

                            {onRefresh && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={onRefresh}
                                    disabled={isLoading}
                                    className="hidden xl:inline-flex h-8 w-8 p-0 rounded-lg border-slate-200 dark:border-slate-700"
                                    title="Refresh Data"
                                >
                                    <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                                </Button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Collapsible Compact Date Filters */}
                {showFilters && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex flex-col gap-1 flex-1 sm:max-w-[180px]">
                            <label className="text-[11px] font-medium text-slate-500">Dari Tanggal</label>
                            <Input
                                type="date"
                                value={localDateFrom}
                                onChange={(e) => setLocalDateFrom(e.target.value)}
                                className="h-8 text-xs rounded-lg"
                            />
                        </div>
                        <div className="flex flex-col gap-1 flex-1 sm:max-w-[180px]">
                            <label className="text-[11px] font-medium text-slate-500">Sampai Tanggal</label>
                            <Input
                                type="date"
                                value={localDateTo}
                                onChange={(e) => setLocalDateTo(e.target.value)}
                                className="h-8 text-xs rounded-lg"
                            />
                        </div>
                        <div className="flex items-center gap-1.5">
                            <Button size="sm" onClick={handleDateFilterApply} className="h-8 text-xs px-3 rounded-lg bg-blue-600 hover:bg-blue-700">
                                Terapkan
                            </Button>
                            <Button variant="outline" size="sm" onClick={handleClearDateFilters} className="h-8 text-xs px-3 rounded-lg">
                                Hapus Tanggal
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* MAIN TABLE CONTAINER (Matches Sales Order) */}
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden">
                {/* Desktop View (Compact 100% Zoom Laptop Fit - 7 Balanced Columns) */}
                <div className="hidden lg:block">
                    <Table>
                        <TableHeader className="bg-slate-50/90 dark:bg-slate-800/60">
                            <TableRow className="border-b border-slate-200/80 dark:border-slate-800">
                                <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[175px]">
                                    PR &amp; Dokumen
                                </TableHead>
                                <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 min-w-[200px]">
                                    Proyek &amp; Pemohon
                                </TableHead>
                                <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right w-[165px]">
                                    Nilai PR
                                </TableHead>
                                <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right w-[115px]">
                                    Acc Finance
                                </TableHead>
                                <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right w-[125px]">
                                    Realisasi LPP
                                </TableHead>
                                <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[115px]">
                                    Status
                                </TableHead>
                                <TableHead className="h-9 py-2 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-right w-[148px]">
                                    Aksi
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                Array.from({ length: 6 }).map((_, index) => (
                                    <TableRow key={`skeleton-${index}`} className="border-b border-slate-100 dark:border-slate-800/70">
                                        <TableCell className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-32 mb-1.5" /><Skeleton className="h-3 w-24" /></TableCell>
                                        <TableCell className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-44 mb-1.5" /><Skeleton className="h-3 w-36" /></TableCell>
                                        <TableCell className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-24 ml-auto mb-1" /><Skeleton className="h-2.5 w-20 ml-auto" /></TableCell>
                                        <TableCell className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-20 ml-auto" /></TableCell>
                                        <TableCell className="py-2.5 px-2.5"><Skeleton className="h-3.5 w-20 ml-auto" /></TableCell>
                                        <TableCell className="py-2.5 px-2.5"><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                                        <TableCell className="py-2.5 px-2.5"><Skeleton className="h-7 w-28 ml-auto rounded-md" /></TableCell>
                                    </TableRow>
                                ))
                            ) : purchaseRequests.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="text-center py-10">
                                        <div className="flex flex-col items-center justify-center text-slate-400">
                                            <FileText className="h-9 w-9 mb-2 text-slate-300 dark:text-slate-600" />
                                            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                                                Tidak ada Purchase Request ditemukan
                                            </p>
                                            <p className="text-xs text-slate-400 mt-0.5">
                                                {currentStatus
                                                    ? `Tidak ada data dengan status "${prStatusConfig[currentStatus]?.label || currentStatus}"`
                                                    : "Coba sesuaikan pencarian atau filter"}
                                            </p>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                purchaseRequests.map((pr) => {
                                    const totalAmount =
                                        pr.details?.reduce(
                                            (sum, detail) => sum + cleanNumber(detail.estimasiTotalHarga),
                                            0
                                        ) ?? 0;

                                    const ownPoTotal =
                                        pr.purchaseOrders?.reduce((sum, po) => sum + calculatePoAmount(po), 0) ?? 0;
                                    const childPoTotal =
                                        pr.childPrs?.reduce((sum, child) => {
                                            const poSum =
                                                (child as any).purchaseOrders?.reduce(
                                                    (s: number, po: any) => s + calculatePoAmount(po),
                                                    0
                                                ) ?? 0;
                                            return sum + poSum;
                                        }, 0) ?? 0;
                                    const totalPO = ownPoTotal + childPoTotal;

                                    const totalPrSpk =
                                        pr.childPrs?.reduce((sum, child) => {
                                            const childTotal =
                                                (child as any).details?.reduce(
                                                    (s: number, d: any) => s + cleanNumber(d.estimasiTotalHarga),
                                                    0
                                                ) ?? 0;
                                            return sum + childTotal;
                                        }, 0) ?? 0;

                                    const ownSourceSummaries = pr.details?.reduce((acc, detail) => {
                                        if (detail.sourceProduct) {
                                            acc[detail.sourceProduct] =
                                                (acc[detail.sourceProduct] || 0) +
                                                cleanNumber(detail.estimasiTotalHarga);
                                        }
                                        return acc;
                                    }, {} as Record<string, number>);

                                    const totalDisbursed =
                                        pr.uangMuka?.reduce((sum, um) => sum + cleanNumber(um.jumlah), 0) ?? 0;
                                    const umPercent = totalAmount > 0 ? (totalDisbursed / totalAmount) * 100 : 0;

                                    const umBadgeClass =
                                        totalAmount <= 0
                                            ? "bg-slate-100 text-slate-600 border-slate-200"
                                            : umPercent >= 100
                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                : umPercent >= 75
                                                    ? "bg-green-50 text-green-700 border-green-200"
                                                    : umPercent >= 50
                                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                                        : umPercent > 0
                                                            ? "bg-blue-50 text-blue-700 border-blue-200"
                                                            : "bg-rose-50 text-rose-700 border-rose-200";

                                    const prStatusCfg = prStatusConfig[pr.status] || prStatusConfig.DRAFT;
                                    const fncKey = (pr.uangMuka?.[0]?.status as keyof typeof statusApproveLabels) || "DEFAULT";
                                    const fncCfg = fncStatusConfig[fncKey] || fncStatusConfig.DEFAULT;

                                    const realisasiLpp = pr.uangMuka?.[0]?.pertanggungjawaban?.[0]?.totalBiaya ?? 0;
                                    const sisaLpp = pr.uangMuka?.[0]?.pertanggungjawaban?.[0]?.sisaUangDikembalikan ?? 0;
                                    const lppCount = pr.uangMuka?.[0]?.pertanggungjawaban?.[0]?.details?.length ?? 0;

                                    return (
                                        <TableRow
                                            key={pr.id}
                                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors border-b border-slate-100 dark:border-slate-800/70"
                                        >
                                            {/* 1. PR & Dokumen */}
                                            <TableCell className="py-2 px-2.5 align-top">
                                                <div className="flex flex-col gap-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600 shrink-0" />
                                                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white tracking-tight">
                                                            {pr.nomorPr}
                                                        </span>
                                                    </div>
                                                    <div className="flex flex-wrap gap-1 pl-3">
                                                        {!pr.spkId ? (
                                                            <Fragment>
                                                                {pr.purchaseOrders && pr.purchaseOrders.length > 0 ? (
                                                                    pr.purchaseOrders.map((po) => (
                                                                        <Link
                                                                            key={po.id}
                                                                            href={`${areaPrefix}/logistic/purchasing/${po.id}`}
                                                                            className="inline-flex items-center rounded border border-orange-200/80 bg-orange-50 px-1.5 py-0 text-[10px] font-medium text-orange-700 hover:underline dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800"
                                                                        >
                                                                            PO: {po.poNumber}
                                                                        </Link>
                                                                    ))
                                                                ) : (
                                                                    <span className="inline-flex items-center rounded border border-slate-200 bg-slate-50 px-1.5 py-0 text-[10px] text-slate-400 dark:bg-slate-800 dark:border-slate-700">
                                                                        No PO
                                                                    </span>
                                                                )}
                                                                {pr.childPrs?.map((child) => (
                                                                    <Link
                                                                        key={child.id}
                                                                        href={`${areaPrefix}/logistic/pr?search=${encodeURIComponent(child.nomorPr)}&page=1`}
                                                                        className="inline-flex items-center rounded border border-indigo-200/80 bg-indigo-50 px-1.5 py-0 text-[10px] font-medium text-indigo-700 hover:underline dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800"
                                                                    >
                                                                        SPK-PR: {child.nomorPr}
                                                                    </Link>
                                                                ))}
                                                            </Fragment>
                                                        ) : (
                                                            <Fragment>
                                                                <Link
                                                                    href={`${areaPrefix}/logistic/spk?search=${encodeURIComponent(pr.spk?.spkNumber || pr.spkId || "")}&filter=all&page=1`}
                                                                    className="inline-flex items-center rounded border border-emerald-200/80 bg-emerald-50 px-1.5 py-0 text-[10px] font-medium text-emerald-700 hover:underline dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                                                                >
                                                                    SPK: {pr.spk?.spkNumber || pr.spkId}
                                                                </Link>
                                                                {pr.spk?.salesOrder?.soNumber && (
                                                                    <Link
                                                                        href={`${areaPrefix}/sales/salesOrder?search=${encodeURIComponent(pr.spk.salesOrder.soNumber)}`}
                                                                        className="inline-flex items-center rounded border border-purple-200/80 bg-purple-50 px-1.5 py-0 text-[10px] font-medium text-purple-700 hover:underline dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                                                                    >
                                                                        SO: {pr.spk.salesOrder.soNumber}
                                                                    </Link>
                                                                )}
                                                                {pr.parentPr && (
                                                                    <Link
                                                                        href={`${areaPrefix}/logistic/pr?search=${encodeURIComponent(pr.parentPr.nomorPr)}&page=1`}
                                                                        className="inline-flex items-center rounded border border-cyan-200/80 bg-cyan-50 px-1.5 py-0 text-[10px] font-medium text-cyan-700 hover:underline dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800"
                                                                    >
                                                                        UM: {pr.parentPr.nomorPr}
                                                                    </Link>
                                                                )}
                                                            </Fragment>
                                                        )}
                                                    </div>
                                                </div>
                                            </TableCell>

                                            {/* 2. Proyek & Pemohon */}
                                            <TableCell className="py-2 px-2.5 align-top whitespace-normal max-w-[280px]">
                                                <div className="space-y-1">
                                                    <div className="flex items-start gap-1.5">
                                                        <span
                                                            className={cn(
                                                                "inline-flex shrink-0 items-center rounded px-1.5 py-0 text-[9px] font-bold uppercase tracking-wide mt-0.5 border",
                                                                pr.projectId && pr.project?.name
                                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300"
                                                                    : "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300"
                                                            )}
                                                        >
                                                            {pr.projectId && pr.project?.name ? "PROYEK" : "UMUM"}
                                                        </span>
                                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug">
                                                            {pr.project?.name || "Purchase Request Umum"}
                                                        </p>
                                                    </div>
                                                    {pr.keterangan && (
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                                            {pr.keterangan}
                                                        </p>
                                                    )}
                                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                                                        <span className="inline-flex items-center gap-1">
                                                            <User className="h-3 w-3 text-slate-400" />
                                                            {pr.karyawan?.namaLengkap || "-"}
                                                        </span>
                                                        {pr.requestedBy?.namaLengkap && (
                                                            <span className="font-semibold text-amber-700 dark:text-amber-400 uppercase">
                                                                Req: {pr.requestedBy.namaLengkap}
                                                            </span>
                                                        )}
                                                        <span className="inline-flex items-center gap-1">
                                                            <Calendar className="h-3 w-3 text-slate-400" />
                                                            {formatDateShort(pr.tanggalPr)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </TableCell>

                                            {/* 3. Nilai PR & Breakdown */}
                                            <TableCell className="py-2 px-2.5 align-top text-right">
                                                <div className="space-y-0.5">
                                                    <div className="flex items-center justify-between gap-2 text-xs font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                                                        <span className="text-[10px] font-semibold text-slate-400">
                                                            {!pr.spkId ? "PR-UM" : "PR-SPK"}
                                                        </span>
                                                        <span>{formatIDR(totalAmount)}</span>
                                                    </div>
                                                    {pr.spkId &&
                                                        ownSourceSummaries &&
                                                        Object.entries(ownSourceSummaries).map(
                                                            ([source, amount]) =>
                                                                amount > 0 && (
                                                                    <div
                                                                        key={source}
                                                                        className="flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums"
                                                                    >
                                                                        <span className="truncate max-w-[78px] uppercase text-[9px]">
                                                                            {source === "PENGAMBILAN_STOK"
                                                                                ? "Stok"
                                                                                : source === "PEMBELIAN_BARANG"
                                                                                    ? "Beli"
                                                                                    : source === "OPERATIONAL"
                                                                                        ? "Ops"
                                                                                        : source.replace(/_/g, " ")}
                                                                        </span>
                                                                        <span>{formatIDR(amount)}</span>
                                                                    </div>
                                                                )
                                                        )}
                                                    {totalPO > 0 && (
                                                        <Link
                                                            href={`${areaPrefix}/logistic/purchasing?search=${encodeURIComponent(pr.nomorPr)}&page=1`}
                                                            className="flex items-center justify-between gap-1 text-[10px] font-semibold text-orange-600 hover:underline tabular-nums pt-0.5 border-t border-slate-100 dark:border-slate-800"
                                                        >
                                                            <span>PO</span>
                                                            <span>{formatIDR(totalPO)}</span>
                                                        </Link>
                                                    )}
                                                    {totalPrSpk > 0 && (
                                                        <Link
                                                            href={`${areaPrefix}/logistic/pr?search=${encodeURIComponent(pr.nomorPr)}&page=1`}
                                                            className="flex items-center justify-between gap-1 text-[10px] font-semibold text-indigo-600 hover:underline tabular-nums"
                                                        >
                                                            <span>PR-SPK</span>
                                                            <span>{formatIDR(totalPrSpk)}</span>
                                                        </Link>
                                                    )}
                                                </div>
                                            </TableCell>

                                            {/* 4. Acc Finance (%) */}
                                            <TableCell className="py-2 px-2.5 align-top text-right">
                                                <div className="space-y-1">
                                                    <p className="text-xs font-bold tabular-nums text-slate-800 dark:text-slate-100">
                                                        {totalDisbursed > 0 ? formatIDR(totalDisbursed) : <span className="text-slate-300 dark:text-slate-600">—</span>}
                                                    </p>
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center rounded-full border px-1.5 py-0 text-[10px] font-semibold tabular-nums",
                                                            umBadgeClass
                                                        )}
                                                    >
                                                        {umPercent.toFixed(0)}%
                                                    </span>
                                                </div>
                                            </TableCell>

                                            {/* 5. Realisasi & Sisa LPP */}
                                            <TableCell className="py-2 px-2.5 align-top text-right">
                                                {realisasiLpp > 0 || lppCount > 0 ? (
                                                    <div className="space-y-0.5">
                                                        <p className="text-xs font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                                                            {formatIDR(realisasiLpp)}
                                                        </p>
                                                        {sisaLpp > 0 && (
                                                            <p className="text-[10px] font-medium tabular-nums text-rose-600 dark:text-rose-400">
                                                                Sisa: {formatIDR(sisaLpp)}
                                                            </p>
                                                        )}
                                                        {lppCount > 0 && (
                                                            <p className="text-[10px] text-slate-400">
                                                                {lppCount} rincian LPP
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-[11px] text-slate-300 dark:text-slate-600">—</span>
                                                )}
                                            </TableCell>

                                            {/* 6. Status PR & FNC */}
                                            <TableCell className="py-2 px-2.5 align-top">
                                                <div className="flex flex-col gap-1 items-start">
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap",
                                                            prStatusCfg.className
                                                        )}
                                                    >
                                                        <span className={`h-1.5 w-1.5 rounded-full ${prStatusCfg.dotColor}`} />
                                                        {prStatusCfg.label}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium whitespace-nowrap",
                                                            fncCfg.className
                                                        )}
                                                    >
                                                        <span className={`h-1.5 w-1.5 rounded-full ${fncCfg.dotColor}`} />
                                                        {fncCfg.label}
                                                    </span>
                                                </div>
                                            </TableCell>

                                            {/* 7. Compact Inline Actions */}
                                            <TableCell className="py-2 px-2.5 align-top text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        size="sm"
                                                        onClick={() => handleViewDetail(pr)}
                                                        className="h-7 px-2.5 text-[11px] font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white shadow-none cursor-pointer gap-1"
                                                    >
                                                        <CheckCircle className="h-3 w-3" />
                                                        Verify
                                                    </Button>

                                                    <TooltipProvider>
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button
                                                                    variant="outline"
                                                                    size="icon"
                                                                    onClick={() => {
                                                                        setSelectedPR(pr);
                                                                        setDetailOpen(true);
                                                                    }}
                                                                    className="h-7 w-7 rounded-md border-slate-200 dark:border-slate-700 text-slate-600 hover:text-blue-600 cursor-pointer"
                                                                >
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent className="text-xs">Detail PR</TooltipContent>
                                                        </Tooltip>
                                                    </TooltipProvider>

                                                    <TooltipProvider>
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button
                                                                    variant="outline"
                                                                    size="icon"
                                                                    onClick={() => handleViewPdf(pr)}
                                                                    className="h-7 w-7 rounded-md border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                                                >
                                                                    <FileText className="h-3.5 w-3.5" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent className="text-xs">Preview PDF</TooltipContent>
                                                        </Tooltip>
                                                    </TooltipProvider>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>

                {/* Mobile & Tablet Compact Card View (Matches Sales Order) */}
                <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5">
                    {isLoading ? (
                        Array.from({ length: 4 }).map((_, index) => (
                            <div
                                key={`skeleton-mobile-${index}`}
                                className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 bg-white dark:bg-slate-900 space-y-2"
                            >
                                <Skeleton className="h-3.5 w-36" />
                                <Skeleton className="h-3 w-full" />
                                <Skeleton className="h-3 w-2/3" />
                            </div>
                        ))
                    ) : purchaseRequests.length === 0 ? (
                        <div className="col-span-full text-center py-8 text-slate-400">
                            <FileText className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                            <p className="text-sm font-medium text-slate-600">
                                Tidak ada Purchase Request ditemukan
                            </p>
                        </div>
                    ) : (
                        purchaseRequests.map((pr) => {
                            const totalAmount =
                                pr.details?.reduce(
                                    (sum, detail) => sum + cleanNumber(detail.estimasiTotalHarga),
                                    0
                                ) || 0;
                            const prStatusCfg = prStatusConfig[pr.status] || prStatusConfig.DRAFT;
                            const fncKey = (pr.uangMuka?.[0]?.status as keyof typeof statusApproveLabels) || "DEFAULT";
                            const fncCfg = fncStatusConfig[fncKey] || fncStatusConfig.DEFAULT;

                            return (
                                <div
                                    key={pr.id}
                                    className="border border-slate-200/80 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-3 flex flex-col gap-2 shadow-2xs"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />
                                                <span className="font-mono font-bold text-xs text-slate-900 dark:text-white truncate">
                                                    {pr.nomorPr}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-slate-500 pl-3.5">
                                                {formatDateShort(pr.tanggalPr)}
                                                {pr.spk?.spkNumber ? ` • ${pr.spk.spkNumber}` : " • PR Umum"}
                                            </p>
                                        </div>
                                        <div className="flex flex-col items-end gap-1 shrink-0">
                                            <span
                                                className={cn(
                                                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                                    prStatusCfg.className
                                                )}
                                            >
                                                <span className={`h-1.5 w-1.5 rounded-full ${prStatusCfg.dotColor}`} />
                                                {prStatusCfg.label}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-0.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-1">
                                            <Building className="inline h-3 w-3 mr-1 text-emerald-600" />
                                            {pr.project?.name || "Purchase Request Umum"}
                                        </p>
                                        <p className="text-[11px] text-slate-500 line-clamp-1">
                                            Admin: {pr.karyawan?.namaLengkap || "-"} • Req:{" "}
                                            <span className="font-semibold text-amber-700 uppercase">
                                                {pr.requestedBy?.namaLengkap || "-"}
                                            </span>
                                        </p>
                                    </div>

                                    <div className="flex items-center justify-between text-xs">
                                        <span
                                            className={cn(
                                                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                                fncCfg.className
                                            )}
                                        >
                                            FNC: {fncCfg.label}
                                        </span>
                                        <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                            {formatIDR(totalAmount)}
                                        </span>
                                    </div>

                                    <div className="mt-auto pt-2 flex items-center justify-end gap-1.5 border-t border-slate-100 dark:border-slate-800">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                setSelectedPR(pr);
                                                setDetailOpen(true);
                                            }}
                                            className="h-7 px-2 text-[11px] rounded-md"
                                        >
                                            <Eye className="h-3 w-3 mr-1" />
                                            Detail
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleViewPdf(pr)}
                                            className="h-7 px-2 text-[11px] rounded-md text-rose-600"
                                        >
                                            <FileText className="h-3 w-3 mr-1" />
                                            PDF
                                        </Button>
                                        <Button
                                            size="sm"
                                            onClick={() => handleViewDetail(pr)}
                                            className="h-7 px-2.5 text-[11px] font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white"
                                        >
                                            <CheckCircle className="h-3 w-3 mr-1" />
                                            Verify
                                        </Button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* COMPACT FOOTER PAGINATION BAR (Matches Sales Order) */}
            {!isLoading && pagination.totalCount > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 px-3.5 py-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                    <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Menampilkan{" "}
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {(pagination.page - 1) * pagination.limit + 1}–
                            {Math.min(pagination.page * pagination.limit, pagination.totalCount)}
                        </span>{" "}
                        dari{" "}
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {pagination.totalCount}
                        </span>{" "}
                        Purchase Request
                        {currentStatus && (
                            <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-[10px] font-semibold">
                                Filter: {prStatusConfig[currentStatus]?.label || currentStatus}
                            </span>
                        )}
                    </div>

                    {totalPages > 1 && (
                        <div className="flex items-center gap-1">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onPageChange(pagination.page - 1)}
                                disabled={pagination.page <= 1}
                                className="h-7 px-2.5 text-xs rounded-md"
                            >
                                Prev
                            </Button>
                            {generatePaginationNumbers().map((pageNum, index) =>
                                pageNum === "..." ? (
                                    <span key={`ellipsis-${index}`} className="px-1.5 text-xs text-slate-400">
                                        ...
                                    </span>
                                ) : (
                                    <Button
                                        key={pageNum}
                                        variant={pagination.page === pageNum ? "default" : "outline"}
                                        size="sm"
                                        onClick={() => onPageChange(pageNum as number)}
                                        className="w-7 h-7 p-0 text-xs rounded-md"
                                    >
                                        {pageNum}
                                    </Button>
                                )
                            )}
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onPageChange(pagination.page + 1)}
                                disabled={pagination.page >= totalPages}
                                className="h-7 px-2.5 text-xs rounded-md"
                            >
                                Next
                            </Button>
                        </div>
                    )}
                </div>
            )}

            <PurchaseRequestSheet
                detailSheetOpen={detailSheetOpen}
                setDetailSheetOpen={setDetailSheetOpen}
                selectedPurchaseRequest={selectedPurchaseRequest}
                onStatusUpdate={handleStatusUpdate}
                onDeleteItem={handleDeleteItem}
            />

            <SimplePurchaseRequestPdfDialog
                purchaseRequest={selectedPurchaseRequest}
                open={pdfDialogOpen}
                onOpenChange={setPdfDialogOpen}
            />
            <PurchaseRequestDetailSheet
                open={detailOpen}
                onOpenChange={setDetailOpen}
                data={selectedPR}
                onStatusUpdate={handleStatusUpdate}
            />
        </div>
    );
}
