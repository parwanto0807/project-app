"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    FileText,
    Building,
    User,
    Calendar,
    Package,
    AlertCircle,
    CheckCircle,
    ThumbsUp,
    ThumbsDown,
    X,
    ChevronDown,
    Info,
    Check,
    Trash2,
    Truck,
    Loader2,
    RefreshCw,
} from "lucide-react";
import { api, ensureFreshToken } from "@/lib/http";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { PurchaseRequest, PurchaseRequestDetail } from "@/types/pr";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { SupplyChainDialog } from "./supplyChainDialog";
import { cn } from "@/lib/utils";

enum SourceProductType {
    PEMBELIAN_BARANG = "PEMBELIAN_BARANG",
    PENGAMBILAN_STOK = "PENGAMBILAN_STOK",
    OPERATIONAL = "OPERATIONAL",
    JASA_PEMBELIAN = "JASA_PEMBELIAN",
    JASA_INTERNAL = "JASA_INTERNAL",
}

type WarehouseStockBreakdown = {
    warehouseId: string;
    warehouseName: string;
    stock: number;
    price: number;
    stockAkhir: number;
    bookedStock: number;
    availableStock: number;
    isWip: boolean;
};

type StockInfo = {
    available: number;
    breakdown: WarehouseStockBreakdown[];
};

type PurchaseRequestDetailWithRelations = PurchaseRequestDetail & {
    product?: {
        id: string;
        name: string;
        code?: string;
        description?: string | null;
        purchaseUnit?: string;
        storageUnit?: string;
        usageUnit?: string;
        conversionToStorage?: number;
        conversionToUsage?: number;
    } | null;
};

type PurchaseRequestStatus = PurchaseRequest["status"];

const normUnit = (u?: string | null) => (u || "").trim().toLowerCase();

/**
 * Konversi stok (yang tersimpan dalam storageUnit) ke satuan yang diminta pada PR detail (case-insensitive).
 */
function convertStorageToDetailUnit(
    qtyInStorage: number,
    detail: PurchaseRequestDetailWithRelations
): number {
    const product = detail.product;
    if (!product || !detail.satuan) return qtyInStorage;

    const reqU = normUnit(detail.satuan);
    const storageU = normUnit(product.storageUnit);
    const usageU = normUnit(product.usageUnit);
    const purchaseU = normUnit(product.purchaseUnit);

    if (reqU && reqU === usageU && reqU !== storageU) {
        const convUsage = Number(product.conversionToUsage) || 1;
        return qtyInStorage * convUsage;
    }
    if (reqU && reqU === purchaseU && reqU !== storageU) {
        const convStorage = Number(product.conversionToStorage) || 1;
        return convStorage > 0 ? qtyInStorage / convStorage : qtyInStorage;
    }
    return qtyInStorage;
}

/**
 * Konversi quantity yang diminta pada PR detail ke storageUnit (case-insensitive).
 */
function convertDetailUnitToStorage(
    qtyInDetailUnit: number,
    detail: PurchaseRequestDetailWithRelations
): number {
    const product = detail.product;
    if (!product || !detail.satuan) return qtyInDetailUnit;

    const reqU = normUnit(detail.satuan);
    const storageU = normUnit(product.storageUnit);
    const usageU = normUnit(product.usageUnit);
    const purchaseU = normUnit(product.purchaseUnit);

    if (reqU && reqU === usageU && reqU !== storageU) {
        const convUsage = Number(product.conversionToUsage) || 1;
        return convUsage > 0 ? qtyInDetailUnit / convUsage : qtyInDetailUnit;
    }
    if (reqU && reqU === purchaseU && reqU !== storageU) {
        const convStorage = Number(product.conversionToStorage) || 1;
        return qtyInDetailUnit * convStorage;
    }
    return qtyInDetailUnit;
}

const formatDateShort = (date: string | Date) => {
    try {
        return new Date(date).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    } catch {
        return "-";
    }
};

const formatIDR = (amount: number) =>
    `Rp ${new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(amount || 0)}`;

const getSourceProductLabel = (source: SourceProductType): string => {
    const sourceLabels: Record<SourceProductType, string> = {
        [SourceProductType.PEMBELIAN_BARANG]: "Pembelian Barang",
        [SourceProductType.PENGAMBILAN_STOK]: "Pengambilan Stok",
        [SourceProductType.OPERATIONAL]: "Operasional",
        [SourceProductType.JASA_PEMBELIAN]: "Jasa Pembelian",
        [SourceProductType.JASA_INTERNAL]: "Jasa Internal",
    };
    return sourceLabels[source] || source;
};

const statusBadgeMap: Record<
    PurchaseRequestStatus,
    { label: string; className: string; dotColor: string }
> = {
    DRAFT: {
        label: "Draft",
        className: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300",
        dotColor: "bg-slate-400",
    },
    SUBMITTED: {
        label: "Submitted",
        className: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300",
        dotColor: "bg-blue-500",
    },
    APPROVED: {
        label: "Approved",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300",
        dotColor: "bg-emerald-500",
    },
    REJECTED: {
        label: "Rejected",
        className: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300",
        dotColor: "bg-rose-500",
    },
    REVISION_NEEDED: {
        label: "Revision Needed",
        className: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300",
        dotColor: "bg-amber-500",
    },
    COMPLETED: {
        label: "Completed",
        className: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300",
        dotColor: "bg-purple-500",
    },
};

interface StatusActionsProps {
    currentStatus: PurchaseRequestStatus;
    onStatusUpdate: (
        status: PurchaseRequestStatus,
        catatan?: string,
        warehouseAllocations?: Record<string, any[]>
    ) => void;
    uangMukaStatus?: string | null;
    isLoadingStock?: boolean;
    hasStockError?: boolean;
}

