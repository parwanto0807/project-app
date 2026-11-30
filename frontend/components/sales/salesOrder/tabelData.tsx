import * as React from "react"
import { format } from "date-fns"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link";
import { TrendCell } from "./TrendCell";
import {
    BarChart2,
    ChevronUp,
    Edit,
    EyeIcon,
    FileTextIcon,
    MinusCircle,
    MoreHorizontal,
    Plus,
    ShoppingCartIcon,
    Trash2,
    TrendingDown,
    TrendingUp,
    UserCheck2Icon,
} from "lucide-react"
import {
    ColumnDef,
    flexRender,
    getCoreRowModel,
    useReactTable,
    getExpandedRowModel,
    type ExpandedState,
    getSortedRowModel,
    SortingState,
} from "@tanstack/react-table"
import { motion } from "framer-motion";

import { type SalesOrder } from "@/lib/validations/sales-order"
import { Card, CardContent } from "@/components/ui/card"
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table"
import SalesOrderPdfPreview, { SalesOrderFormData } from "./SalesOrderPdfPreview"
import { mapFormToPdfData } from "./SalesOrderPDF";
import { SalesOrderPDF } from "./SalesOrderPDF"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { DataTableColumnHeader } from "@/components/ui/data-table-column-header"
import { FaToolbox } from "react-icons/fa"
import { CheckCircle2, ReceiptText } from "lucide-react"

import { cn } from "@/lib/utils"
import { OrderStatusEnum } from "@/schemas/index";
import * as z from "zod";
import Decimal from "decimal.js"
import { Button } from "@/components/ui/button"
import { pdf } from "@react-pdf/renderer"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { SalesOrderSummary } from "./salesOrderSummary"
import { CancelSOButton } from "./CancelSOButton"

type OrderStatus = z.infer<typeof OrderStatusEnum>;

function getBasePath(role?: string) {
    const paths: Record<string, string> = {
        super: "/super-admin-area/sales/salesOrder",
        pic: "/pic-area/sales/salesOrder",
        admin: "/admin-area/sales/salesOrder",
    }
    return paths[role ?? "admin"] || "/admin-area/sales/salesOrder"
}

function getBasePathSPK(role?: string) {
    const paths: Record<string, string> = {
        super: "/super-admin-area/logistic/spk",
        pic: "/pic-area/logistic/spk",
        admin: "/admin-area/logistic/spk",
    }
    return paths[role ?? "admin"] || "/admin-area/logistic/spk"
}

function getResponsiveHideClass(columnId: string): string {
    switch (columnId) {
        case "project.name":
            return "whitespace-normal min-w-[170px] max-w-[240px] xl:max-w-[300px]";
        case "soNumber":
            return "w-[140px]";
        case "status":
            return "w-[115px]";
        case "total":
        case "totalPR":
            return "w-[115px] text-right";
        case "pertanggungjawaban":
            return "w-[125px] text-right";
        case "trend":
            return "w-[68px] text-center";
        case "actions":
            return "w-[205px] text-right";
        default:
            return "";
    }
}

const statusConfig: Record<OrderStatus, { label: string; className: string; dotColor: string }> = {
    DRAFT: {
        label: "Draft",
        className: "bg-slate-100 text-slate-700 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
        dotColor: "bg-slate-400",
    },
    CONFIRMED: {
        label: "Confirmed",
        className: "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
        dotColor: "bg-indigo-500",
    },
    IN_PROGRESS_SPK: {
        label: "In Progress",
        className: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
        dotColor: "bg-amber-500",
    },
    FULFILLED: {
        label: "SPK Closing",
        className: "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
        dotColor: "bg-blue-500",
    },
    BAST: {
        label: "BAST",
        className: "bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
        dotColor: "bg-purple-500",
    },
    PARTIALLY_INVOICED: {
        label: "Part. Invoiced",
        className: "bg-cyan-50 text-cyan-700 border-cyan-200/80 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800",
        dotColor: "bg-cyan-500",
    },
    INVOICED: {
        label: "Invoiced",
        className: "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
        dotColor: "bg-sky-500",
    },
    PARTIALLY_PAID: {
        label: "Part. Paid",
        className: "bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
        dotColor: "bg-teal-500",
    },
    PAID: {
        label: "Paid",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
        dotColor: "bg-emerald-500",
    },
    CANCELLED: {
        label: "Cancelled",
        className: "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
        dotColor: "bg-rose-500",
    },
};

interface SalesOrderTableProps {
    salesOrders: SalesOrder[]
    isLoading: boolean
    onDeleteSuccess?: (orderId: string) => void;
    onDeleteOrder?: (id: string) => Promise<void> | void;
    role: string;
    highlightId: string | null;
    userEmail?: string;
}

function mapToFormData(order: SalesOrder): SalesOrderFormData {
    return {
        soNumber: order.soNumber,
        soDate: order.soDate ? new Date(order.soDate) : null,
        customerId: order.customerId,
        customerName: order.customer.name,
        branch: order.customer.branch ?? undefined,
        location: order.customer.address ?? undefined,
        customerPIC: order.customer?.contactPerson ?? undefined,
        projectId: order.projectId,
        userId: order.userId,
        type: order.type,
        status: order.status,
        currency: order.currency,
        notes: order.notes,
        isTaxInclusive: order.isTaxInclusive,
        items: order.items.map(item => ({
            itemType: item.itemType,
            productId: item.productId ?? null,
            name: item.name ?? "N/A",
            description: item.description ?? null,
            uom: item.uom ?? null,
            qty: item.qty ?? 0,
            unitPrice: item.unitPrice ?? 0,
            discount: item.discount ?? 0,
            taxRate: item.taxRate ?? 0,
        })),
        project: order.project,
        customer: order.customer
            ? { ...order.customer, branch: order.customer.branch ?? undefined }
            : undefined,
        spk: order.spk?.map((s) => ({
            id: s.id,
            spkNumber: s.spkNumber,
            purchaseRequest: s.purchaseRequest?.map((pr) => ({
                id: pr.id,
                nomorPr: pr.nomorPr,
                status: pr.status,
                details: pr.details?.map((d) => ({
                    estimasiTotalHarga: d.estimasiTotalHarga,
                    sourceProduct: d.sourceProduct ?? null,
                    jumlah: d.jumlah,
                    satuan: d.satuan,
                    productName: d.product?.name ?? null,
                })),
            })),
        })),
    };
}
export function useBodyScrollLock(locked: boolean) {
    React.useEffect(() => {
        const originalStyle = window.getComputedStyle(document.body).overflow;

        if (locked) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = originalStyle;
        }

        return () => {
            document.body.style.overflow = originalStyle;
        };
    }, [locked]);
}

