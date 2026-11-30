"use client";

import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectItem,
} from "@/components/ui/select";
import { BarChart3, TrendingUp } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ENDPOINTS = {
    customerList: `${API_BASE}/api/master/customer/getAllCustomers`,
};

interface SalesChartProps {
    data: MonthlySalesData[];
    loading: boolean;
    onCustomerChange?: (customerId: string) => void;
}

interface MonthlySalesData {
    year: number;
    month: number;
    total: string | number;
    orderCount?: number;
    customerId?: string;
    customerName?: string;
}

interface Customer {
    id: string;
    name: string;
    code: string;
    branch: string;
}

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

function formatShortIDR(value: number) {
    const abs = Math.abs(value);
    if (abs >= 1_000_000_000) {
        return `${(value / 1_000_000_000).toLocaleString("id-ID", {
            minimumFractionDigits: 1,
            maximumFractionDigits: 2,
        })} M`;
    }
    if (abs >= 1_000_000) {
        return `${(value / 1_000_000).toLocaleString("id-ID", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 1,
        })} Jt`;
    }
    if (abs >= 1_000) {
        return `${Math.round(value / 1_000)} Rb`;
    }
    return String(value);
}

export function SalesChart({ data, loading, onCustomerChange }: SalesChartProps) {
    const [chartType, setChartType] = useState<"bar" | "area">("bar");
    const [rangeMonths, setRangeMonths] = useState<6 | 12>(6);
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const [selectedCustomer, setSelectedCustomer] = useState<string>("all");
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [customersLoading, setCustomersLoading] = useState(true);

    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                setCustomersLoading(true);
                const response = await fetch(ENDPOINTS.customerList, {
                    credentials: "include",
                });
                if (response.ok) {
                    const resData = await response.json();
                    setCustomers(
                        Array.isArray(resData)
                            ? resData
                            : resData.customers || resData.data || []
                    );
                }
            } catch (error) {
                console.error("Error fetching customers:", error);
            } finally {
                setCustomersLoading(false);
            }
        };
        fetchCustomers();
    }, []);

    const handleCustomerChange = (customerId: string) => {
        setSelectedCustomer(customerId);
        if (onCustomerChange) {
            onCustomerChange(customerId === "all" ? "" : customerId);
        }
    };

    const displayedData = data.slice(-rangeMonths);

    if (loading || customersLoading) {
        return (
            <div className="h-56 w-full flex flex-col justify-between p-2">
                <div className="flex justify-between">
                    <Skeleton className="h-7 w-44" />
                    <Skeleton className="h-7 w-36" />
                </div>
                <Skeleton className="h-40 w-full rounded-lg" />
            </div>
        );
    }

    if (!displayedData || displayedData.length === 0) {
        return (
            <div className="h-56 w-full flex flex-col items-center justify-center text-muted-foreground">
                <BarChart3 className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-xs">Tidak ada data penjualan untuk ditampilkan</p>
            </div>
        );
    }

    const monthNames = [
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

    const labels = displayedData.map(
        (item) => `${monthNames[item.month - 1]} '${String(item.year).slice(-2)}`
    );
    const fullLabels = displayedData.map(
        (item) => `${monthNames[item.month - 1]} ${item.year}`
    );

    const salesData = displayedData.map((item) => parseFloat(String(item.total)) || 0);
    const maxSales = Math.max(...salesData, 1);
    const totalSales = salesData.reduce((sum, val) => sum + val, 0);
    const avgSales = totalSales / (salesData.length || 1);

    // Skala proporsional terhadap 0..maxSales
    const barPercents = salesData.map((v) => Math.max((v / maxSales) * 100, v > 0 ? 4 : 1));

    return (
        <div className="w-full space-y-3">
            {/* Compact Toolbar & Inline KPI Summary */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full lg:w-auto">
                    <Select value={selectedCustomer} onValueChange={handleCustomerChange}>
                        <SelectTrigger className="h-7 flex-1 min-w-0 sm:flex-none sm:w-52 text-[11px] bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 rounded-lg">
                            <SelectValue placeholder="Filter Pelanggan" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all" className="text-xs">
                                Semua Pelanggan
                            </SelectItem>
                            {customers.map((customer) => (
                                <SelectItem
                                    key={customer.id}
                                    value={customer.id}
                                    className="text-xs"
                                >
                                    {customer.name}
                                    {customer.branch ? ` - ${customer.branch}` : ""}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <div className="flex items-center gap-1 shrink-0">
                        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5">
                            <button
                                type="button"
                                onClick={() => setRangeMonths(6)}
                                className={`px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold rounded-md transition-colors ${
                                    rangeMonths === 6
                                        ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                6B
                            </button>
                            <button
                                type="button"
                                onClick={() => setRangeMonths(12)}
                                className={`px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold rounded-md transition-colors ${
                                    rangeMonths === 12
                                        ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                12B
                            </button>
                        </div>

                        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5">
                            <button
                                type="button"
                                onClick={() => setChartType("bar")}
                                className={`px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold rounded-md transition-colors ${
                                    chartType === "bar"
                                        ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                Bar
                            </button>
                            <button
                                type="button"
                                onClick={() => setChartType("area")}
                                className={`px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold rounded-md transition-colors ${
                                    chartType === "area"
                                        ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}
                            >
                                Area
                            </button>
                        </div>
                    </div>
                </div>

                {/* Compact Inline Metrics (3 Equal Columns on Mobile, Inline Pill on Desktop) */}
                <div className="grid grid-cols-3 sm:flex items-center justify-between sm:justify-end gap-1.5 sm:gap-3 text-[11px] bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 sm:py-1 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                    <div className="text-center sm:text-left">
                        <span className="text-slate-400 text-[10px] sm:text-[11px] block sm:inline sm:mr-1">Total</span>
                        <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                            Rp {formatShortIDR(totalSales)}
                        </span>
                    </div>
                    <span className="hidden sm:inline text-slate-300 dark:text-slate-600">|</span>
                    <div className="text-center sm:text-left border-x sm:border-x-0 border-slate-200/70 dark:border-slate-700">
                        <span className="text-slate-400 text-[10px] sm:text-[11px] block sm:inline sm:mr-1">Rata-rata</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                            Rp {formatShortIDR(avgSales)}
                        </span>
                    </div>
                    <span className="hidden sm:inline text-slate-300 dark:text-slate-600">|</span>
                    <div className="text-center sm:text-left">
                        <span className="text-slate-400 text-[10px] sm:text-[11px] block sm:inline sm:mr-1">Tertinggi</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                            Rp {formatShortIDR(maxSales)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Chart Canvas Area */}
            <div
                className="relative h-48 pt-6 pb-6 px-2 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80"
                onMouseLeave={() => setHoveredIndex(null)}
            >
                {/* Horizontal Reference Grid Lines */}
                <div className="absolute inset-x-3 top-6 bottom-6 flex flex-col justify-between pointer-events-none">
                    {[1, 0.5, 0].map((ratio, idx) => (
                        <div
                            key={idx}
                            className="w-full border-b border-dashed border-slate-200/80 dark:border-slate-800"
                        />
                    ))}
                </div>

                {chartType === "bar" ? (
                    <div className="relative z-10 h-full flex items-end justify-between gap-1.5 sm:gap-3 px-2">
                        {salesData.map((val, i) => {
                            const isHovered = hoveredIndex === i;
                            const pct = barPercents[i];
                            return (
                                <div
                                    key={i}
                                    className="flex-1 h-full flex flex-col items-center justify-end group relative cursor-pointer"
                                    onMouseEnter={() => setHoveredIndex(i)}
                                >
                                    {/* Floating Tooltip on Hover */}
                                    {isHovered && (
                                        <div className="absolute -top-3 z-30 bg-slate-900 text-white text-[10px] px-2 py-1 rounded-md shadow-md whitespace-nowrap pointer-events-none">
                                            <div className="font-bold tabular-nums">
                                                {formatIDR(val)}
                                            </div>
                                            <div className="text-slate-300 text-[9px]">
                                                {fullLabels[i]}
                                                {displayedData[i]?.orderCount
                                                    ? ` • ${displayedData[i].orderCount} SO`
                                                    : ""}
                                            </div>
                                        </div>
                                    )}

                                    {/* Value label above bar */}
                                    <span
                                        className={`text-[9px] font-semibold mb-1 tabular-nums transition-colors ${
                                            isHovered
                                                ? "text-blue-600 dark:text-blue-400 font-bold"
                                                : "text-slate-500 dark:text-slate-400"
                                        }`}
                                    >
                                        {val > 0 ? formatShortIDR(val) : "-"}
                                    </span>

                                    {/* Bar */}
                                    <div
                                        className={`w-full max-w-[34px] rounded-t-md transition-all duration-300 ${
                                            isHovered
                                                ? "bg-gradient-to-t from-blue-600 to-indigo-500 shadow-sm shadow-blue-500/30"
                                                : "bg-gradient-to-t from-blue-600/85 to-blue-400/85"
                                        }`}
                                        style={{ height: `${pct}%` }}
                                    />

                                    {/* Month Label */}
                                    <span className="absolute -bottom-5 text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                        {labels[i]}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    /* Area / Line Chart */
                    <div className="relative z-10 h-full w-full px-2">
                        <svg
                            className="w-full h-full overflow-visible"
                            viewBox="0 0 600 140"
                            preserveAspectRatio="none"
                        >
                            <defs>
                                <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#2563eb" stopOpacity="0.28" />
                                    <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
                                </linearGradient>
                            </defs>
                            {(() => {
                                const pts = salesData.map((val, i) => {
                                    const x =
                                        salesData.length > 1
                                            ? (i / (salesData.length - 1)) * 600
                                            : 300;
                                    const y = 135 - (val / maxSales) * 120;
                                    return { x, y, val };
                                });
                                const linePath = pts
                                    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
                                    .join(" ");
                                const areaPath = `${linePath} L 600 138 L 0 138 Z`;
                                return (
                                    <>
                                        <path d={areaPath} fill="url(#salesAreaGrad)" />
                                        <path
                                            d={linePath}
                                            fill="none"
                                            stroke="#2563eb"
                                            strokeWidth="2.5"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </>
                                );
                            })()}
                        </svg>
                        <div className="absolute inset-0 flex items-end justify-between px-2">
                            {salesData.map((val, i) => (
                                <div
                                    key={i}
                                    className="flex-1 h-full flex flex-col items-center justify-end relative cursor-pointer"
                                    onMouseEnter={() => setHoveredIndex(i)}
                                >
                                    {hoveredIndex === i && (
                                        <div className="absolute top-0 z-30 bg-slate-900 text-white text-[10px] px-2 py-1 rounded-md shadow-md whitespace-nowrap">
                                            <div className="font-bold tabular-nums">
                                                {formatIDR(val)}
                                            </div>
                                            <div className="text-slate-300 text-[9px]">
                                                {fullLabels[i]}
                                            </div>
                                        </div>
                                    )}
                                    <span className="absolute -bottom-5 text-[10px] font-medium text-slate-500">
                                        {labels[i]}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