function StatusActions({
    currentStatus,
    onStatusUpdate,
    uangMukaStatus,
    isLoadingStock = false,
    hasStockError = false,
}: StatusActionsProps) {
    const validTransitions: Record<PurchaseRequestStatus, PurchaseRequestStatus[]> = {
        DRAFT: ["SUBMITTED"],
        SUBMITTED: ["APPROVED", "REJECTED", "REVISION_NEEDED"],
        APPROVED: ["COMPLETED"],
        REJECTED: ["SUBMITTED"],
        REVISION_NEEDED: ["SUBMITTED"],
        COMPLETED: [],
    };

    const isButtonDisabled = (targetStatus: PurchaseRequestStatus) => {
        if (targetStatus === "COMPLETED" && uangMukaStatus === "PENDING") {
            return true;
        }
        if (targetStatus === "APPROVED" && (isLoadingStock || hasStockError)) {
            return true;
        }
        return !validTransitions[currentStatus]?.includes(targetStatus);
    };

    const statusConfig = {
        REVISION_NEEDED: {
            label: "Revision",
            icon: AlertCircle,
            className:
                "bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700",
        },
        SUBMITTED: {
            label: "Submit",
            icon: CheckCircle,
            className:
                "bg-blue-50 text-blue-700 border-blue-300 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-700",
        },
        APPROVED: {
            label: isLoadingStock ? "Cek Stok..." : "Approve",
            icon: isLoadingStock ? Loader2 : ThumbsUp,
            className:
                "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 hover:text-white dark:bg-emerald-600 dark:hover:bg-emerald-700",
        },
        REJECTED: {
            label: "Reject",
            icon: ThumbsDown,
            className:
                "bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-700",
        },
        COMPLETED: {
            label: "Complete",
            icon: CheckCircle,
            className:
                "bg-orange-600 text-white border-orange-600 hover:bg-orange-700 hover:text-white dark:bg-orange-600 dark:hover:bg-orange-700",
        },
    };

    return (
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            {Object.entries(statusConfig).map(([status, config]) => {
                const targetStatus = status as PurchaseRequestStatus;
                const IconComponent = config.icon;
                const isDisabled = isButtonDisabled(targetStatus);
                const isCompleteDisabledByUM =
                    targetStatus === "COMPLETED" && uangMukaStatus === "PENDING";

                const buttonElement = (
                    <Button
                        key={status}
                        onClick={() => onStatusUpdate(targetStatus)}
                        variant="outline"
                        size="sm"
                        disabled={isDisabled}
                        className={cn(
                            "h-8 px-3 text-xs font-semibold rounded-lg border transition-colors cursor-pointer gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed",
                            config.className
                        )}
                    >
                        <IconComponent
                            className={cn(
                                "h-3.5 w-3.5",
                                targetStatus === "APPROVED" && isLoadingStock && "animate-spin"
                            )}
                        />
                        <span>{config.label}</span>
                    </Button>
                );

                if (isCompleteDisabledByUM) {
                    return (
                        <TooltipProvider key={status}>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span>{buttonElement}</span>
                                </TooltipTrigger>
                                <TooltipContent className="text-xs max-w-xs">
                                    PR tidak dapat di-complete karena Uang Muka masih berstatus &quot;Menunggu Pencairan&quot;
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    );
                }

                return buttonElement;
            })}

            {currentStatus === "APPROVED" && (
                <Button
                    size="sm"
                    onClick={() => {
                        if (
                            window.confirm(
                                "Apakah Anda yakin ingin membatalkan approval? Stock yang sudah di-booking akan dikembalikan."
                            )
                        ) {
                            onStatusUpdate("SUBMITTED", "Approval dibatalkan");
                        }
                    }}
                    variant="outline"
                    className="h-8 px-3 text-xs font-semibold rounded-lg border border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 cursor-pointer gap-1.5"
                >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancel Approve</span>
                </Button>
            )}
        </div>
    );
}

interface PurchaseRequestSheetProps {
    detailSheetOpen: boolean;
    setDetailSheetOpen: (open: boolean) => void;
    selectedPurchaseRequest: PurchaseRequest | null;
    onStatusUpdate: (
        id: string,
        status: PurchaseRequestStatus,
        catatan?: string,
        warehouseAllocations?: Record<string, any[]>
    ) => void;
    onDeleteItem?: (detailId: string) => void;
}