function ActionsCell({ order, onDeleteSuccess, role, userEmail }: { order: SalesOrder; onDeleteSuccess: (orderId: string) => void; role: string; userEmail?: string }) {
    const router = useRouter()
    const [showDeleteDialog, setShowDeleteDialog] = React.useState(false)
    const [showForceStatusDialog, setShowForceStatusDialog] = React.useState(false)
    const [forceStatus, setForceStatus] = React.useState(order.status)
    const [isDeleting, setIsDeleting] = React.useState(false)
    const [isForcing, setIsForcing] = React.useState(false)
    const searchParams = useSearchParams();
    const page = Number(searchParams.get("page")) || 1;
    const highlightStatus = searchParams.get("status") || "";
    const pageSize = searchParams.get("pageSize") || "";
    const searchUrl = searchParams.get("search") || "";

    // Lock body scroll ketika dialog terbuka
    useBodyScrollLock(showDeleteDialog || showForceStatusDialog);

    const handleDeleteOrder = async () => {
        setIsDeleting(true)
        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/salesOrder/sales-orders/remove/${order.id}`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
            })

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            setShowDeleteDialog(false)
            onDeleteSuccess(order.id)

            setTimeout(() => {
                router.refresh()
            }, 500)

        } catch (error) {
            console.error("Error deleting order:", error)
            setShowDeleteDialog(false)
        } finally {
            setIsDeleting(false)
        }
    }

    const handleForceStatus = async () => {
        setIsForcing(true)
        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/salesOrder/${order.id}/force-status`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({ status: forceStatus, userEmail }),
            })

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }

            setShowForceStatusDialog(false)
            
            // Refresh via route param to trigger data refetch
            router.refresh()
        } catch (error) {
            console.error("Error forcing status:", error)
        } finally {
            setIsForcing(false)
        }
    }

    function handleEditOrder(e: React.MouseEvent) {
        e.stopPropagation();

        const basePath = getBasePath(role);
        const currentPage = page || 1;

        const highlightId = order.id;
        const status = highlightStatus ?? undefined;
        const itemPerPage = pageSize;
        const search = searchUrl;
        const returnUrl = `${basePath}?pageSize=${itemPerPage}&page=${currentPage}&highlightId=${highlightId}&status=${status}&search=${search}`;

        const url = new URL(`${basePath}/update/${order.id}`, window.location.origin);

        url.searchParams.set("returnUrl", returnUrl);
        url.searchParams.set("highlightId", highlightId);
        if (itemPerPage)
            url.searchParams.set("pageSize", itemPerPage)
        if (status) {
            url.searchParams.set("status", status)
        }

        router.push(url.toString());
    }

    function handleDeleteClick(e: React.MouseEvent) {
        e.stopPropagation()
        e.preventDefault()
        setShowDeleteDialog(true)
    }

    function handleForceStatusClick(e: React.MouseEvent) {
        e.stopPropagation()
        e.preventDefault()
        setForceStatus(order.status)
        setShowForceStatusDialog(true)
    }

    function cancelDelete(e: React.MouseEvent) {
        e.stopPropagation()
        setShowDeleteDialog(false)
    }

    function cancelForceStatus(e: React.MouseEvent) {
        e.stopPropagation()
        setShowForceStatusDialog(false)
    }

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        className="h-7 w-7 p-0 rounded-md cursor-pointer text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                        onClick={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                        }}
                    >
                        <span className="sr-only">Open menu</span>
                        <MoreHorizontal className="h-3.5 w-3.5" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenuItem
                        onClick={handleEditOrder}
                        disabled={[
                            "INVOICED",
                            "PAID",
                            "BAST",
                            "PARTIALLY_INVOICED",
                            "PARTIALLY_PAID",
                        ].includes(order.status)}
                        className={`cursor-pointer gap-2 text-xs ${[
                            "INVOICED",
                            "PAID",
                            "BAST",
                            "PARTIALLY_INVOICED",
                            "PARTIALLY_PAID",
                        ].includes(order.status)
                            ? "opacity-50 cursor-not-allowed"
                            : ""
                            }`}
                    >
                        <Edit className="h-3 w-3" />
                        Edit Order
                    </DropdownMenuItem>

                    <DropdownMenuItem
                        onClick={handleDeleteClick}
                        disabled={order.status !== "DRAFT"}
                    >
                        <Trash2 className="h-3 w-3" />
                        Delete
                    </DropdownMenuItem>

                    {(role === "admin" || userEmail === "parwanto0807@gmail.com") && (
                        <DropdownMenuItem onClick={handleForceStatusClick}>
                            <FaToolbox className="h-3 w-3" />
                            Force Status
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            {showDeleteDialog && (
                <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center">
                    <div className="bg-white dark:bg-slate-900 rounded-lg border p-6 w-11/12 max-w-md">
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold">Delete Sales Order</h3>
                            <p className="text-muted-foreground text-wrap">
                                Are you sure you want to delete sales order{" "}
                                <span className="font-semibold">{order.soNumber}</span>?
                                This action cannot be undone.
                            </p>
                            <div className="flex justify-end space-x-3">
                                <Button
                                    variant="outline"
                                    onClick={cancelDelete}
                                    disabled={isDeleting}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    variant="destructive"
                                    onClick={handleDeleteOrder}
                                    disabled={isDeleting}
                                >
                                    {isDeleting ? "Deleting..." : "Delete"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {showForceStatusDialog && (
                <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                    <div className="bg-white dark:bg-slate-900 rounded-lg border p-6 w-11/12 max-w-md">
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold flex items-center gap-2">
                                <FaToolbox className="h-4 w-4 text-orange-500" />
                                Force Status
                            </h3>
                            <p className="text-muted-foreground text-sm">
                                Ganti status secara paksa untuk SO <span className="font-semibold">{order.soNumber}</span>.
                            </p>
                            <div className="py-4">
                                <select 
                                    className="w-full flex h-10 items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                    value={forceStatus}
                                    onChange={(e) => setForceStatus(e.target.value as OrderStatus)}
                                >
                                    {Object.keys(statusConfig).map((st) => (
                                        <option key={st} value={st}>
                                            {statusConfig[st as OrderStatus].label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex justify-end space-x-3">
                                <Button
                                    variant="outline"
                                    onClick={cancelForceStatus}
                                    disabled={isForcing}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    variant="default"
                                    onClick={handleForceStatus}
                                    disabled={isForcing || forceStatus === order.status}
                                >
                                    {isForcing ? "Updating..." : "Update Status"}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}


function usePdfActions() {
    const [pdfDialogOpen, setPdfDialogOpen] = React.useState(false);
    const [selectedOrder, setSelectedOrder] = React.useState<SalesOrderFormData | null>(null);

    const handleDownloadPdf = React.useCallback(async (order: SalesOrder) => {
        try {
            const formData = mapToFormData(order);
            const pdfData = mapFormToPdfData(formData);

            const blob = await pdf(<SalesOrderPDF data={pdfData} />).toBlob();
            const url = URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download = `SalesOrder-${order.id}.pdf`;
            a.click();

            setTimeout(() => URL.revokeObjectURL(url), 100);
        } catch (error) {
            console.error("Error generating PDF:", error);
        }
    }, []);

    const handlePreview = React.useCallback((order: SalesOrder) => {
        setSelectedOrder(mapToFormData(order));
        setPdfDialogOpen(true);
    }, []);

    return {
        pdfDialogOpen,
        setPdfDialogOpen,
        selectedOrder,
        handleDownloadPdf,
        handlePreview
    };
}

// Helper function untuk document status
function renderDocumentStatus(documents: { docType: "QUOTATION" | "PO" | "BAP" | "INVOICE" | "PAYMENT_RECEIPT" }[]) {
    const has = (type: "QUOTATION" | "PO" | "BAP" | "INVOICE" | "PAYMENT_RECEIPT") =>
        Array.isArray(documents) && documents.some((d) => d.docType === type);

    const DocumentRow = ({ ok, label }: { ok: boolean; label: string }) => (
        <li className="flex items-center gap-2 py-1">
            {ok ? (
                <CheckCircle2 className="h-3 w-3 md:h-4 md:w-4 text-green-600" />
            ) : (
                <MinusCircle className="h-3 w-3 md:h-4 md:w-4 text-muted-foreground" />
            )}
            <span className={cn(
                "text-xs md:text-sm",
                ok ? "text-green-700 font-medium" : "text-muted-foreground"
            )}>
                {label}
            </span>
        </li>
    );

    return (
        <>
            <DocumentRow ok={has("QUOTATION")} label="Quotation" />
            <DocumentRow ok={has("PO")} label="PO Received" />
            <DocumentRow ok={has("BAP")} label="BAST" />
            <DocumentRow ok={has("INVOICE")} label="Invoiced" />
            <DocumentRow ok={has("PAYMENT_RECEIPT")} label="Paid" />
        </>
    );
}

// Helper component untuk detail order
function SalesOrderDetail({ order, role }: {
    order: SalesOrder, role: string
}) {
    const total = order.items.reduce((sum, item) => {
        const itemQty = new Decimal(item.qty.toString())
        const itemPrice = new Decimal(item.unitPrice.toString())
        return sum.plus(itemQty.times(itemPrice))
    }, new Decimal(0))

    const formatIDR = (n: number) =>
        new Intl.NumberFormat("id-ID", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(n)

    const isAdminOrSuper = role === "admin" || role === "super";

    return (
        <div className="bg-slate-50/90 dark:bg-slate-900/70 p-3.5 md:p-4 border-t border-slate-200/80 dark:border-slate-800 font-sans">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-3.5">
                {/* Customer Details */}
                <div className="bg-white dark:bg-slate-800/90 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                    <h4 className="font-semibold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <UserCheck2Icon className="h-3.5 w-3.5 text-blue-600" />
                        <span>Pelanggan</span>
                    </h4>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{order.customer.name}</p>
                    {order.customer.branch && (
                        <p className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                            Cabang: {order.customer.branch}
                        </p>
                    )}
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 whitespace-normal">
                        {order.customer.address || "Alamat belum diisi"}
                    </p>
                </div>

                {/* Order Info */}
                <div className="bg-white dark:bg-slate-800/90 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70 space-y-1.5">
                    <h4 className="font-semibold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Info Kontrak SO
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="capitalize text-[10px] px-2 py-0">
                            {order.type.toLowerCase()}
                        </Badge>
                        {order.type === "SUPPORT" && (
                            <Badge variant="secondary" className="bg-rose-50 text-rose-700 border-rose-200 text-[10px] px-2 py-0">
                                Support / No Charge
                            </Badge>
                        )}
                    </div>
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Tgl SO: {format(new Date(order.soDate), "dd MMM yyyy")}
                    </p>
                    {isAdminOrSuper && (
                        <div className="pt-1 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                            <span className="text-[11px] text-slate-500">Total Kontrak:</span>
                            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                Rp {formatIDR(total.toNumber())}
                            </span>
                        </div>
                    )}
                </div>

                {/* Document Status */}
                <div className="bg-white dark:bg-slate-800/90 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70 space-y-1.5">
                    <h4 className="font-semibold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Kelengkapan Dokumen
                    </h4>
                    {Array.isArray(order.documents) && order.documents.length > 0 ? (
                        <ul className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-xs">
                            {renderDocumentStatus(order.documents)}
                        </ul>
                    ) : (
                        <p className="text-[11px] text-slate-400 italic">Belum ada dokumen</p>
                    )}
                </div>

                {/* Quick Actions & Cancel */}
                <div className="bg-white dark:bg-slate-800/90 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700/70 flex flex-col justify-between gap-2">
                    <div>
                        <h4 className="font-semibold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                            Tindakan Cepat
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                            <Button variant="outline" size="sm" className="text-[11px] h-7 px-2.5 rounded-lg">
                                <FileTextIcon className="h-3 w-3 mr-1" />
                                Dokumen
                            </Button>
                            <Button variant="outline" size="sm" className="text-[11px] h-7 px-2.5 rounded-lg">
                                <ReceiptText className="h-3 w-3 mr-1" />
                                Invoice
                            </Button>
                        </div>
                    </div>
                    <div className="flex justify-end pt-1">
                        <CancelSOButton
                            id={order.id}
                            disabled={order.status === "PAID" || order.status === "PARTIALLY_PAID"}
                        />
                    </div>
                </div>
            </div>

            {/* Order Items */}
            <div>
                <h4 className="font-semibold text-xs text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                    <ShoppingCartIcon className="h-3.5 w-3.5 text-blue-600" />
                    <span>Rincian Item Sales Order ({order.items.length})</span>
                </h4>
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 overflow-hidden">
                    <div className="hidden md:block">
                        <Table>
                            <TableHeader className="bg-slate-50 dark:bg-slate-800/80">
                                <TableRow>
                                    <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-slate-500 h-8 py-1.5 px-3">Produk / Jasa</TableHead>
                                    <TableHead className="text-right font-semibold text-[11px] uppercase tracking-wider text-slate-500 h-8 py-1.5 px-3">Qty</TableHead>

                                    {isAdminOrSuper && (
                                        <>
                                            <TableHead className="text-right font-semibold text-[11px] uppercase tracking-wider text-slate-500 h-8 py-1.5 px-3">Harga Satuan</TableHead>
                                            <TableHead className="text-right font-semibold text-[11px] uppercase tracking-wider text-slate-500 h-8 py-1.5 px-3">Subtotal</TableHead>
                                        </>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {order.items.map((item) => {
                                    const itemQty = new Decimal(item.qty.toString())
                                    const itemPrice = new Decimal(item.unitPrice.toString())
                                    const subtotal = itemQty.times(itemPrice)

                                    return (
                                        <TableRow key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <TableCell className="py-2 px-3 whitespace-normal">
                                                <p className="font-medium text-xs text-slate-800 dark:text-slate-100">{item.name}</p>
                                                {item.description && (
                                                    <p className="text-[11px] text-slate-500 line-clamp-1">
                                                        {item.description}
                                                    </p>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right py-2 px-3 text-xs tabular-nums">
                                                {item.qty} {item.uom && <Badge variant="outline" className="ml-1 text-[10px] px-1.5 py-0">{item.uom}</Badge>}
                                            </TableCell>

                                            {isAdminOrSuper && (
                                                <>
                                                    <TableCell className="text-right font-medium text-xs py-2 px-3 tabular-nums text-slate-700 dark:text-slate-300">
                                                        Rp {formatIDR(itemPrice.toNumber())}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400 text-xs py-2 px-3 tabular-nums">
                                                        Rp {formatIDR(subtotal.toNumber())}
                                                    </TableCell>
                                                </>
                                            )}
                                        </TableRow>
                                    )
                                })}

                                {isAdminOrSuper && (
                                    <TableRow className="bg-slate-50/80 dark:bg-slate-800/60">
                                        <TableCell colSpan={3} className="text-right font-semibold text-xs py-2 px-3 text-slate-600 dark:text-slate-300">
                                            Total Nilai SO
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 py-2 px-3 tabular-nums">
                                            Rp {formatIDR(total.toNumber())}
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Mobile view for order items */}
                    <div className="md:hidden p-2.5 space-y-2">
                        {order.items.map((item) => {
                            const itemQty = new Decimal(item.qty.toString())
                            const itemPrice = new Decimal(item.unitPrice.toString())
                            const subtotal = itemQty.times(itemPrice)

                            return (
                                <div key={item.id} className="border border-slate-200/70 dark:border-slate-700 rounded-lg p-2.5 bg-white dark:bg-slate-900">
                                    <p className="font-semibold text-xs text-slate-800 dark:text-slate-100">{item.name}</p>
                                    {item.description && (
                                        <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                                            {item.description}
                                        </p>
                                    )}
                                    <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                                        <span className="text-slate-500">
                                            {item.qty} {item.uom || "unit"} {isAdminOrSuper && `× Rp ${formatIDR(itemPrice.toNumber())}`}
                                        </span>
                                        {isAdminOrSuper && (
                                            <span className="font-bold text-emerald-600 tabular-nums">
                                                Rp {formatIDR(subtotal.toNumber())}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>
        </div>
    )
}

function PRItemsDialog({ prItemsWithInfo }: { prItemsWithInfo: any[] }) {
    const [isOpen, setIsOpen] = React.useState(false);

    if (prItemsWithInfo.length === 0) return null;

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger 
                className="hover:underline cursor-pointer text-xs text-muted-foreground focus:outline-none mt-1 inline-block"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsOpen(true);
                }}
            >
                {prItemsWithInfo.length} item{prItemsWithInfo.length !== 1 ? "s" : ""}
            </DialogTrigger>
            <DialogContent 
                className="max-w-xl max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <DialogHeader>
                    <DialogTitle>Detail Item PR</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 overflow-y-auto pr-2" style={{ maxHeight: 'calc(80vh - 100px)' }}>
                    <div className="space-y-2">
                        {prItemsWithInfo.map((item, idx) => (
                            <div key={idx} className="flex flex-col text-sm bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border gap-1">
                                <div className="flex justify-between items-start">
                                    <span className="font-medium">{item.name}</span>
                                    <span className="font-semibold shrink-0 ml-4 text-green-600">
                                        Rp {new Intl.NumberFormat("id-ID").format(item.total.toNumber())}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center text-xs text-muted-foreground">
                                    <span>
                                        {item.qty} {item.uom} &times; Rp {new Intl.NumberFormat("id-ID").format(item.unitPrice.toNumber())}
                                    </span>
                                    <span className="font-mono bg-muted px-2 py-1 rounded">
                                        {item.nomorPr}
                                    </span>
                                </div>
                                {item.status && (
                                    <div className="flex justify-end mt-1">
                                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${
                                            item.status === 'DRAFT' ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300' :
                                            item.status === 'SUBMITTED' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                                            item.status === 'APPROVED' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                                            item.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                                            'bg-slate-100 text-slate-600'
                                        }`}>
                                            {item.status.charAt(0).toUpperCase() + item.status.slice(1).toLowerCase()}
                                        </span>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function LPPItemsDialog({ lppItems }: { lppItems: any[] }) {
    const [isOpen, setIsOpen] = React.useState(false);

    if (lppItems.length === 0) return null;

    const formatIDR = (n: number) =>
        new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger
                className="hover:underline cursor-pointer text-xs text-muted-foreground focus:outline-none mt-1 inline-block"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsOpen(true);
                }}
            >
                {lppItems.length} rincian LPP
            </DialogTrigger>
            <DialogContent
                className="max-w-xl max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <DialogHeader>
                    <DialogTitle>Detail Rincian LPP</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 overflow-y-auto pr-2" style={{ maxHeight: 'calc(80vh - 100px)' }}>
                    <div className="space-y-2">
                        {lppItems.map((item, idx) => (
                            <div key={idx} className="flex flex-col text-sm bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border gap-1">
                                <div className="flex justify-between items-start">
                                    <span className="font-medium">{item.keterangan || item.productName || "Item"}</span>
                                    <span className="font-semibold shrink-0 ml-4 text-green-600">
                                        Rp {formatIDR(item.jumlah.toNumber())}
                                    </span>
                                </div>
                                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                                    {item.productName && <span>{item.productName}</span>}
                                    <span>{item.tanggalTransaksi ? format(new Date(item.tanggalTransaksi), "dd MMM yyyy") : "-"}</span>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                    <span className="font-mono bg-muted px-2 py-1 rounded">{item.nomorLpp}</span>
                                    <span className="flex items-center gap-1">
                                        {item.nomorBukti && item.nomorBukti !== "-" && (
                                            <span className="font-mono bg-muted px-2 py-1 rounded">Bukti: {item.nomorBukti}</span>
                                        )}
                                        <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
                                            {item.jenisPembayaran || "-"}
                                        </span>
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

export function SalesOrderTable({
    salesOrders: initialSalesOrders,
    isLoading,
    onDeleteSuccess,
    role,
    highlightId,
    userEmail,
}: SalesOrderTableProps) {
    const [sorting, setSorting] = React.useState<SortingState>([])
    const [expanded, setExpanded] = React.useState<ExpandedState>({})

    const rowRefs = React.useRef<{ [key: string]: HTMLTableRowElement | null }>({});
    const [salesOrders, setSalesOrders] = React.useState<SalesOrder[]>(initialSalesOrders)
    const pdfActions = usePdfActions()
    const router = useRouter();
    const [summaryExpanded, setSummaryExpanded] = React.useState(false);
    const [expandedItems, setExpandedItems] = React.useState<{ [key: string]: boolean }>({});
    const [summaryTotals, setSummaryTotals] = React.useState({
        totalSales: new Decimal(0),
        totalPR: new Decimal(0),
        totalUangMuka: new Decimal(0),
        totalLPP: new Decimal(0),
        profit: new Decimal(0),
        profitMargin: 0,
        totalOrders: 0,
        validOrdersCount: 0
    });

    const isAdminOrSuper = role === "admin" || role === "super";

    const toggleItemsExpanded = (orderId: string) => {
        setExpandedItems(prev => ({
            ...prev,
            [orderId]: !prev[orderId]
        }));
    };

    // Function untuk menghitung summary totals
    const calculateSummaryTotals = React.useCallback((orders: SalesOrder[]) => {
        const validOrders = orders.filter(order =>
            order.status !== 'DRAFT' && order.status !== 'CANCELLED'
        );

        // Hitung total sales dari items
        const totalSales = validOrders.reduce((sum, order) => {
            const orderTotal = order.items.reduce((orderSum, item) => {
                const itemQty = new Decimal(item.qty ?? 0);
                const itemPrice = new Decimal(item.unitPrice ?? 0);
                return orderSum.plus(itemQty.times(itemPrice));
            }, new Decimal(0));
            return sum.plus(orderTotal);
        }, new Decimal(0));

        // Hitung total PR dari semua SPK
        const totalPR = validOrders.reduce((sum, order) => {
            const orderPR = order.spk?.reduce((spkSum, spk) => {
                const spkPR = spk.purchaseRequest?.reduce((prSum, pr) => {
                    const prTotal = pr.details?.reduce((detailSum, detail) => {
                        return detailSum.plus(new Decimal(detail.estimasiTotalHarga ?? 0));
                    }, new Decimal(0)) ?? new Decimal(0);
                    return prSum.plus(prTotal);
                }, new Decimal(0)) ?? new Decimal(0);
                return spkSum.plus(spkPR);
            }, new Decimal(0)) ?? new Decimal(0);
            return sum.plus(orderPR);
        }, new Decimal(0));

        // Hitung total uang muka
        const totalUangMuka = validOrders.reduce((sum, order) => {
            const orderUM = order.spk?.reduce((spkSum, spk) => {
                const spkUM = spk.purchaseRequest?.reduce((prSum, pr) => {
                    const prUM = pr.uangMuka?.reduce((umSum, um) => {
                        return umSum.plus(new Decimal(um.jumlah ?? 0));
                    }, new Decimal(0)) ?? new Decimal(0);
                    return prSum.plus(prUM);
                }, new Decimal(0)) ?? new Decimal(0);
                return spkSum.plus(spkUM);
            }, new Decimal(0)) ?? new Decimal(0);
            return sum.plus(orderUM);
        }, new Decimal(0));

        // Hitung total LPP (realisasi biaya)
        const totalLPP = validOrders.reduce((sum, order) => {
            const orderLPP = order.spk?.reduce((spkSum, spk) => {
                const spkLPP = spk.purchaseRequest?.reduce((prSum, pr) => {
                    const prLPP = pr.uangMuka?.reduce((umSum, um) => {
                        const umLPP = um.pertanggungjawaban?.reduce((pjSum, pj) => {
                            return pjSum.plus(new Decimal(pj.totalBiaya ?? 0));
                        }, new Decimal(0)) ?? new Decimal(0);
                        return umSum.plus(umLPP);
                    }, new Decimal(0)) ?? new Decimal(0);
                    return prSum.plus(prLPP);
                }, new Decimal(0)) ?? new Decimal(0);
                return spkSum.plus(spkLPP);
            }, new Decimal(0)) ?? new Decimal(0);
            return sum.plus(orderLPP);
        }, new Decimal(0));

        const profit = totalSales.minus(totalLPP);
        const profitMargin = totalSales.isZero() ? 0 : profit.div(totalSales).times(100).toNumber();

        setSummaryTotals({
            totalSales,
            totalPR,
            totalUangMuka,
            totalLPP,
            profit,
            profitMargin,
            totalOrders: orders.length,
            validOrdersCount: validOrders.length
        });
    }, []);


    // Filter salesOrders berdasarkan role
    const filteredSalesOrders = React.useMemo(() => {
        if (isAdminOrSuper) {
            // Tampilkan semua data untuk admin/super
            return initialSalesOrders;
        } else {
            // Filter out status tertentu untuk non-admin/super
            const restrictedStatuses = ["BAST", "PARTIALLY_INVOICED", "INVOICED", "PARTIALLY_PAID", "PAID", "CANCELLED"];
            return initialSalesOrders.filter(order =>
                !restrictedStatuses.includes(order.status)
            );
        }
    }, [initialSalesOrders, isAdminOrSuper]);

    // Update salesOrders dengan data yang sudah difilter
    React.useEffect(() => {
        setSalesOrders(filteredSalesOrders);
        calculateSummaryTotals(filteredSalesOrders);
    }, [filteredSalesOrders, calculateSummaryTotals]);

    // Highlight effect
    React.useEffect(() => {
        if (!highlightId) return;

        const highlightElement = rowRefs.current[highlightId];
        if (!highlightElement) return;

        const SCROLL_DELAY = 300;
        const HIGHLIGHT_DURATION = 5000;
        const ANIMATION_CLASSES = [
            "bg-yellow-200",
            "dark:bg-yellow-900",
            "animate-pulse",
            "ring-2",
            "ring-yellow-400",
            "ring-offset-2",
            "transition-all",
            "duration-500"
        ];

        // Delay kecil supaya DOM siap
        const scrollTimer = setTimeout(() => {
            highlightElement.scrollIntoView({
                behavior: "smooth",
                block: "center",
                inline: "nearest"
            });
        }, SCROLL_DELAY);

        // Tambahkan highlight animasi
        highlightElement.classList.add(...ANIMATION_CLASSES);

        // Hapus highlight + bersihkan URL
        const cleanupTimer = setTimeout(() => {
            highlightElement.classList.remove(...ANIMATION_CLASSES);

            // Tambahkan sedikit smoothing setelah animasi
            highlightElement.classList.add("transition-colors", "duration-300");

            // Hapus highlightId dari URL tanpa reload
            const params = new URLSearchParams(window.location.search);
            params.delete("highlightId");
            const newUrl = params.toString()
                ? `${window.location.pathname}?${params.toString()}`
                : window.location.pathname;

            window.history.replaceState({}, "", newUrl);

        }, HIGHLIGHT_DURATION);

        return () => {
            clearTimeout(scrollTimer);
            clearTimeout(cleanupTimer);
            highlightElement.classList.remove(...ANIMATION_CLASSES);
        };
    }, [highlightId]);

    const handleDeleteSuccess = React.useCallback((deletedOrderId: string) => {
        setSalesOrders(prevOrders => {
            const newOrders = prevOrders.filter(order => order.id !== deletedOrderId)
            return newOrders
        })

        // Panggil callback onDeleteSuccess jika ada
        if (onDeleteSuccess) {
            onDeleteSuccess(deletedOrderId);
        }
    }, [onDeleteSuccess])



    const columns: ColumnDef<SalesOrder>[] = React.useMemo(() => {
        const baseColumns: ColumnDef<SalesOrder>[] = [
            {
                accessorKey: "soNumber",
                header: ({ column }) => (
                    <DataTableColumnHeader column={column} title="No. SO & Tgl" className="text-[11px]" />
                ),
                cell: ({ row }) => {
                    const order = row.original
                    const isSupport = order.type === "SUPPORT"

                    return (
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                                <span
                                    className={cn(
                                        "h-2 w-2 rounded-full shrink-0",
                                        isSupport ? "bg-rose-500" : "bg-blue-600"
                                    )}
                                />
                                <p className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100 tracking-tight">
                                    {order.soNumber}
                                </p>
                                {isSupport && (
                                    <span className="inline-flex items-center rounded bg-rose-50 dark:bg-rose-950/60 px-1 py-0 text-[9px] text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-semibold uppercase">
                                        Support
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 pl-3.5">
                                {format(new Date(order.soDate), "dd MMM yyyy")}
                            </p>
                            {order.spk && order.spk.length > 0 && (
                                <div className="pl-3.5 pt-0.5 flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
                                    {order.spk.map((s) => (
                                        <Link
                                            key={s.id}
                                            href={`${getBasePathSPK(role)}?search=${encodeURIComponent(s.spkNumber)}`}
                                            className="text-[10px] bg-amber-50/90 text-amber-700 hover:bg-amber-100 hover:text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800 px-1.5 py-0.5 rounded border border-amber-200/80 font-medium transition-colors inline-flex items-center gap-1"
                                        >
                                            <FaToolbox className="h-2 w-2 shrink-0" />
                                            <span>{s.spkNumber}</span>
                                        </Link>
                                    ))}
                                </div>
                            )}
                        </div>
                    )
                },
            },
            {
                accessorKey: "project.name",
                header: ({ column }) => (
                    <DataTableColumnHeader column={column} title="Proyek & Pelanggan" className="text-[11px]" />
                ),
                cell: ({ row }) => {
                    const order = row.original
                    const projectName = order.project?.name || "Tanpa Nama Proyek"
                    const customerText = `${order.customer.name}${order.customer.branch ? ` • ${order.customer.branch}` : ""}`
                    return (
                        <div className="space-y-0.5 min-w-0">
                            <p
                                className="font-semibold text-xs text-slate-800 dark:text-slate-100 line-clamp-1 leading-snug"
                                title={projectName}
                            >
                                {projectName}
                            </p>
                            <p
                                className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 leading-snug"
                                title={customerText}
                            >
                                {customerText}
                            </p>
                        </div>
                    )
                },
            },
            {
                accessorKey: "status",
                header: ({ column }) => (
                    <DataTableColumnHeader column={column} title="Status" className="text-[11px]" />
                ),
                cell: ({ row }) => {
                    const order = row.original;
                    const docs = Array.isArray(order?.documents) ? order.documents : [];
                    const has = (t: "QUOTATION" | "PO" | "BAP" | "INVOICE" | "PAYMENT_RECEIPT") =>
                        docs.some((d) => d.docType === t);

                    if (has("PAYMENT_RECEIPT")) {
                        return (
                            <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600 shrink-0" />
                                <span>Paid</span>
                            </span>
                        );
                    }

                    if (has("INVOICE")) {
                        return (
                            <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800">
                                <ReceiptText className="h-3 w-3 text-sky-600 shrink-0" />
                                <span>Invoiced</span>
                            </span>
                        );
                    }

                    const status = (order?.status ?? "DRAFT") as OrderStatus;
                    const config = statusConfig[status] || statusConfig.DRAFT;

                    return (
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${config.className}`}>
                            <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${config.dotColor}`} />
                            <span className="truncate">{config.label}</span>
                        </span>
                    );
                },
            },
        ]

        // Kondisional kolom Total hanya untuk admin & super
        if (isAdminOrSuper) {
            baseColumns.push({
                id: "total",
                header: ({ column }) => (
                    <DataTableColumnHeader column={column} title="Nilai SO" className="text-right justify-end text-[11px]" />
                ),
                cell: ({ row }) => {
                    const order = row.original
                    const total = order.items.reduce((sum, item) => {
                        const itemQty = new Decimal(item.qty ?? 0)
                        const itemPrice = new Decimal(item.unitPrice ?? 0)
                        return sum.plus(itemQty.times(itemPrice))
                    }, new Decimal(0))

                    const formatted = new Intl.NumberFormat("id-ID", {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                    }).format(total.toNumber())

                    return (
                        <div className="text-right space-y-0.5">
                            <p className="font-bold text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                                Rp {formatted}
                            </p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500">
                                {order.items.length} item
                            </p>
                        </div>
                    )
                },
            })
        }

        if (isAdminOrSuper) {
            baseColumns.push({
                id: "totalPR",
                header: ({ column }) => (
                    <DataTableColumnHeader column={column} title="Estimasi PR" className="text-right justify-end text-[11px]" />
                ),
                cell: ({ row }) => {
                    const order = row.original as SalesOrder;

                    const prItemsWithInfo = order.spk?.flatMap(spk =>
                        spk.purchaseRequest?.flatMap(pr =>
                            (pr.details ?? []).map((detail: any) => ({
                                nomorPr: pr.nomorPr,
                                status: pr.status,
                                name: detail.product?.name || detail.catatanItem || detail.keterangan || "Item",
                                qty: new Decimal(detail.jumlah ?? 0).toNumber(),
                                uom: detail.satuan ?? "",
                                unitPrice: new Decimal(detail.estimasiHargaSatuan ?? 0),
                                total: new Decimal(detail.estimasiTotalHarga ?? 0)
                            }))
                        ) ?? []
                    ) ?? [];

                    const totalPR = prItemsWithInfo.reduce((sum, item) => sum.plus(item.total), new Decimal(0));

                    const totalSales = order.items.reduce((sum, item) => {
                        const itemQty = new Decimal(item.qty ?? 0);
                        const itemPrice = new Decimal(item.unitPrice ?? 0);
                        return sum.plus(itemQty.times(itemPrice));
                    }, new Decimal(0));

                    if (totalPR.isZero()) {
                        return <div className="text-right text-[11px] text-slate-300 dark:text-slate-600">—</div>;
                    }

                    let colorClass = "text-slate-800 dark:text-slate-200";
                    if (!totalSales.isZero()) {
                        if (totalPR.gt(totalSales)) {
                            colorClass = "text-rose-600 dark:text-rose-400";
                        } else if (totalPR.div(totalSales).gte(0.8)) {
                            colorClass = "text-amber-600 dark:text-amber-400";
                        }
                    }

                    const formatted = new Intl.NumberFormat("id-ID", {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                    }).format(totalPR.toNumber());

                    const marginPercent = totalSales.isZero() ? "0" : totalPR.div(totalSales).times(100).toFixed(0);

                    return (
                        <div className="text-right space-y-0.5">
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <p className={`font-bold text-xs tabular-nums ${colorClass}`}>
                                            Rp {formatted}
                                        </p>
                                    </TooltipTrigger>
                                    <TooltipContent className="text-xs">
                                        <span>
                                            Rasio PR: {marginPercent}% dari nilai SO.<br />
                                            • 0–80%: Aman<br />
                                            • 80–100%: Tipis (Kuning)<br />
                                            • &gt;100%: Overbudget (Merah)
                                        </span>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                            <div className="flex justify-end w-full">
                                <PRItemsDialog prItemsWithInfo={prItemsWithInfo} />
                            </div>
                        </div>
                    );
                },
            });
        }

        if (isAdminOrSuper) {
            baseColumns.push({
                id: "pertanggungjawaban",
                header: ({ column }) => (
                    <DataTableColumnHeader column={column} title="Realisasi LPP" className="text-right justify-end text-[11px]" />
                ),
                cell: ({ row }) => {
                    const order = row.original as SalesOrder;

                    const allPJ = order.spk?.flatMap(spk =>
                        spk.purchaseRequest?.flatMap(pr =>
                            pr.uangMuka?.flatMap(um =>
                                (um.pertanggungjawaban ?? []).filter(pj => (pj.details?.length ?? 0) > 0)
                            ) ?? []
                        ) ?? []
                    ) ?? [];

                    if (allPJ.length === 0) {
                        return <div className="text-right text-[11px] text-slate-300 dark:text-slate-600">—</div>;
                    }

                    const totalBiaya = allPJ.reduce((sum, pj) => sum.plus(new Decimal(pj.totalBiaya ?? 0)), new Decimal(0));
                    const totalSisa = allPJ.reduce((sum, pj) => sum.plus(new Decimal(pj.sisaUangDikembalikan ?? 0)), new Decimal(0));

                    const totalSales = order.items.reduce(
                        (sum, item) => sum.plus(new Decimal(item.qty ?? 0).times(new Decimal(item.unitPrice ?? 0))),
                        new Decimal(0)
                    );

                    let colorClass = "text-emerald-600 dark:text-emerald-400";
                    if (!totalSales.isZero()) {
                        if (totalBiaya.gt(totalSales)) colorClass = "text-rose-600 dark:text-rose-400";
                        else if (totalBiaya.div(totalSales).gte(0.8)) colorClass = "text-amber-600 dark:text-amber-400";
                    }

                    const formattedBiaya = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(totalBiaya.toNumber());
                    const formattedSisa = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(totalSisa.toNumber());

                    const marginPercent = totalSales.isZero() ? "0" : totalBiaya.div(totalSales).times(100).toFixed(0);

                    const lppItems = allPJ.flatMap((pj: any) =>
                        (pj.details ?? []).map((d: any) => ({
                            nomorLpp: pj.nomor || "-",
                            keterangan: d.keterangan || "-",
                            tanggalTransaksi: d.tanggalTransaksi,
                            jumlah: new Decimal(d.jumlah ?? 0),
                            nomorBukti: d.nomorBukti || "-",
                            jenisPembayaran: d.jenisPembayaran || "-",
                            productName: d.product?.name,
                        }))
                    );

                    return (
                        <div className="text-right space-y-0.5">
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <div>
                                            <p className={`font-bold text-xs tabular-nums ${colorClass} text-right`}>
                                                Rp {formattedBiaya}
                                            </p>
                                            <p className="text-[10px] text-slate-400 dark:text-slate-500 text-right tabular-nums">
                                                Sisa: Rp {formattedSisa}
                                            </p>
                                        </div>
                                    </TooltipTrigger>
                                    <TooltipContent className="text-xs">
                                        <span>
                                            Realisasi biaya LPP: {marginPercent}% dari nilai SO.<br />
                                            • 0–80%: Aman (Hijau)<br />
                                            • 80–100%: Tipis (Kuning)<br />
                                            • &gt;100%: Overbudget (Merah)
                                        </span>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                            <div className="flex justify-end w-full">
                                <LPPItemsDialog lppItems={lppItems} />
                            </div>
                        </div>
                    );
                },
            });
        }

        if (isAdminOrSuper) {
            baseColumns.push({
                id: "trend",
                header: ({ column }) => (
                    <DataTableColumnHeader column={column} title="Rasio" className="text-center justify-center text-[11px]" />
                ),
                cell: ({ row }) => <TrendCell order={row.original} />,
            });
        }

        // Kolom actions tetap ada untuk semua role - Compact agar muat 100% di laptop
        baseColumns.push({
            id: "actions",
            header: () => <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 pr-2">Aksi</span>,
            cell: ({ row }) => {
                const order = row.original
                const hasSPK = order.spk && order.spk.length > 0;
                const isLockedSPK = hasSPK && ["BAST", "PARTIALLY_INVOICED", "INVOICED", "PARTIALLY_PAID", "PAID", "CANCELLED"].includes(order.status);

                return (
                    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                        {/* Button Create / Cek SPK */}
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <span>
                                        <Button
                                            variant="default"
                                            size="sm"
                                            disabled={isLockedSPK}
                                            onClick={() =>
                                                hasSPK
                                                    ? router.push(`${getBasePathSPK(role)}?search=${encodeURIComponent(order.spk?.[0].spkNumber || "")}&page=1`)
                                                    : router.push(`${getBasePathSPK(role)}/create/${order.id}`)
                                            }
                                            className={cn(
                                                "h-7 px-2 text-[11px] font-semibold rounded-md shadow-none transition-colors",
                                                hasSPK
                                                    ? isLockedSPK
                                                        ? "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed"
                                                        : "bg-emerald-600 hover:bg-emerald-700 text-white"
                                                    : "bg-blue-600 hover:bg-blue-700 text-white"
                                            )}
                                        >
                                            {hasSPK ? (isLockedSPK ? "SPK" : "Cek SPK") : "+ SPK"}
                                        </Button>
                                    </span>
                                </TooltipTrigger>
                                <TooltipContent className="text-xs">
                                    {hasSPK
                                        ? isLockedSPK
                                            ? "SPK sudah ditutup/diproses lebih lanjut"
                                            : "Lihat SPK untuk Sales Order ini"
                                        : "Buat SPK baru untuk Sales Order ini"}
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>

                        {isAdminOrSuper && (
                            <>
                                {/* Button Create Quotation */}
                                <TooltipProvider>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => router.push(`/admin-area/sales/quotation/create/${order.id}`)}
                                                className="h-7 px-2 text-[11px] font-semibold rounded-md border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                                            >
                                                + Quot
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent className="text-xs">
                                            Buat Quotation dari Sales Order ini
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>

                                {/* Button Preview PDF */}
                                <TooltipProvider>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => pdfActions.handlePreview(order)}
                                                className="h-7 px-2 text-[11px] font-medium rounded-md border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                            >
                                                <EyeIcon className="h-3.5 w-3.5 mr-1 text-slate-500" />
                                                PDF
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent className="text-xs">
                                            Preview & Cetak PDF Sales Order
                                        </TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            </>
                        )}

                        <ActionsCell
                            order={row.original}
                            onDeleteSuccess={handleDeleteSuccess}
                            role={role}
                            userEmail={userEmail}
                        />
                    </div>
                )
            },
        })

        return baseColumns
    }, [isAdminOrSuper, pdfActions, router, handleDeleteSuccess, role, userEmail])

    const table = useReactTable({
        data: salesOrders,
        columns,
        state: {
            expanded,
            sorting,
        },
        onExpandedChange: setExpanded,
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getExpandedRowModel: getExpandedRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getRowId: (row) => row.id,
    })

    return (
        <Card className="border-none shadow-none bg-transparent font-sans">
            <CardContent className="p-0">
                {/* Sales Order Summary untuk Admin/Super */}
                {(role === "admin" || role === "super") && (
                    <SalesOrderSummary
                        role={role}
                        summaryExpanded={summaryExpanded}
                        setSummaryExpanded={setSummaryExpanded}
                        summaryTotals={summaryTotals}
                    />
                )}

                {isLoading ? (
                    <>
                        {/* Mobile & Tablet Skeleton */}
                        <div className="lg:hidden space-y-2 p-2.5">
                            {[...Array(5)].map((_, i) => (
                                <div key={i} className="border border-slate-200/80 dark:border-slate-800 rounded-xl p-3 bg-white dark:bg-slate-900">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="space-y-1">
                                            <Skeleton className="h-3.5 w-28" />
                                            <Skeleton className="h-2.5 w-20" />
                                        </div>
                                        <Skeleton className="h-5 w-16 rounded-full" />
                                    </div>
                                    <Skeleton className="h-3 w-full mb-1" />
                                    <Skeleton className="h-3 w-2/3" />
                                </div>
                            ))}
                        </div>

                        {/* Desktop Skeleton */}
                        <div className="hidden lg:block space-y-2.5 p-4">
                            {[...Array(5)].map((_, i) => (
                                <div
                                    key={i}
                                    className="flex items-center space-x-4 py-2.5 px-3 border border-slate-100 dark:border-slate-800 rounded-lg"
                                >
                                    <div className="space-y-1.5 flex-grow">
                                        <Skeleton className="h-3.5 w-44" />
                                        <Skeleton className="h-2.5 w-32" />
                                    </div>
                                    <Skeleton className="h-5 w-20 rounded-full" />
                                    <Skeleton className="h-7 w-24 rounded-md" />
                                </div>
                            ))}
                        </div>
                    </>
                ) : (
                    <>
                        {/* Mobile & Tablet View */}
                        <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-2.5 p-2.5">
                            {salesOrders.map((order) => {
                                const hasSPK = order.spk && order.spk.length > 0;
                                const isLockedSPK = hasSPK && ["BAST", "PARTIALLY_INVOICED", "INVOICED", "PARTIALLY_PAID", "PAID", "CANCELLED"].includes(order.status);
                                const statusCfg = statusConfig[order.status as OrderStatus] || statusConfig.DRAFT;

                                return (
                                    <div
                                        key={order.id}
                                        className={cn(
                                            "border border-slate-200/80 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 transition-colors h-full flex flex-col shadow-2xs",
                                            highlightId === order.id ? "bg-yellow-50/80 border-yellow-300" : ""
                                        )}
                                    >
                                        <div className="p-3 flex-1 flex flex-col">
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0" />
                                                        <p className="font-mono font-bold text-xs text-slate-900 dark:text-white truncate">
                                                            {order.soNumber}
                                                        </p>
                                                    </div>
                                                    <p className="text-[11px] text-slate-500 pl-3.5">
                                                        {format(new Date(order.soDate), "dd MMM yyyy")}
                                                    </p>
                                                </div>
                                                <span className={cn(
                                                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0",
                                                    statusCfg.className
                                                )}>
                                                    <span className={`h-1.5 w-1.5 rounded-full ${statusCfg.dotColor}`} />
                                                    {statusCfg.label}
                                                </span>
                                            </div>

                                            <div className="space-y-0.5 text-xs mb-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                                                <p className="font-semibold text-slate-800 dark:text-slate-100 line-clamp-1">
                                                    {order.project?.name || "Tanpa Nama Proyek"}
                                                </p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                                    {order.customer.name} {order.customer.branch ? `• ${order.customer.branch}` : ""}
                                                </p>
                                            </div>

                                            {/* Detail Items untuk mobile */}
                                            <div className="space-y-1 text-[11px]">
                                                {order.items.slice(0, 2).map((item, idx) => {
                                                    const itemTotal = isAdminOrSuper ? item.qty * item.unitPrice : 0;
                                                    return (
                                                        <div key={idx} className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                                                            <span className="truncate flex-1">
                                                                {item.qty}× {item.name}
                                                            </span>
                                                            <span className="font-medium ml-2 shrink-0 tabular-nums text-slate-800 dark:text-slate-200">
                                                                {isAdminOrSuper ? `Rp ${itemTotal.toLocaleString("id-ID")}` : "***"}
                                                            </span>
                                                        </div>
                                                    );
                                                })}

                                                {expandedItems[order.id] && order.items.length > 2 && (
                                                    <>
                                                        {order.items.slice(2).map((item, idx) => {
                                                            const itemTotal = isAdminOrSuper ? item.qty * item.unitPrice : 0;
                                                            return (
                                                                <div key={idx + 2} className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                                                                    <span className="truncate flex-1">
                                                                        {item.qty}× {item.name}
                                                                    </span>
                                                                    <span className="font-medium ml-2 shrink-0 tabular-nums text-slate-800 dark:text-slate-200">
                                                                        {isAdminOrSuper ? `Rp ${itemTotal.toLocaleString("id-ID")}` : "***"}
                                                                    </span>
                                                                </div>
                                                            );
                                                        })}
                                                    </>
                                                )}

                                                {order.items.length > 2 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleItemsExpanded(order.id)}
                                                        className="flex items-center gap-1 text-blue-600 hover:text-blue-700 text-[11px] font-medium pt-0.5"
                                                    >
                                                        {expandedItems[order.id] ? (
                                                            <>
                                                                <ChevronUp className="h-3 w-3" />
                                                                Sembunyikan
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Plus className="h-3 w-3" />
                                                                +{order.items.length - 2} item lainnya
                                                            </>
                                                        )}
                                                    </button>
                                                )}
                                            </div>

                                            {isAdminOrSuper && (
                                                <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                                                    <span className="text-[11px] font-semibold text-slate-500">Total Nilai SO</span>
                                                    <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs tabular-nums">
                                                        Rp {order.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0).toLocaleString("id-ID")}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Actions untuk mobile */}
                                            <div className="mt-auto pt-2.5 flex items-center justify-end gap-1.5 border-t border-slate-100 dark:border-slate-800">
                                                <Button
                                                    variant="default"
                                                    size="sm"
                                                    disabled={isLockedSPK}
                                                    onClick={() =>
                                                        hasSPK
                                                            ? router.push(`${getBasePathSPK(role)}?search=${encodeURIComponent(order.spk?.[0].spkNumber || "")}&page=1`)
                                                            : router.push(`${getBasePathSPK(role)}/create/${order.id}`)
                                                    }
                                                    className={cn(
                                                        "h-7 px-2.5 text-[11px] font-semibold rounded-md shadow-none",
                                                        hasSPK
                                                            ? isLockedSPK
                                                                ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                                                                : "bg-emerald-600 hover:bg-emerald-700 text-white"
                                                            : "bg-blue-600 hover:bg-blue-700 text-white"
                                                    )}
                                                >
                                                    {hasSPK ? (isLockedSPK ? "SPK" : "Cek SPK") : "+ SPK"}
                                                </Button>

                                                {isAdminOrSuper && (
                                                    <>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => router.push(`/admin-area/sales/quotation/create/${order.id}`)}
                                                            className="h-7 px-2.5 text-[11px] font-semibold rounded-md border-emerald-200 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100"
                                                        >
                                                            + Quot
                                                        </Button>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => pdfActions.handlePreview(order)}
                                                            className="h-7 px-2 text-[11px] font-medium rounded-md border-slate-200 text-slate-700"
                                                        >
                                                            <EyeIcon className="h-3.5 w-3.5 mr-1 text-slate-500" />
                                                            PDF
                                                        </Button>
                                                    </>
                                                )}

                                                <ActionsCell
                                                    order={order}
                                                    onDeleteSuccess={handleDeleteSuccess}
                                                    role={role}
                                                    userEmail={userEmail}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop View (Compact 100% Zoom Laptop Fit) */}
                        <div className="hidden lg:block">
                            <Table>
                                <TableHeader className="bg-slate-50/90 dark:bg-slate-800/60">
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <TableRow key={headerGroup.id} className="border-b border-slate-200/80 dark:border-slate-800">
                                            {headerGroup.headers.map((header) => (
                                                <TableHead
                                                    key={header.id}
                                                    className={cn(
                                                        "h-9 py-2 px-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400",
                                                        getResponsiveHideClass(header.column.id)
                                                    )}
                                                >
                                                    {header.isPlaceholder
                                                        ? null
                                                        : flexRender(
                                                            header.column.columnDef.header,
                                                            header.getContext()
                                                        )}
                                                </TableHead>
                                            ))}
                                        </TableRow>
                                    ))}
                                </TableHeader>

                                <TableBody>
                                    {table.getRowModel().rows.length ? (
                                        table.getRowModel().rows.map((row) => (
                                            <React.Fragment key={row.id}>
                                                <TableRow
                                                    ref={(el) => {
                                                        const id = row.original?.id;
                                                        if (id) rowRefs.current[id] = el;
                                                    }}
                                                    data-row-id={row.original?.id}
                                                    data-state={row.getIsSelected() && "selected"}
                                                    className={cn(
                                                        "cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors border-b border-slate-100 dark:border-slate-800/70",
                                                        row.getIsExpanded() && "bg-blue-50/30 dark:bg-slate-800/50",
                                                        highlightId === row.original?.id ? "bg-yellow-100/80 dark:bg-yellow-900/40" : ""
                                                    )}
                                                    onClick={() => row.toggleExpanded(!row.getIsExpanded())}
                                                >
                                                    {row.getVisibleCells().map((cell) => (
                                                        <TableCell
                                                            key={cell.id}
                                                            className={cn(
                                                                "py-2.5 px-2.5 align-middle",
                                                                getResponsiveHideClass(cell.column.id)
                                                            )}
                                                        >
                                                            {flexRender(
                                                                cell.column.columnDef.cell,
                                                                cell.getContext()
                                                            )}
                                                        </TableCell>
                                                    ))}
                                                </TableRow>

                                                {row.getIsExpanded() && (
                                                    <TableRow key={`${row.id}-expanded`}>
                                                        <TableCell
                                                            colSpan={table.getVisibleLeafColumns().length}
                                                            className="p-0 border-b-2 border-blue-500/20"
                                                        >
                                                            <SalesOrderDetail
                                                                order={row.original}
                                                                role={role}
                                                            />
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                            </React.Fragment>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell
                                                colSpan={table.getVisibleLeafColumns().length}
                                                className="h-24 text-center text-slate-400 p-6"
                                            >
                                                <div className="flex flex-col items-center justify-center py-6">
                                                    <ShoppingCartIcon className="h-9 w-9 text-slate-300 dark:text-slate-600 mb-2" />
                                                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                                                        Tidak ada Sales Order ditemukan
                                                    </p>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </>
                )}

                {/* Single Shared PDF Preview Dialog */}
                <Dialog
                    open={pdfActions.pdfDialogOpen}
                    onOpenChange={pdfActions.setPdfDialogOpen}
                >
                    <DialogContent className="max-w-5xl gap-0 overflow-hidden p-0 sm:max-w-5xl">
                        <DialogHeader className="sr-only">
                            <DialogTitle>
                                Preview Sales Order - {pdfActions.selectedOrder?.soNumber || ""}
                            </DialogTitle>
                        </DialogHeader>
                        {pdfActions.selectedOrder && (
                            <SalesOrderPdfPreview formData={pdfActions.selectedOrder} />
                        )}
                    </DialogContent>
                </Dialog>
            </CardContent>
        </Card>
    );
}