"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    AlertCircle,
    FilePlus2,
    Users2,
    ArrowUpRight,
    ArrowDownRight,
    TrendingUp,
    CreditCard,
    Calendar,
    EyeOff,
    Eye,
    BarChart3,
    FileText,
    Receipt,
    ChevronLeft,
    ChevronRight,
    ImageIcon,
    Warehouse,
    Wallet,
    AlertTriangle,
    Layers,
    ShoppingCart,
    Truck,
    Hammer,
    Landmark,
    PieChart,
    RefreshCw,
} from "lucide-react";
import { SalesChart } from "./salesChart";
import { InvoiceChart } from "./invoiceChart";
import { MobileShortcut } from "@/components/mobile-shortcut";
import { ActiveEmployeesCard } from "./active-employees-card";
import { makeImageSrc } from "@/utils/makeImageSrc";

// =============================
// KONFIGURASI API BACKEND
// =============================
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

const ENDPOINTS = {
    customerCount: `${API_BASE}/api/master/customer/getCustomerCount`,
    customerList: `${API_BASE}/api/master/customer/getAllCustomers`,
    productCount: `${API_BASE}/api/master/product/getProductCount`,
    salesOrderCount: `${API_BASE}/api/salesOrder/getSalesOrderCount`,
    recentSalesOrders: `${API_BASE}/api/salesOrder/getRecentSalesOrders?take=5&order=desc`,
    salesStats: `${API_BASE}/api/salesOrder/getSalesStats`,
    dashboardAnalytics: `${API_BASE}/api/salesOrder/getDashboardAnalytics`,
    monthlySales: (customerId?: string) =>
        `${API_BASE}/api/salesOrder/getMonthlySales?months=12${customerId ? `&customerId=${customerId}` : ""}`,
    invoiceStats: `${API_BASE}/api/invoice/getInvoiceStats`,
    monthlyInvoice: (customerId?: string) =>
        `${API_BASE}/api/invoice/getMonthlyInvoice?months=12${customerId ? `&customerId=${customerId}` : ""}`,
    recentSPK: `${API_BASE}/api/spk/getRecentSPK?take=5`,
};

// =============================
// TIPE DATA
// =============================
interface CustomerMini {
    id: string;
    name: string;
}
interface ProjectMini {
    id: string;
    name: string;
}

type OrderStatus =
    | "DRAFT"
    | "CONFIRMED"
    | "IN_PROGRESS_SPK"
    | "FULFILLED"
    | "BAST"
    | "PARTIALLY_INVOICED"
    | "INVOICED"
    | "PARTIALLY_PAID"
    | "PAID"
    | "CANCELLED";

interface SalesOrderMini {
    id: string;
    soNumber: string;
    soDate: string;
    status: OrderStatus;
    grandTotal: string | number;
    customer?: CustomerMini | null;
    project?: ProjectMini | null;
}

interface SPKMini {
    id: string;
    spkNumber: string;
    spkDate: string;
    progress: number;
    progressComment: string | null;
    updatedAt: string;
    lastCommentAt: string | null;
    spkStatusClose: boolean;
    salesOrder: {
        soNumber: string;
        customer: {
            name: string;
            branch: string | null;
        } | null;
        project?: {
            id: string;
            name: string;
        } | null;
    } | null;
    team: {
        namaTeam: string;
    } | null;
    spkFieldReport?: Array<{
        id: string;
        reportedAt: string;
        photos: Array<{
            id: string;
            imageUrl: string;
        }>;
    }>;
}

interface SalesStats {
    totalThisMonth: number;
    totalLastMonth: number;
    pendingOrders: number;
    conversionRate: number;
    totalThisYear: number;
}

interface InvoiceStats {
    totalThisMonth: number;
    totalLastMonth: number;
    pendingInvoices: number;
    paidInvoices: number;
    totalThisYear: number;
    collectionRate: number;
}

interface MonthlySalesData {
    year: number;
    month: number;
    total: string;
    orderCount?: number;
    customerId?: string;
    customerName?: string;
}

interface MonthlyInvoiceData {
    year: number;
    month: number;
    total: string;
    paid_total: string;
    invoiceCount?: number;
    paidAmount?: string;
    customerId?: string;
    customerName?: string;
}

interface DashboardAnalytics {
    generatedAt: string;
    production: {
        soBreakdown: Array<{
            status: OrderStatus;
            count: number;
            totalValue: number;
        }>;
        topCustomers: Array<{
            customerId: string;
            name: string;
            orderCount: number;
            totalValue: number;
        }>;
        spkSummary: {
            total: number;
            open: number;
            closed: number;
            completionRate: number;
            avgActiveProgress: number;
            progressDistribution: {
                notStarted: number;
                earlyStage: number;
                lateStage: number;
                completedPendingClose: number;
            };
            activeSpkList: Array<{
                id: string;
                spkNumber: string;
                spkDate: string;
                progress: number;
                progressComment: string | null;
                updatedAt: string;
                teamName: string;
                soNumber: string;
                soValue: number;
                customerName: string;
                customerBranch: string | null;
                projectName: string;
            }>;
        };
        bapSummary: {
            total: number;
            breakdown: Array<{ status: string; count: number }>;
        };
    };
    inventory: {
        period: string | null;
        totalInventoryValue: number;
        totalSkuWithStock: number;
        totalBookedStock: number;
        lowStockCount: number;
        outOfStockCount: number;
        warehouses: Array<{
            warehouseId: string;
            code: string;
            name: string;
            isMain: boolean;
            isWip: boolean;
            skuCount: number;
            stockAkhir: number;
            availableStock: number;
            bookedStock: number;
            inventoryValue: number;
            sharePercent: number;
        }>;
        topValueItems: Array<{
            id: string;
            productCode: string;
            productName: string;
            unit: string;
            warehouseName: string;
            stockAkhir: number;
            availableStock: number;
            bookedStock: number;
            inventoryValue: number;
        }>;
        lowStockItems: Array<{
            id: string;
            productCode: string;
            productName: string;
            unit: string;
            warehouseName: string;
            stockAkhir: number;
            availableStock: number;
            bookedStock: number;
            inventoryValue: number;
        }>;
        purchasingSummary: {
            totalPoCount: number;
            totalPoValue: number;
            activePoCount: number;
            activePoValue: number;
            receivedPoCount: number;
            receivedPoValue: number;
            unverifiedPoCount: number;
            unverifiedPoValue: number;
            grTotalCount: number;
            grThisMonthCount: number;
            mrIssuedCount: number;
            mrPendingCount: number;
        };
        recentPOs: Array<{
            id: string;
            poNumber: string;
            orderDate: string;
            status: string;
            totalAmount: number;
            supplierName: string;
            warehouseName: string;
        }>;
        recentMRs: Array<{
            id: string;
            mrNumber: string;
            issuedDate: string;
            status: string;
            notes: string;
            warehouseName: string;
        }>;
    };
    finance: {
        cashAndBank: {
            totalCashAndBank: number;
            accounts: Array<{
                id: string;
                code: string;
                name: string;
                balance: number;
            }>;
        };
        incomeStatement: {
            revenue: number;
            cogs: number;
            grossProfit: number;
            grossMargin: number;
            expenses: number;
            netProfit: number;
            netMargin: number;
            mtdRevenue: number;
            mtdCogs: number;
            mtdExpenses: number;
            mtdNetProfit: number;
        };
        balanceSheet: {
            totalAssets: number;
            totalLiabilities: number;
            totalEquity: number;
        };
        receivables: {
            totalInvoiced: number;
            totalPaid: number;
            totalReceivable: number;
            unpaidInvoiceCount: number;
            paidInvoiceCount: number;
            overdueCount: number;
            overdueAmount: number;
            collectionRate: number;
            topUnpaidInvoices: Array<{
                id: string;
                invoiceNumber: string;
                invoiceDate: string;
                dueDate: string;
                grandTotal: number;
                balanceDue: number;
                status: string;
                soNumber: string;
                customerName: string;
                customerBranch: string | null;
            }>;
        };
        payables: {
            totalSupplierInvoiced: number;
            totalSupplierPaid: number;
            totalPayable: number;
            unpaidSupplierCount: number;
        };
        operationalAndProject: {
            prCompletedCount: number;
            prPendingCount: number;
            totalUangMukaDisbursed: number;
            uangMukaCount: number;
            totalOperationalExpense: number;
            operationalExpenseCount: number;
            mtdOperationalExpense: number;
        };
    };
}

const toNumber = (v: unknown) =>
    typeof v === "number" && isFinite(v) ? v : parseFloat(String(v)) || 0;

async function loadSalesStats(): Promise<SalesStats> {
    const res = await fetch(ENDPOINTS.salesStats, { credentials: "include" });
    if (!res.ok) {
        return {
            totalThisMonth: 0,
            totalLastMonth: 0,
            pendingOrders: 0,
            conversionRate: 0,
            totalThisYear: 0,
        };
    }
    const json = await res.json();

    return {
        totalThisMonth: toNumber(json.mtd ?? 0),
        totalLastMonth: toNumber(json.lastMonth ?? 0),
        totalThisYear: toNumber(json.ytd ?? 0),
        pendingOrders: toNumber(json.pendingOrders ?? 0),
        conversionRate: toNumber(json.conversionRate ?? 0),
    };
}