export function PurchaseRequestSheet({
    detailSheetOpen,
    setDetailSheetOpen,
    selectedPurchaseRequest,
    onStatusUpdate,
    onDeleteItem,
}: PurchaseRequestSheetProps): React.ReactElement {
    const contentRef = useRef<HTMLDivElement>(null);

    const [stockData, setStockData] = useState<Record<string, StockInfo>>({});
    const [warehouseSelections, setWarehouseSelections] = useState<Record<string, string[]>>({});
    const [sourceProductChanges, setSourceProductChanges] = useState<
        Record<string, SourceProductType>
    >({});
    const [isLoadingStock, setIsLoadingStock] = useState(false);
    const [stockError, setStockError] = useState<string | null>(null);
    const [stockFetchNonce, setStockFetchNonce] = useState(0);

    // Fetch stock data cleanly when selectedPurchaseRequest changes or sheet opens
    const prId = selectedPurchaseRequest?.id;

    useEffect(() => {
        if (!detailSheetOpen || !selectedPurchaseRequest) {
            setStockData({});
            setWarehouseSelections({});
            setSourceProductChanges({});
            setStockError(null);
            setIsLoadingStock(false);
            return;
        }

        let cancelled = false;

        const fetchStockData = async () => {
            const details = selectedPurchaseRequest.details || [];
            const stockItems = details.filter(
                (d) =>
                    d.productId &&
                    (d.sourceProduct === SourceProductType.PENGAMBILAN_STOK ||
                        d.sourceProduct === SourceProductType.PEMBELIAN_BARANG)
            );

            // Reset stale state from previous PR immediately
            setStockData({});
            setWarehouseSelections({});
            setSourceProductChanges({});
            setStockError(null);

            if (stockItems.length === 0) {
                setIsLoadingStock(false);
                return;
            }

            setIsLoadingStock(true);

            try {
                // Pastikan token fresh sebelum memanggil endpoint stok berproteksi
                await ensureFreshToken();

                const newStockData: Record<string, StockInfo> = {};
                const failedItems: string[] = [];

                await Promise.all(
                    stockItems.map(async (detail) => {
                        if (!detail.productId || !detail.id) return;
                        try {
                            const response = await api.get("/api/inventory/latest-stock", {
                                params: { productId: detail.productId, detail: "true" },
                            });

                            if (response.data?.success) {
                                newStockData[detail.id] = {
                                    available: Number(response.data.data || 0),
                                    breakdown: Array.isArray(response.data.breakdown)
                                        ? response.data.breakdown
                                        : [],
                                };
                            } else {
                                failedItems.push(detail.product?.name || detail.productId);
                            }
                        } catch (error) {
                            console.error("Error fetching stock for item:", detail.productId, error);
                            failedItems.push(detail.product?.name || detail.productId);
                        }
                    })
                );

                if (cancelled) return;

                setStockData(newStockData);

                if (failedItems.length > 0) {
                    const errMsg = `Gagal memuat stok untuk ${failedItems.length} item (${failedItems.slice(0, 2).join(", ")}${failedItems.length > 2 ? ", ..." : ""}). Klik "Muat Ulang Stok".`;
                    setStockError(errMsg);
                    toast.error(errMsg, { duration: 5000 });
                }

                // Auto-select gudang yang VALID sesuai jenis PR & tersedia stok > 0
                const defaultSelections: Record<string, string[]> = {};
                const hasSpk = Boolean(selectedPurchaseRequest.spkId);

                details.forEach((detail) => {
                    if (
                        !detail.id ||
                        detail.sourceProduct !== SourceProductType.PENGAMBILAN_STOK
                    ) {
                        return;
                    }
                    const detailStock = newStockData[detail.id];
                    if (!detailStock?.breakdown?.length) return;

                    if (hasSpk) {
                        // PR SPK: hanya boleh pilih gudang WIP yang tersedia stok > 0
                        const wipWarehouse = detailStock.breakdown.find(
                            (wh) =>
                                (wh.isWip || wh.warehouseName?.toUpperCase().includes("WIP PROJECT")) &&
                                (wh.availableStock || 0) > 0
                        );
                        if (wipWarehouse) {
                            defaultSelections[detail.id] = [wipWarehouse.warehouseId];
                        }
                    } else {
                        // PR UMUM: JANGAN pilih gudang WIP (disabled!). Pilih gudang non-WIP yang ada stok > 0
                        const neededInStorage = convertDetailUnitToStorage(
                            Number(detail.jumlah) || 0,
                            detail as PurchaseRequestDetailWithRelations
                        );
                        const nonWipWithStock = detailStock.breakdown.filter(
                            (wh) => !wh.isWip && (wh.availableStock || 0) > 0
                        );
                        const sufficientWh = nonWipWithStock.find(
                            (wh) => (wh.availableStock || 0) >= neededInStorage
                        );
                        const chosen = sufficientWh || nonWipWithStock[0];
                        if (chosen) {
                            defaultSelections[detail.id] = [chosen.warehouseId];
                        }
                    }
                });

                setWarehouseSelections(defaultSelections);
            } catch (err) {
                if (!cancelled) {
                    console.error("Failed to fetch stock data:", err);
                    setStockError("Gagal memuat data stok gudang. Periksa koneksi atau muat ulang.");
                }
            } finally {
                if (!cancelled) {
                    setIsLoadingStock(false);
                }
            }
        };

        fetchStockData();

        return () => {
            cancelled = true;
        };
    }, [detailSheetOpen, prId, stockFetchNonce, selectedPurchaseRequest]);

    // Derived details with live price calculation
    const localDetails = useMemo<PurchaseRequestDetailWithRelations[]>(() => {
        if (!selectedPurchaseRequest?.details) return [];

        return selectedPurchaseRequest.details.map((rawDetail) => {
            const detail = rawDetail as PurchaseRequestDetailWithRelations;
            const detailId = detail.id || "";
            const selections = warehouseSelections[detailId];
            const detailStock = stockData[detailId];
            const effectiveSource = (sourceProductChanges[detailId] ||
                detail.sourceProduct) as SourceProductType;

            if (
                effectiveSource === SourceProductType.PENGAMBILAN_STOK &&
                selections &&
                selections.length > 0 &&
                detailStock
            ) {
                let remainingNeededStorage = convertDetailUnitToStorage(
                    Number(detail.jumlah) || 0,
                    detail
                );
                let totalCost = 0;
                let totalAllocatedStorage = 0;

                const sortedSelections = detailStock.breakdown.filter((wh) =>
                    selections.includes(wh.warehouseId)
                );

                for (const wh of sortedSelections) {
                    if (remainingNeededStorage <= 0) break;
                    const avail = Number(wh.availableStock ?? wh.stock ?? 0);
                    const takeQty = Math.min(remainingNeededStorage, avail);
                    if (takeQty > 0) {
                        totalCost += takeQty * (wh.price || 0);
                        totalAllocatedStorage += takeQty;
                        remainingNeededStorage -= takeQty;
                    }
                }

                if (totalAllocatedStorage > 0) {
                    const allocatedInDetailUnit = convertStorageToDetailUnit(
                        totalAllocatedStorage,
                        detail
                    );
                    const newUnitPrice =
                        allocatedInDetailUnit > 0 ? totalCost / allocatedInDetailUnit : 0;
                    return {
                        ...detail,
                        sourceProduct: effectiveSource,
                        estimasiHargaSatuan: newUnitPrice,
                        estimasiTotalHarga: totalCost,
                    };
                }
            }

            return {
                ...detail,
                sourceProduct: effectiveSource,
            };
        });
    }, [selectedPurchaseRequest, warehouseSelections, stockData, sourceProductChanges]);

    const { totalBiaya, totalHPP, grandTotal } = useMemo(() => {
        let biaya = 0;
        let hpp = 0;

        localDetails.forEach((detail) => {
            const subtotal = Number(detail.estimasiTotalHarga || 0);
            switch (detail.sourceProduct) {
                case SourceProductType.PEMBELIAN_BARANG:
                case SourceProductType.OPERATIONAL:
                case SourceProductType.JASA_PEMBELIAN:
                    biaya += subtotal;
                    break;
                case SourceProductType.PENGAMBILAN_STOK:
                case SourceProductType.JASA_INTERNAL:
                    hpp += subtotal;
                    break;
                default:
                    biaya += subtotal;
            }
        });

        return { totalBiaya: biaya, totalHPP: hpp, grandTotal: biaya + hpp };
    }, [localDetails]);

    const getContextAvailableStorage = useCallback(
        (detailId: string): number => {
            const detailStock = stockData[detailId];
            if (!detailStock) return 0;

            if (selectedPurchaseRequest?.spkId && detailStock.breakdown) {
                return detailStock.breakdown
                    .filter((wh) => wh.isWip)
                    .reduce((sum, wh) => sum + (wh.availableStock || 0), 0);
            }

            // PR Umum: hitung hanya gudang non-WIP (karena WIP tidak boleh dipilih)
            if (!selectedPurchaseRequest?.spkId && detailStock.breakdown) {
                return detailStock.breakdown
                    .filter((wh) => !wh.isWip)
                    .reduce((sum, wh) => sum + (wh.availableStock || 0), 0);
            }

            return detailStock.available || 0;
        },
        [stockData, selectedPurchaseRequest?.spkId]
    );

    const handleToggleWarehouse = (
        detailId: string,
        warehouseId: string,
        isWip?: boolean
    ) => {
        if (isWip && !selectedPurchaseRequest?.spkId) {
            toast.error("Gudang WIP hanya bisa dipilih jika PR terhubung dengan SPK");
            return;
        }

        setWarehouseSelections((prev) => {
            const currentSelections = prev[detailId] || [];
            const nextSelections = currentSelections.includes(warehouseId)
                ? currentSelections.filter((id) => id !== warehouseId)
                : [...currentSelections, warehouseId];
            return { ...prev, [detailId]: nextSelections };
        });
    };

    const handleSourceProductChange = (
        detailId: string,
        newSource: SourceProductType
    ) => {
        setSourceProductChanges((prev) => ({
            ...prev,
            [detailId]: newSource,
        }));

        if (newSource !== SourceProductType.PENGAMBILAN_STOK) {
            setWarehouseSelections((prev) => ({
                ...prev,
                [detailId]: [],
            }));
        }
    };

    const handleStatusUpdateFromActions = (
        status: PurchaseRequestStatus,
        catatan?: string
    ) => {
        if (!selectedPurchaseRequest) return;

        if (status === "APPROVED") {
            if (isLoadingStock) {
                toast.warning("Sedang memuat stok gudang, tunggu sebentar...");
                return;
            }
            if (stockError) {
                toast.error("Data stok belum berhasil dimuat. Klik Muat Ulang Stok terlebih dahulu.");
                return;
            }

            const pengambilanStokItems = localDetails.filter(
                (detail) =>
                    detail.sourceProduct === SourceProductType.PENGAMBILAN_STOK &&
                    !detail.id?.startsWith("split-")
            );

            const itemsWithoutWarehouse = pengambilanStokItems.filter((detail) => {
                const detailId = detail.id || "";
                const selections = warehouseSelections[detailId];
                return !selections || selections.length === 0;
            });

            if (itemsWithoutWarehouse.length > 0) {
                const itemNames = itemsWithoutWarehouse
                    .map((item) => item.product?.name || "Unknown")
                    .join(", ");
                toast.error(
                    `Tidak dapat approve! Pilih gudang terlebih dahulu untuk item: ${itemNames}`,
                    { duration: 5000 }
                );
                return;
            }

            // Validasi kecukupan stok dengan konversi satuan case-insensitive
            const itemsExceedingStock: Array<{
                name: string;
                requested: number;
                available: number;
                unit: string;
            }> = [];

            pengambilanStokItems.forEach((detail) => {
                const detailId = detail.id || "";
                const requestedQty = Number(detail.jumlah) || 0;
                const availableStorage = getContextAvailableStorage(detailId);
                const effectiveAvailable = convertStorageToDetailUnit(availableStorage, detail);

                // Toleransi floating point kecil (1e-6)
                if (requestedQty > effectiveAvailable + 1e-6) {
                    itemsExceedingStock.push({
                        name: detail.product?.name || "Unknown",
                        requested: requestedQty,
                        available: Number(effectiveAvailable.toFixed(2)),
                        unit: detail.satuan || "",
                    });
                }
            });

            if (itemsExceedingStock.length > 0) {
                const errorMessage = itemsExceedingStock
                    .map(
                        (item) =>
                            `${item.name} (Diminta: ${item.requested} ${item.unit}, Tersedia: ${item.available} ${item.unit})`
                    )
                    .join(", ");

                toast.error(
                    `Tidak dapat approve! Stok tidak mencukupi untuk: ${errorMessage}`,
                    { duration: 6000 }
                );
                return;
            }
        }

        const allocations: Record<string, any[]> = {};

        if (status === "APPROVED" || status === "COMPLETED") {
            Object.keys(warehouseSelections).forEach((detailId) => {
                const selectedIds = warehouseSelections[detailId];
                const detailStock = stockData[detailId];

                if (selectedIds && selectedIds.length > 0 && detailStock) {
                    const detail = localDetails.find((d) => d.id === detailId);
                    let remainingNeededStorage = detail
                        ? convertDetailUnitToStorage(Number(detail.jumlah) || 0, detail)
                        : 0;

                    const sortedSelections = detailStock.breakdown.filter((wh) =>
                        selectedIds.includes(wh.warehouseId)
                    );

                    const detailAllocations: any[] = [];

                    for (const wh of sortedSelections) {
                        if (remainingNeededStorage <= 0) break;
                        const avail = Number(wh.availableStock ?? wh.stock ?? 0);
                        const takeQty = Math.min(remainingNeededStorage, avail);
                        if (takeQty > 0) {
                            detailAllocations.push({
                                warehouseId: wh.warehouseId,
                                warehouseName: wh.warehouseName,
                                allocatedQty: takeQty,
                                stock: avail,
                            });
                            remainingNeededStorage -= takeQty;
                        }
                    }

                    if (detailAllocations.length > 0) {
                        allocations[detailId] = detailAllocations;
                    }
                }
            });
        }

        const quantityChanges: Record<string, any> = {};
        const sourceChanges: Record<string, any> = {};
        const stockAvailability: Record<string, number> = {};

        localDetails.forEach((detail) => {
            const detailId = detail.id || "";
            if (detail.sourceProduct === SourceProductType.PENGAMBILAN_STOK && detailId) {
                const stockInfo = stockData[detailId];
                if (stockInfo) {
                    stockAvailability[detailId] = stockInfo.available;
                }
            }

            const originalDetail = selectedPurchaseRequest.details.find(
                (d) => d.id === detailId
            );
            if (originalDetail) {
                if (Number(detail.jumlah) !== Number(originalDetail.jumlah)) {
                    quantityChanges[detailId] = {
                        jumlah: Number(detail.jumlah),
                        estimasiTotalHarga: Number(detail.estimasiTotalHarga),
                    };
                }
                if (detail.sourceProduct !== originalDetail.sourceProduct) {
                    sourceChanges[detailId] = detail.sourceProduct;
                }
            }
        });

        if (Object.keys(quantityChanges).length > 0) {
            allocations["__quantityChanges__"] = [quantityChanges];
        }
        if (Object.keys(sourceChanges).length > 0) {
            allocations["__sourceProductChanges__"] = [sourceChanges];
        }
        if (Object.keys(stockAvailability).length > 0) {
            allocations["__stockAvailability__"] = [stockAvailability];
        }

        onStatusUpdate(selectedPurchaseRequest.id, status, catatan, allocations);
    };

    useEffect(() => {
        if (detailSheetOpen && contentRef.current) {
            contentRef.current.scrollTop = 0;
        }
    }, [detailSheetOpen, selectedPurchaseRequest]);

    const isLocked =
        selectedPurchaseRequest?.status === "APPROVED" ||
        selectedPurchaseRequest?.status === "COMPLETED" ||
        selectedPurchaseRequest?.status === "REJECTED";

    const currentStatusCfg = selectedPurchaseRequest
        ? statusBadgeMap[selectedPurchaseRequest.status] || statusBadgeMap.DRAFT
        : statusBadgeMap.DRAFT;

    // Reusable warehouse selector button + dialog (dipakai Desktop & Mobile agar konsisten)
    const renderSourceControl = (detail: PurchaseRequestDetailWithRelations) => {
        const detailId = detail.id || "";
        const detailStock = stockData[detailId];
        const breakdown = detailStock?.breakdown || [];
        const availableStorage = getContextAvailableStorage(detailId);
        const effectiveAvailable = convertStorageToDetailUnit(availableStorage, detail);
        const canSwitchToPurchase =
            detail.sourceProduct === SourceProductType.PENGAMBILAN_STOK &&
            !selectedPurchaseRequest?.spkId &&
            !isLoadingStock &&
            detailStock !== undefined &&
            availableStorage <= 0;

        if (canSwitchToPurchase) {
            return (
                <Select
                    value={sourceProductChanges[detailId] || detail.sourceProduct || ""}
                    onValueChange={(value) =>
                        handleSourceProductChange(detailId, value as SourceProductType)
                    }
                    disabled={isLocked}
                >
                    <SelectTrigger className="h-7 px-2 text-[11px] border-amber-300 bg-amber-50 text-amber-800 rounded-md w-full sm:w-auto">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={SourceProductType.PENGAMBILAN_STOK} className="text-xs">
                            Pengambilan Stok (Stok: 0)
                        </SelectItem>
                        <SelectItem value={SourceProductType.PEMBELIAN_BARANG} className="text-xs">
                            Ubah ke Pembelian Barang
                        </SelectItem>
                    </SelectContent>
                </Select>
            );
        }

        if (detail.sourceProduct === SourceProductType.PENGAMBILAN_STOK) {
            const selectedCount = warehouseSelections[detailId]?.length || 0;
            const filteredBreakdown = breakdown.filter((wh) =>
                selectedPurchaseRequest?.spkId ? wh.isWip === true : wh.isWip !== true
            );

            return (
                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={isLoadingStock}
                            className={cn(
                                "h-7 px-2 text-[11px] rounded-md gap-1 cursor-pointer",
                                selectedCount > 0
                                    ? "border-emerald-300 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100"
                                    : "border-amber-300 bg-amber-50/70 text-amber-700 hover:bg-amber-100"
                            )}
                            onClick={(e) => {
                                if (isLocked) {
                                    e.preventDefault();
                                    toast.error(
                                        "PR ini sudah diproses dan pemilihan gudang tidak dapat diubah."
                                    );
                                    return;
                                }
                                if (breakdown.length === 0) {
                                    e.preventDefault();
                                    toast.error(
                                        `Produk "${detail.product?.name || "Item"}" belum terdaftar di gudang manapun. Silakan buat Purchase Order terlebih dahulu.`,
                                        { duration: 5000 }
                                    );
                                    return;
                                }
                                if (effectiveAvailable + 1e-6 < (Number(detail.jumlah) || 0)) {
                                    toast.warning(
                                        `Stok tersedia (${Number(effectiveAvailable.toFixed(2))} ${detail.satuan}) kurang dari permintaan (${detail.jumlah} ${detail.satuan}). Pastikan sudah transfer ke Gudang WIP.`,
                                        { duration: 5000 }
                                    );
                                }
                            }}
                        >
                            <span className="truncate max-w-[110px]">
                                {isLoadingStock
                                    ? "Memuat..."
                                    : selectedCount > 0
                                        ? `${selectedCount} Gudang`
                                        : "Pilih Gudang"}
                            </span>
                            <ChevronDown className="h-3 w-3 opacity-60 shrink-0" />
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="w-[92%] max-w-[400px] p-0 gap-0 font-sans">
                        <div className="p-3.5 bg-slate-50 dark:bg-slate-900 border-b rounded-t-lg">
                            <DialogHeader>
                                <DialogTitle className="text-sm font-semibold flex items-center gap-1.5">
                                    <Package className="h-4 w-4 text-blue-600" />
                                    Alokasi Gudang
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-500">
                                    Kebutuhan:{" "}
                                    <strong className="text-slate-800 dark:text-slate-200">
                                        {detail.jumlah} {detail.satuan}
                                    </strong>{" "}
                                    — {detail.product?.name}
                                </DialogDescription>
                            </DialogHeader>
                        </div>

                        <div className="p-3.5 space-y-2 max-h-[55vh] overflow-y-auto">
                            {filteredBreakdown.length === 0 ? (
                                <div className="text-center py-6 text-slate-500">
                                    <Package className="h-9 w-9 mx-auto mb-2 text-slate-300" />
                                    <p className="text-xs font-medium">Tidak ada data stok</p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        {selectedPurchaseRequest?.spkId
                                            ? "Produk belum tersedia di Gudang WIP"
                                            : "Produk belum tersedia di gudang non-WIP"}
                                    </p>
                                </div>
                            ) : (
                                filteredBreakdown.map((wh) => {
                                    const isOutOfStock = (wh.availableStock || 0) <= 0;
                                    const isChecked = (
                                        warehouseSelections[detailId] || []
                                    ).includes(wh.warehouseId);
                                    const conversionToStorage =
                                        Number(detail.product?.conversionToStorage) || 1;
                                    const showConv =
                                        Boolean(detail.product?.purchaseUnit) &&
                                        conversionToStorage > 1;

                                    return (
                                        <div
                                            key={wh.warehouseId}
                                            className={cn(
                                                "flex items-start gap-2.5 p-2.5 border rounded-lg transition-colors text-xs",
                                                isOutOfStock
                                                    ? "opacity-50 cursor-not-allowed bg-slate-100 dark:bg-slate-800"
                                                    : isChecked
                                                        ? "border-emerald-300 bg-emerald-50/40 cursor-pointer"
                                                        : "hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                                            )}
                                            onClick={() =>
                                                !isOutOfStock &&
                                                handleToggleWarehouse(
                                                    detailId,
                                                    wh.warehouseId,
                                                    wh.isWip
                                                )
                                            }
                                        >
                                            <Checkbox
                                                checked={isChecked}
                                                onCheckedChange={() =>
                                                    !isOutOfStock &&
                                                    handleToggleWarehouse(
                                                        detailId,
                                                        wh.warehouseId,
                                                        wh.isWip
                                                    )
                                                }
                                                onClick={(e) => e.stopPropagation()}
                                                disabled={
                                                    isOutOfStock ||
                                                    (wh.isWip && !selectedPurchaseRequest?.spkId)
                                                }
                                                className="mt-0.5"
                                            />
                                            <div className="flex-1 min-w-0 space-y-1">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                        {wh.warehouseName}
                                                    </span>
                                                    {isChecked && (
                                                        <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                                    )}
                                                </div>
                                                <div className="grid grid-cols-3 gap-1 text-[11px] tabular-nums">
                                                    <div className="text-slate-500">
                                                        Akhir: <strong className="text-slate-700 dark:text-slate-200">{wh.stockAkhir || 0}</strong>
                                                    </div>
                                                    <div className="text-amber-600">
                                                        Book: <strong>{wh.bookedStock || 0}</strong>
                                                    </div>
                                                    <div
                                                        className={
                                                            (wh.availableStock || 0) > 0
                                                                ? "text-emerald-600 font-bold"
                                                                : "text-rose-600 font-bold"
                                                        }
                                                    >
                                                        Avail: {wh.availableStock || 0}
                                                    </div>
                                                </div>
                                                {showConv && (
                                                    <p className="text-[10px] text-blue-600">
                                                        ≈ {((wh.availableStock || 0) / conversionToStorage).toFixed(2)}{" "}
                                                        {detail.product?.purchaseUnit}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="p-3.5 border-t bg-slate-50 dark:bg-slate-900 rounded-b-lg text-xs space-y-1">
                            {(() => {
                                const selectedStorageTotal = breakdown
                                    .filter((wh) =>
                                        (warehouseSelections[detailId] || []).includes(
                                            wh.warehouseId
                                        )
                                    )
                                    .reduce((sum, wh) => sum + (wh.availableStock || 0), 0);
                                const selectedEffective = convertStorageToDetailUnit(
                                    selectedStorageTotal,
                                    detail
                                );
                                const isFull =
                                    selectedEffective + 1e-6 >= (Number(detail.jumlah) || 0);
                                return (
                                    <>
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Dipilih (Tersedia):</span>
                                            <span
                                                className={cn(
                                                    "font-bold tabular-nums",
                                                    isFull ? "text-emerald-600" : "text-amber-600"
                                                )}
                                            >
                                                {Number(selectedEffective.toFixed(2))} {detail.satuan}
                                            </span>
                                        </div>
                                        <div className="flex justify-between text-[11px] text-slate-500">
                                            <span>Dibutuhkan:</span>
                                            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                                                {detail.jumlah} {detail.satuan}
                                            </span>
                                        </div>
                                        <div className="pt-1.5 border-t flex items-center justify-center gap-1 text-[11px] font-semibold">
                                            {isFull ? (
                                                <span className="text-emerald-600 flex items-center gap-1">
                                                    <Check className="h-3.5 w-3.5" /> Alokasi Terpenuhi
                                                </span>
                                            ) : (
                                                <span className="text-amber-600 flex items-center gap-1">
                                                    <Info className="h-3.5 w-3.5" /> Stok Belum Mencukupi
                                                </span>
                                            )}
                                        </div>
                                    </>
                                );
                            })()}
                        </div>
                    </DialogContent>
                </Dialog>
            );
        }

        const isCostSource =
            detail.sourceProduct === SourceProductType.PEMBELIAN_BARANG ||
            detail.sourceProduct === SourceProductType.OPERATIONAL ||
            detail.sourceProduct === SourceProductType.JASA_PEMBELIAN;

        return (
            <Badge
                variant="outline"
                className={cn(
                    "text-[10px] font-medium px-2 py-0.5 rounded-md",
                    isCostSource
                        ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300"
                )}
            >
                {getSourceProductLabel(detail.sourceProduct as SourceProductType)}
            </Badge>
        );
    };

    return (
        <Sheet open={detailSheetOpen} onOpenChange={setDetailSheetOpen}>
            <SheetContent
                side="bottom"
                className="font-sans max-w-5xl w-full sm:w-[96vw] mx-auto inset-x-0 rounded-t-2xl rounded-b-none dark:bg-slate-900 p-0 max-h-[92vh] flex flex-col overflow-hidden"
            >
                {/* Compact Header */}
                <SheetHeader className="border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 flex-shrink-0 bg-white dark:bg-slate-900">
                    <div className="flex items-center justify-between gap-3 pr-7">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-5 w-1 bg-blue-600 rounded-full shrink-0" />
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <SheetTitle className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white font-mono">
                                        {selectedPurchaseRequest?.nomorPr || "Purchase Request"}
                                    </SheetTitle>
                                    {selectedPurchaseRequest && (
                                        <span
                                            className={cn(
                                                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                                                currentStatusCfg.className
                                            )}
                                        >
                                            <span
                                                className={`h-1.5 w-1.5 rounded-full ${currentStatusCfg.dotColor}`}
                                            />
                                            {currentStatusCfg.label}
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    Verifikasi alokasi stok gudang &amp; persetujuan Purchase Request
                                </p>
                            </div>
                        </div>

                        {selectedPurchaseRequest && (
                            <div className="hidden sm:flex flex-col items-end shrink-0">
                                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                                    Pengajuan Biaya
                                </span>
                                <span className="text-sm sm:text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                    {formatIDR(totalBiaya)}
                                </span>
                            </div>
                        )}
                    </div>
                </SheetHeader>

                {/* Scrollable Body */}
                <div
                    ref={contentRef}
                    className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-slate-50/70 dark:bg-slate-950/40"
                >
                    {selectedPurchaseRequest ? (
                        <>
                            {/* Compact Metadata Strip (Single Row on Laptop) */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs">
                                <div className="min-w-0">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                                        <Building className="h-3 w-3 text-emerald-600" />
                                        Proyek
                                    </p>
                                    <p className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-1 mt-0.5">
                                        {selectedPurchaseRequest.project?.name || "PR Umum"}
                                    </p>
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                                        <FileText className="h-3 w-3 text-blue-600" />
                                        No. SPK
                                    </p>
                                    <p className="font-mono font-semibold text-slate-800 dark:text-slate-100 truncate mt-0.5">
                                        {selectedPurchaseRequest.spk?.spkNumber || "-"}
                                    </p>
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                                        <User className="h-3 w-3 text-purple-600" />
                                        Admin / Pemohon
                                    </p>
                                    <p className="font-semibold text-slate-800 dark:text-slate-100 truncate mt-0.5">
                                        {selectedPurchaseRequest.karyawan?.namaLengkap || "-"}
                                        {selectedPurchaseRequest.requestedBy?.namaLengkap
                                            ? ` • ${selectedPurchaseRequest.requestedBy.namaLengkap}`
                                            : ""}
                                    </p>
                                </div>
                                <div className="min-w-0">
                                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1">
                                        <Calendar className="h-3 w-3 text-amber-600" />
                                        Tanggal PR
                                    </p>
                                    <p className="font-semibold text-slate-800 dark:text-slate-100 mt-0.5">
                                        {formatDateShort(selectedPurchaseRequest.tanggalPr)}
                                    </p>
                                </div>
                                {selectedPurchaseRequest.keterangan && (
                                    <div className="col-span-2 sm:col-span-4 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                                        <span className="font-semibold text-slate-400 uppercase text-[10px] mr-1.5">
                                            Ket:
                                        </span>
                                        {selectedPurchaseRequest.keterangan}
                                    </div>
                                )}
                            </div>

                            {/* Stock Loading / Error Banner */}
                            {isLoadingStock && (
                                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-blue-700 dark:text-blue-300">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                                    <span>Memuat ketersediaan stok gudang...</span>
                                </div>
                            )}

                            {stockError && (
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                                    <div className="flex items-center gap-2">
                                        <AlertCircle className="h-4 w-4 shrink-0" />
                                        <span>{stockError}</span>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setStockFetchNonce((n) => n + 1)}
                                        className="h-7 px-2.5 text-[11px] border-rose-300 text-rose-700 hover:bg-rose-100 self-start sm:self-auto gap-1"
                                    >
                                        <RefreshCw className="h-3 w-3" />
                                        Muat Ulang Stok
                                    </Button>
                                </div>
                            )}

                            {/* Items Table */}
                            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                                <div className="flex items-center justify-between px-3.5 py-2 bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800">
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                                        <Package className="h-3.5 w-3.5 text-blue-600" />
                                        Daftar Item ({localDetails.length})
                                    </span>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        disabled={isLoadingStock}
                                        onClick={() => setStockFetchNonce((n) => n + 1)}
                                        className="h-6 px-2 text-[11px] text-slate-500 hover:text-blue-600 gap-1"
                                        title="Refresh stok terbaru"
                                    >
                                        <RefreshCw
                                            className={`h-3 w-3 ${isLoadingStock ? "animate-spin" : ""}`}
                                        />
                                        Cek Stok
                                    </Button>
                                </div>

                                {localDetails.length === 0 ? (
                                    <div className="p-6 text-center text-xs text-slate-400">
                                        Tidak ada item pada Purchase Request ini.
                                    </div>
                                ) : (
                                    <>
                                        {/* Desktop Compact Table */}
                                        <div className="hidden sm:block overflow-x-auto">
                                            <table className="w-full text-xs">
                                                <thead className="bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                                                    <tr>
                                                        <th className="py-2 px-2.5 text-center w-9 font-semibold">No</th>
                                                        <th className="py-2 px-2.5 text-left font-semibold">Produk / Item</th>
                                                        <th className="py-2 px-2.5 text-center w-[155px] font-semibold">Sumber / Gudang</th>
                                                        <th className="py-2 px-2.5 text-center w-[85px] font-semibold">Stok</th>
                                                        <th className="py-2 px-2.5 text-center w-[80px] font-semibold">Qty</th>
                                                        <th className="py-2 px-2.5 text-right w-[110px] font-semibold">Harga</th>
                                                        <th className="py-2 px-2.5 text-right w-[115px] font-semibold">Total</th>
                                                        <th className="py-2 px-2.5 text-center w-10 font-semibold"></th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                                    {localDetails.map((detail, index) => {
                                                        const detailId = detail.id || "";
                                                        const detailStock = stockData[detailId];
                                                        const availStorage = getContextAvailableStorage(detailId);
                                                        const effectiveAvail = convertStorageToDetailUnit(
                                                            availStorage,
                                                            detail
                                                        );
                                                        const isStockTracked =
                                                            detail.sourceProduct ===
                                                                SourceProductType.PENGAMBILAN_STOK ||
                                                            detail.sourceProduct ===
                                                                SourceProductType.PEMBELIAN_BARANG;
                                                        const isShort =
                                                            detail.sourceProduct ===
                                                                SourceProductType.PENGAMBILAN_STOK &&
                                                            detailStock !== undefined &&
                                                            effectiveAvail + 1e-6 < (Number(detail.jumlah) || 0);

                                                        return (
                                                            <tr
                                                                key={detailId || index}
                                                                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                                                            >
                                                                <td className="py-2 px-2.5 text-center text-slate-400 tabular-nums">
                                                                    {index + 1}
                                                                </td>
                                                                <td className="py-2 px-2.5">
                                                                    <p className="font-medium text-slate-800 dark:text-slate-100 leading-snug">
                                                                        {detail.product?.name || "Unnamed Item"}
                                                                    </p>
                                                                    {detail.catatanItem && (
                                                                        <p className="text-[10px] text-slate-400 line-clamp-1">
                                                                            {detail.catatanItem}
                                                                        </p>
                                                                    )}
                                                                </td>
                                                                <td className="py-2 px-2.5 text-center">
                                                                    {renderSourceControl(detail)}
                                                                </td>
                                                                <td className="py-2 px-2.5 text-center">
                                                                    {isStockTracked ? (
                                                                        isLoadingStock ? (
                                                                            <Loader2 className="h-3.5 w-3.5 animate-spin mx-auto text-slate-400" />
                                                                        ) : detailStock ? (
                                                                            <TooltipProvider>
                                                                                <Tooltip>
                                                                                    <TooltipTrigger asChild>
                                                                                        <span
                                                                                            className={cn(
                                                                                                "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums cursor-help",
                                                                                                isShort
                                                                                                    ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                                                                                    : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                                                                            )}
                                                                                        >
                                                                                            {Number(effectiveAvail.toFixed(2))}
                                                                                        </span>
                                                                                    </TooltipTrigger>
                                                                                    <TooltipContent className="text-xs max-w-xs space-y-1">
                                                                                        <p className="font-semibold">
                                                                                            Rincian Stok ({detail.product?.storageUnit || detail.satuan})
                                                                                        </p>
                                                                                        {detailStock.breakdown.length > 0 ? (
                                                                                            detailStock.breakdown.map((wh) => (
                                                                                                <div
                                                                                                    key={wh.warehouseId}
                                                                                                    className="flex justify-between gap-4 text-[11px]"
                                                                                                >
                                                                                                    <span>{wh.warehouseName}</span>
                                                                                                    <span className="font-mono font-semibold">
                                                                                                        {wh.availableStock}
                                                                                                    </span>
                                                                                                </div>
                                                                                            ))
                                                                                        ) : (
                                                                                            <p className="text-slate-400">Belum ada stok</p>
                                                                                        )}
                                                                                    </TooltipContent>
                                                                                </Tooltip>
                                                                            </TooltipProvider>
                                                                        ) : (
                                                                            <span className="text-slate-400">-</span>
                                                                        )
                                                                    ) : (
                                                                        <span className="text-slate-300">-</span>
                                                                    )}
                                                                </td>
                                                                <td className="py-2 px-2.5 text-center tabular-nums">
                                                                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                                                                        {detail.jumlah}
                                                                    </span>{" "}
                                                                    <span className="text-[11px] text-slate-500">
                                                                        {detail.satuan}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2 px-2.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                                                                    {formatIDR(detail.estimasiHargaSatuan)}
                                                                </td>
                                                                <td className="py-2 px-2.5 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                                                                    {formatIDR(detail.estimasiTotalHarga)}
                                                                </td>
                                                                <td className="py-2 px-2.5 text-center">
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md"
                                                                        onClick={() => {
                                                                            if (
                                                                                onDeleteItem &&
                                                                                detail.id &&
                                                                                window.confirm("Hapus item ini dari PR?")
                                                                            ) {
                                                                                onDeleteItem(detail.id);
                                                                            }
                                                                        }}
                                                                        disabled={
                                                                            !detail.id ||
                                                                            detail.id.startsWith("split-") ||
                                                                            isLocked
                                                                        }
                                                                    >
                                                                        <Trash2 className="h-3.5 w-3.5" />
                                                                    </Button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* Mobile Compact List */}
                                        <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
                                            {localDetails.map((detail, index) => {
                                                const detailId = detail.id || "";
                                                const availStorage = getContextAvailableStorage(detailId);
                                                const effectiveAvail = convertStorageToDetailUnit(
                                                    availStorage,
                                                    detail
                                                );
                                                const isStockTracked =
                                                    detail.sourceProduct ===
                                                        SourceProductType.PENGAMBILAN_STOK ||
                                                    detail.sourceProduct ===
                                                        SourceProductType.PEMBELIAN_BARANG;

                                                return (
                                                    <div key={detailId || index} className="p-3 space-y-2 text-xs">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="flex items-start gap-2 min-w-0">
                                                                <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                                                                    {index + 1}
                                                                </span>
                                                                <span className="font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                                                                    {detail.product?.name || "Unnamed Item"}
                                                                </span>
                                                            </div>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                className="h-6 w-6 text-rose-500 shrink-0"
                                                                onClick={() => {
                                                                    if (
                                                                        onDeleteItem &&
                                                                        detail.id &&
                                                                        window.confirm("Hapus item ini dari PR?")
                                                                    ) {
                                                                        onDeleteItem(detail.id);
                                                                    }
                                                                }}
                                                                disabled={
                                                                    !detail.id ||
                                                                    detail.id.startsWith("split-") ||
                                                                    isLocked
                                                                }
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </Button>
                                                        </div>

                                                        <div className="flex items-center justify-between gap-2">
                                                            {renderSourceControl(detail)}
                                                            {isStockTracked && (
                                                                <span className="text-[11px] text-slate-500 tabular-nums">
                                                                    Stok:{" "}
                                                                    <strong className="text-emerald-700">
                                                                        {isLoadingStock
                                                                            ? "..."
                                                                            : stockData[detailId]
                                                                                ? Number(effectiveAvail.toFixed(2))
                                                                                : "-"}
                                                                    </strong>
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 dark:border-slate-800 tabular-nums">
                                                            <span className="text-slate-600 dark:text-slate-300">
                                                                <strong>{detail.jumlah}</strong> {detail.satuan} ×{" "}
                                                                {formatIDR(detail.estimasiHargaSatuan)}
                                                            </span>
                                                            <span className="font-bold text-emerald-700 dark:text-emerald-400">
                                                                {formatIDR(detail.estimasiTotalHarga)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        {/* Compact Summary Strip */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 px-3.5 py-2.5 bg-slate-50/90 dark:bg-slate-800/50 border-t border-slate-200/80 dark:border-slate-800 text-xs">
                                            <div className="flex sm:flex-col justify-between">
                                                <span className="text-[11px] text-slate-500">Total Pengajuan Biaya</span>
                                                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                                    {formatIDR(totalBiaya)}
                                                </span>
                                            </div>
                                            <div className="flex sm:flex-col justify-between">
                                                <span className="text-[11px] text-slate-500">Biaya Stok / Internal (HPP)</span>
                                                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                                                    {formatIDR(totalHPP)}
                                                </span>
                                            </div>
                                            <div className="flex sm:flex-col justify-between sm:items-end">
                                                <span className="text-[11px] text-slate-500">Grand Total HPP</span>
                                                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                                    {formatIDR(grandTotal)}
                                                </span>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="py-10 text-center text-xs text-slate-400">
                            Pilih Purchase Request untuk melihat detail.
                        </div>
                    )}
                </div>

                {/* Compact Sticky Bottom Footer */}
                {selectedPurchaseRequest && (
                    <div className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 flex-shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <SupplyChainDialog purchaseRequest={selectedPurchaseRequest}>
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-8 px-3 text-xs font-medium rounded-lg border-blue-200 text-blue-700 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 gap-1.5 w-full sm:w-auto"
                            >
                                <Truck className="h-3.5 w-3.5" />
                                Cek Status Pengadaan &amp; Stok
                            </Button>
                        </SupplyChainDialog>

                        <StatusActions
                            currentStatus={selectedPurchaseRequest.status}
                            onStatusUpdate={handleStatusUpdateFromActions}
                            uangMukaStatus={selectedPurchaseRequest.uangMuka?.[0]?.status}
                            isLoadingStock={isLoadingStock}
                            hasStockError={Boolean(stockError)}
                        />
                    </div>
                )}
            </SheetContent>
        </Sheet>
    );
}