async function loadInvoiceStats(): Promise<InvoiceStats> {
    const res = await fetch(ENDPOINTS.invoiceStats, { credentials: "include" });
    if (!res.ok) {
        return {
            totalThisMonth: 0,
            totalLastMonth: 0,
            pendingInvoices: 0,
            paidInvoices: 0,
            totalThisYear: 0,
            collectionRate: 0,
        };
    }
    const json = await res.json();

    return {
        totalThisMonth: toNumber(json.totalThisMonth ?? json.mtd ?? 0),
        totalLastMonth: toNumber(json.totalLastMonth ?? json.lastMonth ?? 0),
        pendingInvoices: toNumber(json.pendingInvoices ?? json.pending ?? 0),
        paidInvoices: toNumber(json.paidInvoices ?? json.paid ?? 0),
        totalThisYear: toNumber(json.totalThisYear ?? json.yearSummary ?? 0),
        collectionRate: toNumber(json.collectionRate ?? json.rate ?? 0),
    };
}

// =============================
// UTIL
// =============================
function formatIDR(value: string | number) {
    const n = typeof value === "string" ? Number(value) : value;
    if (Number.isNaN(n)) return String(value);
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(n);
}

function formatCompactIDR(value: number) {
    const abs = Math.abs(value);
    const sign = value < 0 ? "-" : "";
    if (abs >= 1_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000).toLocaleString("id-ID", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        })} M`;
    }
    if (abs >= 1_000_000) {
        return `${sign}Rp ${(abs / 1_000_000).toLocaleString("id-ID", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
        })} Jt`;
    }
    return formatIDR(value);
}

function formatDate(iso: string) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

const SO_STATUS_META: Record<
    OrderStatus,
    { label: string; badgeClass: string; barClass: string }
> = {
    DRAFT: {
        label: "Draft",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        barClass: "bg-slate-400",
    },
    CONFIRMED: {
        label: "Confirmed",
        badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
        barClass: "bg-indigo-500",
    },
    IN_PROGRESS_SPK: {
        label: "In Progress SPK",
        badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
        barClass: "bg-amber-500",
    },
    FULFILLED: {
        label: "SPK Closing",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
        barClass: "bg-blue-500",
    },
    BAST: {
        label: "BAST",
        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
        barClass: "bg-purple-500",
    },
    PARTIALLY_INVOICED: {
        label: "Partial Invoiced",
        badgeClass: "bg-cyan-50 text-cyan-700 border-cyan-200",
        barClass: "bg-cyan-500",
    },
    INVOICED: {
        label: "Invoiced",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
        barClass: "bg-sky-500",
    },
    PARTIALLY_PAID: {
        label: "Partial Paid",
        badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
        barClass: "bg-teal-500",
    },
    PAID: {
        label: "Paid (Lunas)",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        barClass: "bg-emerald-500",
    },
    CANCELLED: {
        label: "Cancelled",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
        barClass: "bg-rose-400",
    },
};

function StatusBadge({ status }: { status: OrderStatus }) {
    const meta = SO_STATUS_META[status] || {
        label: status,
        badgeClass: "bg-slate-100 text-slate-700",
    };
    return (
        <Badge
            variant="outline"
            className={`inline-flex items-center rounded-md px-2 py-0 text-[10px] font-semibold ${meta.badgeClass}`}
        >
            {meta.label}
        </Badge>
    );
}

// =============================
// KOMPONEN UTAMA DASHBOARD ANALITIK (PROPORTIONAL MODERN SAAS)
// =============================
export default function DashboardAwalSalesOrder() {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState("production");

    const [customerCount, setCustomerCount] = useState<number | null>(null);
    const [productCount, setProductCount] = useState<number | null>(null);
    const [salesOrderCount, setSalesOrderCount] = useState<number | null>(null);
    const [recentOrders, setRecentOrders] = useState<SalesOrderMini[]>([]);
    const [recentSpk, setRecentSpk] = useState<SPKMini[]>([]);
    const [salesStats, setSalesStats] = useState<SalesStats | null>(null);
    const [invoiceStats, setInvoiceStats] = useState<InvoiceStats | null>(null);
    const [analytics, setAnalytics] = useState<DashboardAnalytics | null>(null);

    const [monthlySalesAll, setMonthlySalesAll] = useState<MonthlySalesData[]>([]);
    const [monthlySalesFiltered, setMonthlySalesFiltered] = useState<MonthlySalesData[]>([]);
    const [monthlyInvoiceAll, setMonthlyInvoiceAll] = useState<MonthlyInvoiceData[]>([]);
    const [monthlyInvoiceFiltered, setMonthlyInvoiceFiltered] = useState<MonthlyInvoiceData[]>([]);

    const [hidden, setHidden] = useState(false);
    const toggleHidden = () => setHidden((prev) => !prev);

    const basePath = "/admin-area";
    const now = new Date();
    const monthName = now.toLocaleString("id-ID", { month: "short" });
    const currentYear = now.getFullYear();

    const bulanIndo = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "Mei",
        "Jun",
        "Jul",
        "Ags",
        "Sep",
        "Okt",
        "Nov",
        "Des",
    ];
    const lastMonthDate = new Date();
    lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
    const formattedLastMonth = `${bulanIndo[lastMonthDate.getMonth()]} ${lastMonthDate.getFullYear()}`;

    const displayMoney = (val: number | null | undefined, compact = false) => {
        if (val === null || val === undefined) return "-";
        if (hidden) return "Rp •••••••";
        return compact ? formatCompactIDR(val) : formatIDR(val);
    };

    const loadAllDashboardData = async (isManualRefresh = false) => {
        if (isManualRefresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const fetchJson = async (url: string) => {
                const res = await fetch(url, { credentials: "include" });
                if (!res.ok) throw new Error(`Gagal memuat ${url}`);
                return res.json();
            };

            const [
                cstJson,
                prdJson,
                soJson,
                listJsonRaw,
                monthlyJson,
                monthlyInvJson,
                spkRecentJson,
                statsJson,
                invoiceStatsJson,
                analyticsJson,
            ] = await Promise.all([
                fetchJson(ENDPOINTS.customerCount),
                fetchJson(ENDPOINTS.productCount),
                fetchJson(ENDPOINTS.salesOrderCount),
                fetchJson(ENDPOINTS.recentSalesOrders),
                fetchJson(ENDPOINTS.monthlySales()),
                fetchJson(ENDPOINTS.monthlyInvoice()),
                fetchJson(ENDPOINTS.recentSPK),
                loadSalesStats(),
                loadInvoiceStats(),
                fetchJson(ENDPOINTS.dashboardAnalytics).catch(() => null),
            ]);

            setCustomerCount(cstJson.count);
            setProductCount(prdJson.count);
            setSalesOrderCount(soJson.count);
            setRecentOrders(Array.isArray(listJsonRaw) ? listJsonRaw : listJsonRaw.data || []);
            setRecentSpk(spkRecentJson.data || []);
            setSalesStats(statsJson);
            setInvoiceStats(invoiceStatsJson);
            if (analyticsJson && analyticsJson.success) {
                setAnalytics(analyticsJson);
            }

            const monthlyData: MonthlySalesData[] = Array.isArray(monthlyJson)
                ? monthlyJson
                : monthlyJson?.data || [];
            setMonthlySalesAll(monthlyData);
            setMonthlySalesFiltered(monthlyData);

            const monthlyInvoiceData: MonthlyInvoiceData[] = Array.isArray(monthlyInvJson)
                ? monthlyInvJson
                : monthlyInvJson?.data || [];
            setMonthlyInvoiceAll(monthlyInvoiceData);
            setMonthlyInvoiceFiltered(monthlyInvoiceData);
        } catch (e: unknown) {
            console.error(e);
            setError(e instanceof Error ? e.message : "Terjadi kesalahan memuat data dashboard");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadAllDashboardData();
    }, []);

    const fetchMonthlySales = async (customerId?: string) => {
        try {
            const response = await fetch(ENDPOINTS.monthlySales(customerId), {
                credentials: "include",
            });
            if (!response.ok) return;
            const data = await response.json();
            const monthlyData = Array.isArray(data)
                ? data
                : data.data || data.monthlySales || [];
            setMonthlySalesFiltered(monthlyData);
        } catch (err) {
            console.error("Error fetching monthly sales:", err);
        }
    };

    const fetchMonthlyInvoice = async (customerId?: string) => {
        try {
            const response = await fetch(ENDPOINTS.monthlyInvoice(customerId), {
                credentials: "include",
            });
            if (!response.ok) return;
            const data = await response.json();
            const monthlyData = Array.isArray(data)
                ? data
                : data.data || data.monthlyInvoice || [];
            setMonthlyInvoiceFiltered(monthlyData);
        } catch (err) {
            console.error("Error fetching monthly invoice:", err);
        }
    };

    const handleCustomerChange = (customerId: string) => {
        if (!customerId) setMonthlySalesFiltered(monthlySalesAll);
        else fetchMonthlySales(customerId);
    };

    const handleCustomerInvoiceChange = (customerId: string) => {
        if (!customerId) setMonthlyInvoiceFiltered(monthlyInvoiceAll);
        else fetchMonthlyInvoice(customerId);
    };

    const calculateTrend = (thisVal?: number, lastVal?: number): number => {
        const cur = Number(thisVal ?? 0);
        const prev = Number(lastVal ?? 0);
        if (!isFinite(cur) || !isFinite(prev)) return 0;
        if (prev === 0) return cur > 0 ? 100 : 0;
        return ((cur - prev) / prev) * 100;
    };

    const prod = analytics?.production;
    const inv = analytics?.inventory;
    const fin = analytics?.finance;

    const totalSoCountAll =
        prod?.soBreakdown?.reduce((acc, s) => acc + s.count, 0) || salesOrderCount || 0;
    const totalSoValueValid =
        prod?.soBreakdown
            ?.filter((s) => s.status !== "CANCELLED" && s.status !== "DRAFT")
            .reduce((acc, s) => acc + s.totalValue, 0) ||
        salesStats?.totalThisYear ||
        0;

    return (
        <div className="space-y-4 font-sans">
            {/* Sleek Single-Row Header Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-white dark:bg-slate-900 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                <div className="flex items-center justify-between sm:justify-start gap-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="h-5 w-1 bg-blue-600 rounded-full shrink-0" />
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <h1 className="text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                                    Executive Analytics
                                </h1>
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800 shrink-0">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Live
                                </span>
                            </div>
                            <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Produksi & SPK • Inventory & PO • Keuangan & Buku Besar
                            </p>
                        </div>
                    </div>

                    {/* Mobile quick action buttons right in header row */}
                    <div className="flex sm:hidden items-center gap-1 shrink-0">
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={toggleHidden}
                            className="h-7 w-7 rounded-lg border-slate-200 dark:border-slate-700"
                            title={hidden ? "Tampilkan Nominal" : "Sembunyikan Nominal"}
                        >
                            {hidden ? (
                                <Eye className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                                <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                            )}
                        </Button>
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={() => loadAllDashboardData(true)}
                            disabled={refreshing}
                            className="h-7 w-7 rounded-lg border-slate-200 dark:border-slate-700"
                            title="Refresh Data"
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                        </Button>
                    </div>
                </div>

                <div className="hidden sm:flex flex-wrap items-center gap-2">
                    {/* Master Data Quick Counters */}
                    <div className="hidden xl:flex items-center gap-2.5 text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 rounded-lg border border-slate-200/60 dark:border-slate-700 mr-1">
                        <span>
                            Customer: <strong className="text-slate-800 dark:text-white">{customerCount ?? "-"}</strong>
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <span>
                            Produk: <strong className="text-slate-800 dark:text-white">{productCount ?? "-"}</strong>
                        </span>
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <span>
                            Total SO: <strong className="text-slate-800 dark:text-white">{totalSoCountAll.toLocaleString("id-ID")}</strong>
                        </span>
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={toggleHidden}
                        className="gap-1.5 rounded-lg h-8 px-2.5 text-xs font-medium border-slate-200 dark:border-slate-700"
                    >
                        {hidden ? (
                            <>
                                <Eye className="h-3.5 w-3.5 text-emerald-600" />
                                <span>Tampilkan</span>
                            </>
                        ) : (
                            <>
                                <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                                <span>Privasi</span>
                            </>
                        )}
                    </Button>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => loadAllDashboardData(true)}
                        disabled={refreshing}
                        className="gap-1.5 rounded-lg h-8 px-2.5 text-xs font-medium border-slate-200 dark:border-slate-700"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                        <span>Refresh</span>
                    </Button>

                    <Button
                        asChild
                        size="sm"
                        className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg h-8 px-3 text-xs font-semibold shadow-xs"
                    >
                        <Link href="/admin-area/sales/salesOrder/create">
                            <FilePlus2 className="h-3.5 w-3.5" />
                            <span>+ Sales Order</span>
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Proportional 6-Column KPI Strip (Fits 1 Row on Laptop lg:grid-cols-6) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <KpiSummaryCard
                    title={`Sales (${monthName})`}
                    value={salesStats ? displayMoney(salesStats.totalThisMonth, true) : "-"}
                    subtitle={`YTD: ${displayMoney(salesStats?.totalThisYear, true)}`}
                    trend={calculateTrend(salesStats?.totalThisMonth, salesStats?.totalLastMonth)}
                    icon={<FileText className="h-3.5 w-3.5 text-blue-600" />}
                    accent="blue"
                    active={activeTab === "production"}
                    loading={loading}
                    onClick={() => setActiveTab("production")}
                />

                <KpiSummaryCard
                    title="SPK Aktif"
                    value={prod ? `${prod.spkSummary.open} Open` : "-"}
                    subtitle={
                        prod
                            ? `Close: ${prod.spkSummary.closed.toLocaleString("id-ID")} (${prod.spkSummary.completionRate}%)`
                            : "Memuat..."
                    }
                    badgeText={prod ? `Avg ${prod.spkSummary.avgActiveProgress}%` : undefined}
                    icon={<Hammer className="h-3.5 w-3.5 text-amber-600" />}
                    accent="amber"
                    active={activeTab === "production"}
                    loading={loading}
                    onClick={() => setActiveTab("production")}
                />

                <KpiSummaryCard
                    title="Valuasi Stok"
                    value={inv ? displayMoney(inv.totalInventoryValue, true) : "-"}
                    subtitle={
                        inv
                            ? `${inv.totalSkuWithStock.toLocaleString("id-ID")} SKU • ${inv.warehouses.length} Gudang`
                            : "Memuat..."
                    }
                    badgeText={
                        inv && inv.lowStockCount > 0
                            ? `${inv.lowStockCount} Menipis`
                            : "Stok Aman"
                    }
                    icon={<Warehouse className="h-3.5 w-3.5 text-purple-600" />}
                    accent="purple"
                    active={activeTab === "inventory"}
                    loading={loading}
                    onClick={() => setActiveTab("inventory")}
                />

                <KpiSummaryCard
                    title="Kas & Bank"
                    value={fin ? displayMoney(fin.cashAndBank.totalCashAndBank, true) : "-"}
                    subtitle={fin ? `${fin.cashAndBank.accounts.length} Rekening COA` : "Buku Besar"}
                    badgeText="Likuiditas"
                    icon={<Landmark className="h-3.5 w-3.5 text-emerald-600" />}
                    accent="emerald"
                    active={activeTab === "finance"}
                    loading={loading}
                    onClick={() => setActiveTab("finance")}
                />

                <KpiSummaryCard
                    title="Piutang (AR)"
                    value={fin ? displayMoney(fin.receivables.totalReceivable, true) : "-"}
                    subtitle={fin ? `${fin.receivables.unpaidInvoiceCount} Inv Belum Lunas` : "Memuat..."}
                    badgeText={fin ? `Tertagih ${fin.receivables.collectionRate}%` : undefined}
                    icon={<Receipt className="h-3.5 w-3.5 text-rose-600" />}
                    accent="rose"
                    active={activeTab === "finance"}
                    loading={loading}
                    onClick={() => setActiveTab("finance")}
                />

                <KpiSummaryCard
                    title="Laba Bersih"
                    value={fin ? displayMoney(fin.incomeStatement.netProfit, true) : "-"}
                    subtitle={
                        fin
                            ? `Omzet: ${displayMoney(fin.incomeStatement.revenue, true)}`
                            : "Memuat..."
                    }
                    badgeText={fin ? `Margin ${fin.incomeStatement.netMargin}%` : undefined}
                    icon={<TrendingUp className="h-3.5 w-3.5 text-indigo-600" />}
                    accent="indigo"
                    active={activeTab === "finance"}
                    loading={loading}
                    onClick={() => setActiveTab("finance")}
                />
            </div>

            <MobileShortcut basePath={basePath} />

            {/* Compact Segmented Analytical Tabs (Mobile-Safe No-Overlap) */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
                    <TabsList className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex bg-slate-200/70 dark:bg-slate-800/90 p-1 rounded-xl h-9">
                        <TabsTrigger
                            value="production"
                            className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-blue-600 data-[state=active]:shadow-xs px-1.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold transition-all overflow-hidden"
                        >
                            <Hammer className="h-3.5 w-3.5 shrink-0" />
                            <span className="sm:hidden truncate">Produksi</span>
                            <span className="hidden sm:inline truncate">Transaksi & Produksi</span>
                        </TabsTrigger>
                        <TabsTrigger
                            value="inventory"
                            className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-purple-600 data-[state=active]:shadow-xs px-1.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold transition-all overflow-hidden"
                        >
                            <Warehouse className="h-3.5 w-3.5 shrink-0" />
                            <span className="sm:hidden truncate">Inventory</span>
                            <span className="hidden sm:inline truncate">Inventory & Purchasing</span>
                        </TabsTrigger>
                        <TabsTrigger
                            value="finance"
                            className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 rounded-lg data-[state=active]:bg-white dark:data-[state=active]:bg-slate-900 data-[state=active]:text-emerald-600 data-[state=active]:shadow-xs px-1.5 sm:px-3 py-1 text-[11px] sm:text-xs font-semibold transition-all overflow-hidden"
                        >
                            <Wallet className="h-3.5 w-3.5 shrink-0" />
                            <span className="sm:hidden truncate">Keuangan</span>
                            <span className="hidden sm:inline truncate">Keuangan & Akuntansi</span>
                        </TabsTrigger>
                    </TabsList>

                    {/* Quick Module Shortcuts */}
                    <div className="hidden lg:flex items-center gap-1.5 text-[11px]">
                        <Link
                            href="/admin-area/sales/salesOrder"
                            className="px-2.5 py-1 rounded-md text-slate-600 hover:text-blue-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800 transition-colors font-medium"
                        >
                            Sales Order →
                        </Link>
                        <Link
                            href="/admin-area/logistic/spk"
                            className="px-2.5 py-1 rounded-md text-slate-600 hover:text-amber-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800 transition-colors font-medium"
                        >
                            SPK →
                        </Link>
                        <Link
                            href="/admin-area/inventory/dashboard"
                            className="px-2.5 py-1 rounded-md text-slate-600 hover:text-purple-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800 transition-colors font-medium"
                        >
                            Stok Gudang →
                        </Link>
                        <Link
                            href="/admin-area/accounting/financial-reports"
                            className="px-2.5 py-1 rounded-md text-slate-600 hover:text-emerald-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800 transition-colors font-medium"
                        >
                            Laporan Keuangan →
                        </Link>
                    </div>
                </div>

                {/* ================================================================= */}
                {/* TAB 1: ANALISA TRANSAKSI & PRODUKSI (SALES, SPK, BAP & LAPANGAN)  */}
                {/* ================================================================= */}
                <TabsContent value="production" className="space-y-4 mt-2">
                    {/* Row 1: Grafik Tren Sales Order (7 cols) & Eksekusi Produksi SPK (5 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Grafik Tren Sales Order */}
                        <Card className="lg:col-span-7 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                                        <BarChart3 className="h-4 w-4 text-blue-600" />
                                        Tren Nilai Kontrak Sales Order Bulanan
                                    </CardTitle>
                                    <CardDescription className="text-[11px]">
                                        Total Kontrak Valid: <strong className="text-blue-600 tabular-nums">{displayMoney(totalSoValueValid)}</strong>
                                    </CardDescription>
                                </div>
                                <Badge variant="outline" className="text-[10px] bg-blue-50/70 text-blue-700 border-blue-200 font-semibold">
                                    Konversi {salesStats?.conversionRate ?? 0}%
                                </Badge>
                            </CardHeader>
                            <CardContent className="p-3.5">
                                <SalesChart
                                    data={monthlySalesFiltered}
                                    loading={loading}
                                    onCustomerChange={handleCustomerChange}
                                />
                            </CardContent>
                        </Card>

                        {/* Analisa Eksekusi Produksi (SPK & Bottleneck) */}
                        <Card className="lg:col-span-5 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 flex flex-col justify-between">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                                        <Hammer className="h-4 w-4 text-amber-600" />
                                        Analisa Eksekusi SPK & Bottleneck Lapangan
                                    </CardTitle>
                                    <CardDescription className="text-[11px]">
                                        Distribusi tahapan pengerjaan & penyelesaian SPK
                                    </CardDescription>
                                </div>
                                <Link
                                    href="/admin-area/logistic/spk"
                                    className="text-[11px] font-semibold text-amber-600 hover:underline"
                                >
                                    Detail →
                                </Link>
                            </CardHeader>

                            <CardContent className="p-3.5 space-y-3">
                                {/* 3 Mini Boxes */}
                                <div className="grid grid-cols-3 gap-2">
                                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/60 dark:border-slate-700">
                                        <div className="text-[10px] text-slate-500">Total SPK</div>
                                        <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                                            {prod ? prod.spkSummary.total.toLocaleString("id-ID") : "-"}
                                        </div>
                                        <div className="text-[10px] text-slate-400">
                                            BAP: {prod ? prod.bapSummary.total.toLocaleString("id-ID") : "-"}
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40">
                                        <div className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                                            SPK Open
                                        </div>
                                        <div className="text-base font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                                            {prod ? prod.spkSummary.open : "-"}
                                        </div>
                                        <div className="text-[10px] text-amber-600/80">
                                            Avg {prod ? prod.spkSummary.avgActiveProgress : 0}%
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40">
                                        <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                                            SPK Close
                                        </div>
                                        <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                            {prod ? prod.spkSummary.closed.toLocaleString("id-ID") : "-"}
                                        </div>
                                        <div className="text-[10px] text-emerald-600/80">
                                            {prod ? prod.spkSummary.completionRate : 0}% Selesai
                                        </div>
                                    </div>
                                </div>

                                {/* 2x2 Compact Bottleneck Grid */}
                                <div className="space-y-1.5">
                                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                        Status Pengerjaan {prod?.spkSummary.open || 0} SPK Aktif:
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="px-2.5 py-2 rounded-lg border border-rose-200/70 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between">
                                            <div>
                                                <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                                    Belum Mulai (0%)
                                                </div>
                                                <div className="text-[10px] text-rose-500">Perlu follow-up</div>
                                            </div>
                                            <span className="text-sm font-bold text-rose-700 dark:text-rose-400 tabular-nums">
                                                {prod?.spkSummary.progressDistribution.notStarted ?? 0}
                                            </span>
                                        </div>

                                        <div className="px-2.5 py-2 rounded-lg border border-amber-200/70 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between">
                                            <div>
                                                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                                    Tahap Awal (1–49%)
                                                </div>
                                                <div className="text-[10px] text-amber-600">On-going</div>
                                            </div>
                                            <span className="text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                                                {prod?.spkSummary.progressDistribution.earlyStage ?? 0}
                                            </span>
                                        </div>

                                        <div className="px-2.5 py-2 rounded-lg border border-blue-200/70 bg-blue-50/40 dark:bg-blue-950/20 flex items-center justify-between">
                                            <div>
                                                <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                                                    Tahap Akhir (50–99%)
                                                </div>
                                                <div className="text-[10px] text-blue-600">Finishing</div>
                                            </div>
                                            <span className="text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                                                {prod?.spkSummary.progressDistribution.lateStage ?? 0}
                                            </span>
                                        </div>

                                        <div className="px-2.5 py-2 rounded-lg border border-emerald-200/70 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-between">
                                            <div>
                                                <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                                    Progres 100%
                                                </div>
                                                <div className="text-[10px] text-emerald-600">Siap BAST</div>
                                            </div>
                                            <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                                {prod?.spkSummary.progressDistribution.completedPendingClose ?? 0}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Row 2: Pipeline Status SO (4 cols), Top Pelanggan (4 cols), Kehadiran Aktif (4 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* Pipeline Status Sales Order */}
                        <Card className="lg:col-span-4 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                                    <Layers className="h-4 w-4 text-blue-600" />
                                    Distribusi Status Sales Order
                                </CardTitle>
                                <CardDescription className="text-[11px]">
                                    Pipeline {totalSoCountAll.toLocaleString("id-ID")} dokumen SO
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-3 space-y-2 max-h-[260px] overflow-y-auto">
                                {loading ? (
                                    <RecentTableSkeleton />
                                ) : !prod?.soBreakdown?.length ? (
                                    <div className="p-4 text-xs text-center text-muted-foreground">
                                        Belum ada data status SO.
                                    </div>
                                ) : (
                                    prod.soBreakdown
                                        .slice()
                                        .sort((a, b) => b.count - a.count)
                                        .map((item) => {
                                            const meta = SO_STATUS_META[item.status] || {
                                                label: item.status,
                                                badgeClass: "bg-slate-100 text-slate-700",
                                                barClass: "bg-slate-500",
                                            };
                                            const pct =
                                                totalSoCountAll > 0
                                                    ? Math.round((item.count / totalSoCountAll) * 1000) / 10
                                                    : 0;
                                            return (
                                                <div
                                                    key={item.status}
                                                    className="px-2.5 py-2 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800"
                                                >
                                                    <div className="flex items-center justify-between gap-2 mb-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <Badge
                                                                variant="outline"
                                                                className={`text-[10px] px-1.5 py-0 font-semibold ${meta.badgeClass}`}
                                                            >
                                                                {meta.label}
                                                            </Badge>
                                                            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                                                {item.count}
                                                            </span>
                                                            <span className="text-[10px] text-slate-400">
                                                                ({pct}%)
                                                            </span>
                                                        </div>
                                                        <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                                                            {displayMoney(item.totalValue, true)}
                                                        </span>
                                                    </div>
                                                    <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full ${meta.barClass} rounded-full`}
                                                            style={{ width: `${Math.max(pct, 2)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                )}
                            </CardContent>
                        </Card>

                        {/* Top Kontribusi Pelanggan */}
                        <Card className="lg:col-span-4 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                                    <Users2 className="h-4 w-4 text-indigo-600" />
                                    Top Kontribusi Pelanggan
                                </CardTitle>
                                <CardDescription className="text-[11px]">
                                    Pelanggan dengan nilai kontrak tertinggi
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-3 space-y-2 max-h-[260px] overflow-y-auto">
                                {loading ? (
                                    <RecentTableSkeleton />
                                ) : !prod?.topCustomers?.length ? (
                                    <div className="p-4 text-xs text-center text-muted-foreground">
                                        Belum ada data pelanggan.
                                    </div>
                                ) : (
                                    prod.topCustomers.map((cust, idx) => {
                                        const share =
                                            totalSoValueValid > 0
                                                ? Math.round((cust.totalValue / totalSoValueValid) * 1000) / 10
                                                : 0;
                                        return (
                                            <div
                                                key={cust.customerId}
                                                className="px-2.5 py-2 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="h-5 w-5 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                                                        {idx + 1}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                            {cust.name}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400">
                                                            {cust.orderCount} SO • {share}% porsi
                                                        </div>
                                                    </div>
                                                </div>
                                                <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 shrink-0 tabular-nums">
                                                    {displayMoney(cust.totalValue, true)}
                                                </span>
                                            </div>
                                        );
                                    })
                                )}
                            </CardContent>
                        </Card>

                        {/* Kehadiran Aktif Hari Ini */}
                        <div className="lg:col-span-4">
                            <ActiveEmployeesCard />
                        </div>
                    </div>

                    {/* Row 3: Monitoring SPK Aktif di Lapangan (Compact Proportional Table) */}
                    <Card className="border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                        <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-white">
                                    <Hammer className="h-4 w-4 text-amber-600" />
                                    Daftar Monitoring SPK Aktif (Open) di Lapangan
                                </CardTitle>
                                <CardDescription className="text-[11px]">
                                    Pemantauan progres pengerjaan tim lapangan
                                </CardDescription>
                            </div>
                            <Button variant="outline" size="sm" asChild className="h-7 text-[11px] font-semibold rounded-lg">
                                <Link href="/admin-area/logistic/spk">Semua SPK →</Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="p-0">
                            {loading ? (
                                <RecentTableSkeleton />
                            ) : !prod?.spkSummary.activeSpkList?.length ? (
                                <div className="p-6 text-xs text-center text-muted-foreground">
                                    Tidak ada SPK aktif yang sedang berjalan.
                                </div>
                            ) : (
                                <div className="overflow-x-auto max-h-[300px] overflow-y-auto">
                                    <Table>
                                        <TableHeader className="bg-slate-50 dark:bg-slate-800/80 sticky top-0 z-10">
                                            <TableRow>
                                                <TableHead className="py-2 px-3 text-[11px] font-semibold">No. SPK / SO</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px] font-semibold">Pelanggan & Proyek</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px] font-semibold">Tim</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px] font-semibold w-[150px]">Progres</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px] font-semibold">Catatan</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px] font-semibold text-right">Update</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {prod.spkSummary.activeSpkList.map((s) => (
                                                <TableRow key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <div className="font-semibold text-slate-900 dark:text-white">
                                                            {s.spkNumber}
                                                        </div>
                                                        <div className="text-[10px] text-blue-600 dark:text-blue-400">
                                                            {s.soNumber}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <div className="font-medium text-slate-800 dark:text-slate-100">
                                                            {s.customerName}
                                                            {s.customerBranch ? ` (${s.customerBranch})` : ""}
                                                        </div>
                                                        <div className="text-[10px] text-slate-500 truncate max-w-[220px]">
                                                            {s.projectName}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                                            {s.teamName}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <div className="flex items-center justify-between mb-1">
                                                            <span className="font-bold text-[11px] tabular-nums">
                                                                {s.progress}%
                                                            </span>
                                                            <span className="text-[10px] text-slate-400">
                                                                {s.progress === 0
                                                                    ? "0%"
                                                                    : s.progress < 50
                                                                      ? "Awal"
                                                                      : "Akhir"}
                                                            </span>
                                                        </div>
                                                        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                                            <div
                                                                className={`h-full rounded-full ${
                                                                    s.progress === 0
                                                                        ? "bg-rose-400"
                                                                        : s.progress < 50
                                                                          ? "bg-amber-500"
                                                                          : "bg-emerald-500"
                                                                }`}
                                                                style={{ width: `${Math.max(s.progress, 4)}%` }}
                                                            />
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-[11px] text-slate-600 dark:text-slate-300 max-w-[200px] truncate">
                                                        {s.progressComment || "-"}
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-[11px] text-right text-slate-500 whitespace-nowrap">
                                                        {formatDate(s.updatedAt)}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Row 4: 5 SO Terbaru (7 cols) & Dokumentasi Visual SPK (5 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <Card className="lg:col-span-7 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-blue-600" />
                                    5 Sales Order Terbaru
                                </CardTitle>
                                <Link
                                    href="/admin-area/sales/salesOrder"
                                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                                >
                                    Lihat Semua →
                                </Link>
                            </CardHeader>
                            <CardContent className="p-0">
                                {loading ? (
                                    <RecentTableSkeleton />
                                ) : error ? (
                                    <div className="flex items-center gap-2 p-4 text-xs text-red-600">
                                        <AlertCircle className="h-4 w-4" /> {error}
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50 dark:bg-slate-800">
                                                <TableRow>
                                                    <TableHead className="py-2 px-3 text-[11px]">Nomor SO</TableHead>
                                                    <TableHead className="py-2 px-3 text-[11px]">Tanggal</TableHead>
                                                    <TableHead className="py-2 px-3 text-[11px]">Customer</TableHead>
                                                    <TableHead className="py-2 px-3 text-right text-[11px]">Total</TableHead>
                                                    <TableHead className="py-2 px-3 text-[11px]">Status</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {recentOrders.map((o) => (
                                                    <TableRow key={o.id}>
                                                        <TableCell className="py-2 px-3 font-semibold text-xs">
                                                            {o.soNumber}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-[11px] whitespace-nowrap">
                                                            {formatDate(o.soDate)}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-xs truncate max-w-[160px]">
                                                            {o.customer?.name ?? "-"}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-right font-semibold text-xs tabular-nums">
                                                            {displayMoney(Number(o.grandTotal))}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3">
                                                            <StatusBadge status={o.status} />
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="lg:col-span-5 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <ImageIcon className="h-4 w-4 text-orange-600" />
                                    Galeri Foto Lapangan SPK Terbaru
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {loading ? (
                                    <RecentTableSkeleton />
                                ) : recentSpk.length === 0 ? (
                                    <div className="p-6 text-xs text-muted-foreground text-center">
                                        Belum ada foto laporan SPK.
                                    </div>
                                ) : (
                                    <SPKCarousel recentSpk={recentSpk} />
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* ================================================================= */}
                {/* TAB 2: ANALISA INVENTORY & PURCHASING (GUDANG, STOK, PO, GR, MR)  */}
                {/* ================================================================= */}
                <TabsContent value="inventory" className="space-y-4 mt-2">
                    {/* Row 1: 4 Compact Summary Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>TOTAL VALUASI STOK</span>
                                <Warehouse className="h-4 w-4 text-purple-600" />
                            </div>
                            <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                                {displayMoney(inv?.totalInventoryValue)}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                                {inv?.totalSkuWithStock ?? 0} SKU • Periode{" "}
                                {inv?.period ? formatDate(inv.period) : "Aktif"}
                            </div>
                        </div>

                        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>PERINGATAN STOK</span>
                                <AlertTriangle className="h-4 w-4 text-amber-600" />
                            </div>
                            <div className="text-base sm:text-lg font-bold text-amber-600 mt-1 tabular-nums">
                                {inv?.lowStockCount ?? 0} Item Menipis
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                                Stok Habis: <strong>{inv?.outOfStockCount ?? 0}</strong> • Booked:{" "}
                                <strong>{Math.round(inv?.totalBookedStock ?? 0).toLocaleString("id-ID")}</strong>
                            </div>
                        </div>

                        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>PURCHASE ORDERS (PO)</span>
                                <ShoppingCart className="h-4 w-4 text-blue-600" />
                            </div>
                            <div className="text-base sm:text-lg font-bold text-blue-600 mt-1 tabular-nums">
                                {inv?.purchasingSummary.totalPoCount ?? 0} Dokumen PO
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                                Aktif: <strong>{inv?.purchasingSummary.activePoCount ?? 0}</strong> • Diterima:{" "}
                                <strong>{inv?.purchasingSummary.receivedPoCount ?? 0}</strong>
                            </div>
                        </div>

                        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                                <span>MUTASI BARANG (GR & MR)</span>
                                <Truck className="h-4 w-4 text-emerald-600" />
                            </div>
                            <div className="text-base sm:text-lg font-bold text-emerald-600 mt-1 tabular-nums">
                                {inv?.purchasingSummary.grTotalCount ?? 0} GR /{" "}
                                {inv?.purchasingSummary.mrIssuedCount ?? 0} MR
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                                GR Bln Ini: <strong>{inv?.purchasingSummary.grThisMonthCount ?? 0}</strong> • MR Pending:{" "}
                                <strong>{inv?.purchasingSummary.mrPendingCount ?? 0}</strong>
                            </div>
                        </div>
                    </div>

                    {/* Row 2: Distribusi Valuasi & Stok per Gudang */}
                    <Card className="border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                        <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <Warehouse className="h-4 w-4 text-purple-600" />
                                    Distribusi Valuasi & Stok per Gudang
                                </CardTitle>
                                <CardDescription className="text-[11px]">
                                    Perbandingan nilai persediaan, jumlah SKU, stok tersedia, dan booked stock
                                </CardDescription>
                            </div>
                            <Button variant="outline" size="sm" asChild className="h-7 text-[11px] font-semibold rounded-lg">
                                <Link href="/admin-area/inventory/dashboard">Monitoring Stok →</Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="p-3.5">
                            {loading ? (
                                <RecentTableSkeleton />
                            ) : !inv?.warehouses?.length ? (
                                <div className="p-4 text-xs text-center text-muted-foreground">
                                    Belum ada data saldo gudang.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    {inv.warehouses.map((w) => (
                                        <div
                                            key={w.warehouseId}
                                            className="p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex flex-col justify-between space-y-2.5"
                                        >
                                            <div>
                                                <div className="flex items-start justify-between gap-1.5">
                                                    <div className="min-w-0">
                                                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                            {w.name}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400">{w.code}</div>
                                                    </div>
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            w.isWip
                                                                ? "bg-amber-50 text-amber-700 border-amber-200 text-[9px] px-1.5 py-0"
                                                                : w.isMain
                                                                  ? "bg-blue-50 text-blue-700 border-blue-200 text-[9px] px-1.5 py-0"
                                                                  : "bg-slate-100 text-slate-600 text-[9px] px-1.5 py-0"
                                                        }
                                                    >
                                                        {w.isWip ? "WIP" : w.isMain ? "Utama" : "Cabang"}
                                                    </Badge>
                                                </div>

                                                <div className="mt-2">
                                                    <div className="text-[10px] text-slate-500">Nilai Valuasi</div>
                                                    <div className="text-sm sm:text-base font-bold text-purple-700 dark:text-purple-400 tabular-nums">
                                                        {displayMoney(w.inventoryValue)}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-1 text-[11px] border-t border-slate-200/60 dark:border-slate-700 pt-2">
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Jumlah SKU:</span>
                                                    <span className="font-semibold tabular-nums">{w.skuCount}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Available:</span>
                                                    <span className="font-semibold text-emerald-600 tabular-nums">
                                                        {Math.round(w.availableStock).toLocaleString("id-ID")}
                                                    </span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-slate-500">Booked:</span>
                                                    <span className="font-semibold text-amber-600 tabular-nums">
                                                        {Math.round(w.bookedStock).toLocaleString("id-ID")}
                                                    </span>
                                                </div>
                                                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mt-1">
                                                    <div
                                                        className="h-full bg-purple-600 rounded-full"
                                                        style={{ width: `${Math.max(w.sharePercent, 3)}%` }}
                                                    />
                                                </div>
                                                <div className="text-[10px] text-right text-slate-400">
                                                    {w.sharePercent}% porsi nilai stok
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Row 3: Top Material Bernilai Tertinggi (7 cols) & Peringatan Stok Menipis (5 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <Card className="lg:col-span-7 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <TrendingUp className="h-4 w-4 text-purple-600" />
                                    Top 8 Material dengan Nilai Persediaan Tertinggi
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {loading ? (
                                    <RecentTableSkeleton />
                                ) : !inv?.topValueItems?.length ? (
                                    <div className="p-6 text-xs text-center text-muted-foreground">
                                        Tidak ada data valuasi item.
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-slate-50 dark:bg-slate-800">
                                                <TableRow>
                                                    <TableHead className="py-2 px-3 text-[11px]">Produk / Material</TableHead>
                                                    <TableHead className="py-2 px-3 text-[11px]">Gudang</TableHead>
                                                    <TableHead className="py-2 px-3 text-right text-[11px]">Stok Akhir</TableHead>
                                                    <TableHead className="py-2 px-3 text-right text-[11px]">Nilai Valuasi</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {inv.topValueItems.map((item) => (
                                                    <TableRow key={item.id}>
                                                        <TableCell className="py-2 px-3 text-xs">
                                                            <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[220px]">
                                                                {item.productName}
                                                            </div>
                                                            <div className="text-[10px] text-slate-400">
                                                                {item.productCode}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-[11px]">
                                                            {item.warehouseName}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-right text-xs font-medium tabular-nums">
                                                            {item.stockAkhir.toLocaleString("id-ID")} {item.unit}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-right text-xs font-bold text-purple-700 dark:text-purple-400 tabular-nums">
                                                            {displayMoney(item.inventoryValue)}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="lg:col-span-5 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2 text-amber-700 dark:text-amber-400">
                                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                                    Peringatan Stok Menipis (Available ≤ 5)
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {loading ? (
                                    <RecentTableSkeleton />
                                ) : !inv?.lowStockItems?.length ? (
                                    <div className="p-6 text-xs text-center text-muted-foreground">
                                        Semua stok material berada di atas batas minimum.
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader className="bg-amber-50/60 dark:bg-amber-950/20">
                                                <TableRow>
                                                    <TableHead className="py-2 px-3 text-[11px]">Material</TableHead>
                                                    <TableHead className="py-2 px-3 text-[11px]">Gudang</TableHead>
                                                    <TableHead className="py-2 px-3 text-right text-[11px]">Tersedia</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {inv.lowStockItems.map((item) => (
                                                    <TableRow key={item.id}>
                                                        <TableCell className="py-2 px-3 text-xs">
                                                            <div className="font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[170px]">
                                                                {item.productName}
                                                            </div>
                                                            <div className="text-[10px] text-slate-400">
                                                                {item.productCode}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-[11px] text-slate-600">
                                                            {item.warehouseName}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-right text-xs">
                                                            <Badge
                                                                variant="outline"
                                                                className="bg-amber-50 text-amber-800 border-amber-200 font-bold text-[10px] tabular-nums"
                                                            >
                                                                {item.availableStock.toLocaleString("id-ID")} {item.unit}
                                                            </Badge>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Row 4: 5 PO Terbaru & 5 MR Terbaru */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <Card className="border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <ShoppingCart className="h-4 w-4 text-blue-600" />
                                    5 Purchase Order (PO) Terbaru
                                </CardTitle>
                                <Link
                                    href="/admin-area/logistic/purchasing"
                                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                                >
                                    Semua PO →
                                </Link>
                            </CardHeader>
                            <CardContent className="p-0">
                                {!inv?.recentPOs?.length ? (
                                    <div className="p-6 text-xs text-center text-muted-foreground">
                                        Belum ada data PO.
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader className="bg-slate-50 dark:bg-slate-800">
                                            <TableRow>
                                                <TableHead className="py-2 px-3 text-[11px]">No. PO</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px]">Supplier</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px]">Status</TableHead>
                                                <TableHead className="py-2 px-3 text-right text-[11px]">Nilai</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {inv.recentPOs.map((po) => (
                                                <TableRow key={po.id}>
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <div className="font-semibold">{po.poNumber}</div>
                                                        <div className="text-[10px] text-slate-400">
                                                            {formatDate(po.orderDate)}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <div className="font-medium truncate max-w-[150px]">
                                                            {po.supplierName}
                                                        </div>
                                                        <div className="text-[10px] text-slate-400">
                                                            {po.warehouseName}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                                                            {po.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-right text-xs font-bold tabular-nums">
                                                        {displayMoney(po.totalAmount)}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <Truck className="h-4 w-4 text-emerald-600" />
                                    5 Pengeluaran Barang (MR) Terbaru
                                </CardTitle>
                                <Link
                                    href="/admin-area/inventory/requisition"
                                    className="text-[11px] font-semibold text-emerald-600 hover:underline"
                                >
                                    Semua MR →
                                </Link>
                            </CardHeader>
                            <CardContent className="p-0">
                                {!inv?.recentMRs?.length ? (
                                    <div className="p-6 text-xs text-center text-muted-foreground">
                                        Belum ada data Material Requisition.
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader className="bg-slate-50 dark:bg-slate-800">
                                            <TableRow>
                                                <TableHead className="py-2 px-3 text-[11px]">No. MR</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px]">Gudang</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px]">Keterangan</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px] text-right">Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {inv.recentMRs.map((mr) => (
                                                <TableRow key={mr.id}>
                                                    <TableCell className="py-2 px-3 text-xs">
                                                        <div className="font-semibold">{mr.mrNumber}</div>
                                                        <div className="text-[10px] text-slate-400">
                                                            {formatDate(mr.issuedDate)}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-[11px] font-medium">
                                                        {mr.warehouseName}
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-[11px] text-slate-600 truncate max-w-[180px]">
                                                        {mr.notes}
                                                    </TableCell>
                                                    <TableCell className="py-2 px-3 text-xs text-right">
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                mr.status === "ISSUED"
                                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] px-1.5 py-0"
                                                                    : "bg-amber-50 text-amber-700 border-amber-200 text-[10px] px-1.5 py-0"
                                                            }
                                                        >
                                                            {mr.status}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {/* ================================================================= */}
                {/* TAB 3: ANALISA KEUANGAN & AKUNTANSI (KAS/BANK, L/R, AR, AP, PR)   */}
                {/* ================================================================= */}
                <TabsContent value="finance" className="space-y-4 mt-2">
                    {/* Row 1: Ringkasan Laba Rugi & Neraca (7 cols) + Saldo Kas & Bank (5 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <Card className="lg:col-span-7 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                        <PieChart className="h-4 w-4 text-emerald-600" />
                                        Ringkasan Laba Rugi & Posisi Keuangan (General Ledger)
                                    </CardTitle>
                                    <CardDescription className="text-[11px]">
                                        Profitabilitas dan posisi neraca dari jurnal yang telah diposting
                                    </CardDescription>
                                </div>
                                <Button variant="outline" size="sm" asChild className="h-7 text-[11px] font-semibold rounded-lg">
                                    <Link href="/admin-area/accounting/financial-reports">Laporan L/R & Neraca →</Link>
                                </Button>
                            </CardHeader>
                            <CardContent className="p-3.5 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40">
                                        <div className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                                            Pendapatan Usaha
                                        </div>
                                        <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                                            {displayMoney(fin?.incomeStatement.revenue, true)}
                                        </div>
                                        <div className="text-[10px] text-emerald-600/80">
                                            MTD: {displayMoney(fin?.incomeStatement.mtdRevenue, true)}
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40">
                                        <div className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                            HPP + Beban Operasional
                                        </div>
                                        <div className="text-base font-bold text-amber-700 dark:text-amber-400 mt-0.5 tabular-nums">
                                            {displayMoney(
                                                (fin?.incomeStatement.cogs || 0) +
                                                    (fin?.incomeStatement.expenses || 0),
                                                true
                                            )}
                                        </div>
                                        <div className="text-[10px] text-amber-600/80">
                                            HPP: {displayMoney(fin?.incomeStatement.cogs, true)}
                                        </div>
                                    </div>

                                    <div className="p-3 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/40">
                                        <div className="text-[11px] font-medium text-indigo-800 dark:text-indigo-300">
                                            Laba Bersih (Net Profit)
                                        </div>
                                        <div className="text-base font-bold text-indigo-700 dark:text-indigo-400 mt-0.5 tabular-nums">
                                            {displayMoney(fin?.incomeStatement.netProfit, true)}
                                        </div>
                                        <div className="text-[10px] text-indigo-600/80">
                                            Gross {fin?.incomeStatement.grossMargin ?? 0}% • Net{" "}
                                            {fin?.incomeStatement.netMargin ?? 0}%
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700">
                                        <div className="text-[10px] text-slate-500">Total Aset</div>
                                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                                            {displayMoney(fin?.balanceSheet.totalAssets, true)}
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700">
                                        <div className="text-[10px] text-slate-500">Total Liabilitas</div>
                                        <div className="text-xs sm:text-sm font-bold text-rose-600 mt-0.5 tabular-nums">
                                            {displayMoney(fin?.balanceSheet.totalLiabilities, true)}
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700">
                                        <div className="text-[10px] text-slate-500">Uang Muka / PR Cair</div>
                                        <div className="text-xs sm:text-sm font-bold text-blue-600 mt-0.5 tabular-nums">
                                            {displayMoney(fin?.operationalAndProject.totalUangMukaDisbursed, true)}
                                        </div>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700">
                                        <div className="text-[10px] text-slate-500">Hutang Supplier (AP)</div>
                                        <div className="text-xs sm:text-sm font-bold text-amber-600 mt-0.5 tabular-nums">
                                            {displayMoney(fin?.payables.totalPayable, true)}
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Posisi Saldo Kas & Rekening Bank */}
                        <Card className="lg:col-span-5 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                        <Landmark className="h-4 w-4 text-emerald-600" />
                                        Saldo Kas & Rekening Bank
                                    </CardTitle>
                                    <CardDescription className="text-[11px]">
                                        Total: <strong className="text-emerald-600 tabular-nums">{displayMoney(fin?.cashAndBank.totalCashAndBank)}</strong>
                                    </CardDescription>
                                </div>
                            </CardHeader>
                            <CardContent className="p-3 space-y-1.5 max-h-[210px] overflow-y-auto">
                                {loading ? (
                                    <RecentTableSkeleton />
                                ) : !fin?.cashAndBank.accounts?.length ? (
                                    <div className="p-4 text-xs text-center text-muted-foreground">
                                        Belum ada data akun Kas & Bank.
                                    </div>
                                ) : (
                                    fin.cashAndBank.accounts.map((acc) => (
                                        <div
                                            key={acc.id}
                                            className="px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2"
                                        >
                                            <div className="min-w-0">
                                                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate">
                                                    {acc.name}
                                                </div>
                                                <div className="text-[10px] text-slate-400 font-mono">
                                                    {acc.code}
                                                </div>
                                            </div>
                                            <span
                                                className={`text-xs font-bold shrink-0 tabular-nums ${
                                                    acc.balance < 0
                                                        ? "text-rose-600"
                                                        : "text-emerald-700 dark:text-emerald-400"
                                                }`}
                                            >
                                                {displayMoney(acc.balance)}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Row 2: Grafik Invoicing (8 cols) & Kolektibilitas Piutang (4 cols) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <Card className="lg:col-span-8 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4 text-indigo-600" />
                                    Tren Invoicing & Pembayaran Customer
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-3.5">
                                <InvoiceChart
                                    data={monthlyInvoiceFiltered}
                                    loading={loading}
                                    onCustomerInvoiceChange={handleCustomerInvoiceChange}
                                />
                            </CardContent>
                        </Card>

                        <Card className="lg:col-span-4 border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900">
                            <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <Receipt className="h-4 w-4 text-purple-600" />
                                    Kolektibilitas Piutang (AR)
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-3.5 space-y-2.5">
                                <div className="p-3 rounded-lg bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-medium text-rose-800 dark:text-rose-300">
                                            Piutang Belum Tertagih
                                        </span>
                                        <Badge variant="outline" className="bg-rose-100 text-rose-800 border-rose-200 text-[10px] px-1.5 py-0">
                                            {fin?.receivables.unpaidInvoiceCount ?? 0} Inv
                                        </Badge>
                                    </div>
                                    <div className="text-base font-bold text-rose-700 dark:text-rose-400 mt-1 tabular-nums">
                                        {displayMoney(fin?.receivables.totalReceivable)}
                                    </div>
                                    {fin && fin.receivables.overdueCount > 0 && (
                                        <div className="text-[10px] text-rose-600 mt-0.5 font-medium">
                                            Overdue: {fin.receivables.overdueCount} Inv (
                                            {displayMoney(fin.receivables.overdueAmount, true)})
                                        </div>
                                    )}
                                </div>

                                <div className="p-3 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                                            Total Invoice Lunas
                                        </span>
                                        <Badge variant="outline" className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] px-1.5 py-0">
                                            {fin?.receivables.paidInvoiceCount ?? 0} Inv
                                        </Badge>
                                    </div>
                                    <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                                        {displayMoney(fin?.receivables.totalPaid)}
                                    </div>
                                </div>

                                <div className="space-y-1.5 pt-1 text-[11px]">
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">Collection Rate</span>
                                        <Badge className="bg-emerald-600 text-white font-bold text-[10px] px-2 py-0">
                                            {fin?.receivables.collectionRate ?? 0}%
                                        </Badge>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">Invoice {formattedLastMonth}</span>
                                        <span className="font-semibold tabular-nums">
                                            {displayMoney(invoiceStats?.totalLastMonth, true)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-500">Invoice YTD {currentYear}</span>
                                        <span className="font-semibold tabular-nums">
                                            {displayMoney(invoiceStats?.totalThisYear, true)}
                                        </span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Row 3: Daftar Prioritas Penagihan Piutang Customer */}
                    <Card className="border border-slate-200/80 dark:border-slate-800 shadow-xs rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
                        <CardHeader className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-xs sm:text-sm font-bold flex items-center gap-2">
                                    <CreditCard className="h-4 w-4 text-rose-600" />
                                    Prioritas Penagihan: Top Invoice Belum Lunas (Unpaid)
                                </CardTitle>
                            </div>
                            <Button variant="outline" size="sm" asChild className="h-7 text-[11px] font-semibold rounded-lg">
                                <Link href="/admin-area/finance/invoice">Semua Invoice →</Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="p-0">
                            {loading ? (
                                <RecentTableSkeleton />
                            ) : !fin?.receivables.topUnpaidInvoices?.length ? (
                                <div className="p-6 text-xs text-center text-muted-foreground">
                                    Tidak ada tagihan customer yang tertunggak.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader className="bg-slate-50 dark:bg-slate-800">
                                            <TableRow>
                                                <TableHead className="py-2 px-3 text-[11px]">No. Invoice / SO</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px]">Pelanggan</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px]">Tgl Invoice</TableHead>
                                                <TableHead className="py-2 px-3 text-[11px]">Jatuh Tempo</TableHead>
                                                <TableHead className="py-2 px-3 text-right text-[11px]">Sisa Tagihan</TableHead>
                                                <TableHead className="py-2 px-3 text-center text-[11px]">Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {fin.receivables.topUnpaidInvoices.map((invItem) => {
                                                const isOverdue =
                                                    invItem.dueDate &&
                                                    new Date(invItem.dueDate) < now;
                                                return (
                                                    <TableRow key={invItem.id}>
                                                        <TableCell className="py-2 px-3 text-xs">
                                                            <div className="font-semibold text-slate-900 dark:text-white">
                                                                {invItem.invoiceNumber}
                                                            </div>
                                                            <div className="text-[10px] text-blue-600">
                                                                {invItem.soNumber}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-xs font-medium">
                                                            {invItem.customerName}
                                                            {invItem.customerBranch
                                                                ? ` (${invItem.customerBranch})`
                                                                : ""}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-[11px]">
                                                            {formatDate(invItem.invoiceDate)}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-[11px]">
                                                            <span
                                                                className={
                                                                    isOverdue
                                                                        ? "text-rose-600 font-semibold"
                                                                        : ""
                                                                }
                                                            >
                                                                {formatDate(invItem.dueDate)}
                                                            </span>
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-right text-xs font-bold text-rose-600 tabular-nums">
                                                            {displayMoney(invItem.balanceDue)}
                                                        </TableCell>
                                                        <TableCell className="py-2 px-3 text-center text-xs">
                                                            <Badge
                                                                variant="outline"
                                                                className={
                                                                    isOverdue
                                                                        ? "bg-rose-50 text-rose-700 border-rose-200 text-[10px] px-1.5 py-0"
                                                                        : "bg-amber-50 text-amber-700 border-amber-200 text-[10px] px-1.5 py-0"
                                                                }
                                                            >
                                                                {isOverdue ? "OVERDUE" : invItem.status}
                                                            </Badge>
                                                        </TableCell>
                                                    </TableRow>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}

// =============================
// KOMPONEN KARTU KPI RINGKAS (PROPORTIONAL LAPTOP CARD)
// =============================
function KpiSummaryCard({
    title,
    value,
    subtitle,
    trend,
    badgeText,
    icon,
    accent = "blue",
    active = false,
    loading = false,
    onClick,
}: {
    title: string;
    value: string;
    subtitle: string;
    trend?: number;
    badgeText?: string;
    icon: React.ReactNode;
    accent?: "blue" | "amber" | "purple" | "emerald" | "rose" | "indigo";
    active?: boolean;
    loading?: boolean;
    onClick?: () => void;
}) {
    const borderMap = {
        blue: active
            ? "border-blue-500/80 ring-1 ring-blue-500/20"
            : "border-slate-200/80 dark:border-slate-800 hover:border-blue-300",
        amber: active
            ? "border-amber-500/80 ring-1 ring-amber-500/20"
            : "border-slate-200/80 dark:border-slate-800 hover:border-amber-300",
        purple: active
            ? "border-purple-500/80 ring-1 ring-purple-500/20"
            : "border-slate-200/80 dark:border-slate-800 hover:border-purple-300",
        emerald: active
            ? "border-emerald-500/80 ring-1 ring-emerald-500/20"
            : "border-slate-200/80 dark:border-slate-800 hover:border-emerald-300",
        rose: active
            ? "border-rose-500/80 ring-1 ring-rose-500/20"
            : "border-slate-200/80 dark:border-slate-800 hover:border-rose-300",
        indigo: active
            ? "border-indigo-500/80 ring-1 ring-indigo-500/20"
            : "border-slate-200/80 dark:border-slate-800 hover:border-indigo-300",
    };

    const iconBgMap = {
        blue: "bg-blue-50 dark:bg-blue-950/60",
        amber: "bg-amber-50 dark:bg-amber-950/60",
        purple: "bg-purple-50 dark:bg-purple-950/60",
        emerald: "bg-emerald-50 dark:bg-emerald-950/60",
        rose: "bg-rose-50 dark:bg-rose-950/60",
        indigo: "bg-indigo-50 dark:bg-indigo-950/60",
    };

    const isPositive = (trend ?? 0) >= 0;

    return (
        <Card
            onClick={onClick}
            className={`cursor-pointer bg-white dark:bg-slate-900 border ${borderMap[accent]} rounded-xl shadow-xs hover:shadow-sm transition-all duration-150`}
        >
            <CardContent className="p-3 flex flex-col justify-between h-full space-y-1.5">
                <div className="flex items-center justify-between gap-1.5">
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                        {title}
                    </span>
                    <div className={`p-1.5 rounded-lg ${iconBgMap[accent]} shrink-0`}>
                        {icon}
                    </div>
                </div>

                {loading ? (
                    <Skeleton className="h-6 w-24" />
                ) : (
                    <div>
                        <div className="text-sm xl:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate tabular-nums">
                            {value}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {subtitle}
                        </div>
                    </div>
                )}

                <div className="flex items-center justify-between pt-0.5">
                    {trend !== undefined ? (
                        <div
                            className={`inline-flex items-center gap-0.5 text-[10px] font-semibold tabular-nums ${
                                isPositive
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                            }`}
                        >
                            {isPositive ? (
                                <ArrowUpRight className="h-3 w-3" />
                            ) : (
                                <ArrowDownRight className="h-3 w-3" />
                            )}
                            {Math.abs(trend).toFixed(1)}% vs bln lalu
                        </div>
                    ) : badgeText ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {badgeText}
                        </span>
                    ) : (
                        <span />
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

function RecentTableSkeleton() {
    return (
        <div className="p-4 space-y-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-3">
                    <Skeleton className="h-3.5 flex-1" />
                    <Skeleton className="h-3.5 w-[80px]" />
                    <Skeleton className="h-3.5 w-[60px]" />
                </div>
            ))}
        </div>
    );
}

function SPKCarousel({ recentSpk }: { recentSpk: SPKMini[] }) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isHovered, setIsHovered] = useState(false);
    const [isTransitioning, setIsTransitioning] = useState(false);

    const spksWithPhotos = recentSpk.map((spk) => {
        const allPhotos =
            spk.spkFieldReport?.reduce((acc, report) => {
                if (report.photos && Array.isArray(report.photos)) {
                    return [...acc, ...report.photos];
                }
                return acc;
            }, [] as Array<{ id: string; imageUrl: string }>) || [];

        return { ...spk, photos: allPhotos };
    });

    const handleNext = () => {
        if (isTransitioning || spksWithPhotos.length === 0) return;
        setIsTransitioning(true);
        setCurrentIndex((prev) => (prev + 1) % spksWithPhotos.length);
        setTimeout(() => setIsTransitioning(false), 500);
    };

    const handlePrev = () => {
        if (isTransitioning || spksWithPhotos.length === 0) return;
        setIsTransitioning(true);
        setCurrentIndex(
            (prev) => (prev - 1 + spksWithPhotos.length) % spksWithPhotos.length
        );
        setTimeout(() => setIsTransitioning(false), 500);
    };

    const goToSlide = (index: number) => {
        if (isTransitioning || index === currentIndex) return;
        setIsTransitioning(true);
        setCurrentIndex(index);
        setTimeout(() => setIsTransitioning(false), 500);
    };

    useEffect(() => {
        if (spksWithPhotos.length <= 1) return;
        if (isHovered || isTransitioning) return;

        const interval = setInterval(() => {
            handleNext();
        }, 5000);

        return () => clearInterval(interval);
    }, [spksWithPhotos.length, isHovered, isTransitioning, currentIndex]);

    if (spksWithPhotos.length === 0) {
        return (
            <div className="p-8 text-xs text-muted-foreground text-center">
                Belum ada aktivitas SPK terbaru.
            </div>
        );
    }

    const currentSpk = spksWithPhotos[currentIndex];
    const hasPhotos = currentSpk?.photos?.length > 0;
    const photosToShow = currentSpk?.photos?.slice(0, 6) || [];

    return (
        <div
            className="relative w-full overflow-hidden group bg-slate-900 h-56"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {hasPhotos ? (
                <div
                    key={`${currentSpk.id}-${currentIndex}`}
                    className="absolute inset-0 p-1 bg-slate-950 overflow-hidden"
                >
                    <div
                        className={`grid ${
                            photosToShow.length === 1
                                ? "grid-cols-1"
                                : photosToShow.length === 2
                                  ? "grid-cols-2"
                                  : "grid-cols-3 grid-rows-2"
                        } gap-1 h-full w-full`}
                    >
                        {photosToShow.map((photo, idx) => (
                            <div
                                key={photo.id || idx}
                                className="relative overflow-hidden rounded-lg bg-slate-800"
                            >
                                <img
                                    src={makeImageSrc(photo.imageUrl)}
                                    alt={`SPK ${currentSpk.spkNumber} - Photo ${idx + 1}`}
                                    loading="lazy"
                                    className="absolute inset-0 w-full h-full object-cover opacity-90 hover:opacity-100 transition-opacity"
                                    onError={(e) => {
                                        const target = e.currentTarget as HTMLImageElement;
                                        const originalSrc = target.src;
                                        if (
                                            originalSrc.includes("localhost:5000") ||
                                            originalSrc.includes("localhost:3000")
                                        ) {
                                            const newSrc = originalSrc.replace(
                                                /http:\/\/localhost:(5000|3000)/,
                                                "https://api.rylif-app.com"
                                            );
                                            if (target.getAttribute("data-tried-vps") !== "true") {
                                                target.setAttribute("data-tried-vps", "true");
                                                target.src = newSrc;
                                                return;
                                            }
                                        }
                                        target.style.display = "none";
                                    }}
                                />
                            </div>
                        ))}
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent pointer-events-none" />
                </div>
            ) : (
                <div
                    key={`${currentSpk.id}-${currentIndex}-no-photo`}
                    className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center p-6 text-slate-500"
                >
                    <ImageIcon className="h-10 w-10 mb-2 opacity-25" />
                    <p className="text-[11px] font-medium opacity-50">
                        Belum Ada Foto Dokumentasi Lapangan
                    </p>
                </div>
            )}

            <div className="absolute inset-x-0 bottom-0 p-3.5 flex flex-col justify-end text-white z-10 pointer-events-none">
                <div className="space-y-1 pointer-events-auto">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <Badge className="bg-orange-500 text-white border-0 font-bold px-2 py-0 text-[10px]">
                            {currentSpk.spkNumber}
                        </Badge>
                        <Badge
                            variant="outline"
                            className="text-white border-white/20 bg-white/10 backdrop-blur-md text-[10px] px-2 py-0"
                        >
                            {currentSpk.salesOrder?.soNumber || "-"}
                        </Badge>
                        <Badge
                            className={`${
                                currentSpk.spkStatusClose ? "bg-emerald-500" : "bg-blue-600"
                            } text-white border-0 text-[10px] px-2 py-0`}
                        >
                            {currentSpk.progress || 0}%
                        </Badge>
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-white truncate">
                        {currentSpk.salesOrder?.customer?.name || "No Customer"}
                        {currentSpk.salesOrder?.project?.name
                            ? ` — ${currentSpk.salesOrder.project.name}`
                            : ""}
                    </h3>
                </div>
            </div>

            {spksWithPhotos.length > 1 && (
                <>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handlePrev}
                        className="absolute left-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-black/40 text-white hover:bg-black/60 z-20"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={handleNext}
                        className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-black/40 text-white hover:bg-black/60 z-20"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1">
                        {spksWithPhotos.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={() => goToSlide(idx)}
                                className={`h-1 rounded-full transition-all ${
                                    idx === currentIndex ? "w-4 bg-orange-500" : "w-1.5 bg-white/40"
                                }`}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
