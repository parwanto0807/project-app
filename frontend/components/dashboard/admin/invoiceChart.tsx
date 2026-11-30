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
import { BarChart3 } from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";
const ENDPOINTS = {
    customerList: `${API_BASE}/api/master/customer/getAllCustomers`,
};

interface InvoiceChartProps {
    data: MonthlyInvoiceData[];
    loading: boolean;
    onCustomerInvoiceChange?: (customerId: string) => void;
}

interface MonthlyInvoiceData {
    year: number;
    month: number;
    total: string | number;
    paid_total: string | number;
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

export function InvoiceChart({
    data,
    loading,
    onCustomerInvoiceChange,
}: InvoiceChartProps) {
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

    const handleCustomerInvoiceChange = (customerId: string) => {
        setSelectedCustomer(customerId);
        if (onCustomerInvoiceChange) {
            onCustomerInvoiceChange(customerId === "all" ? "" : customerId);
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
                <p className="text-xs">Tidak ada data invoice untuk ditampilkan</p>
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

    const totalData = displayedData.map((item) => parseFloat(String(item.total)) || 0);
    const paidTotalData = displayedData.map(
        (item) => parseFloat(String(item.paid_total)) || 0
    );

    const maxValue = Math.max(...totalData, ...paidTotalData, 1);
    const sumInvoiced = totalData.reduce((s, v) => s + v, 0);
    const sumPaid = paidTotalData.reduce((s, v) => s + v, 0);

    return (
        <div className="w-full space-y-3">
            {/* Compact Toolbar & Inline Metrics */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="flex items-center justify-between sm:justify-start gap-1.5 w-full lg:w-auto">
                    <Select
                        value={selectedCustomer}
                        onValueChange={handleCustomerInvoiceChange}
                    >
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

                    <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setRangeMonths(6)}
                            className={`px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold rounded-md transition-colors ${
                                rangeMonths === 6
                                    ? "bg-white dark:bg-slate-900 text-emerald-600 shadow-xs"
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
                                    ? "bg-white dark:bg-slate-900 text-emerald-600 shadow-xs"
                                    : "text-slate-500 hover:text-slate-800"
                            }`}
                        >
                            12B
                        </button>
                    </div>
                </div>

                {/* Summary Inline Pills (2 Columns on Mobile, Inline on Desktop) */}
                <div className="grid grid-cols-2 sm:flex items-center justify-between sm:justify-end gap-2 sm:gap-3 text-[11px] bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 sm:py-1 rounded-lg border border-slate-200/70 dark:border-slate-700/70">
                    <div className="flex items-center justify-center sm:justify-start gap-1.5">
                        <span className="h-2 w-2 rounded-xs bg-indigo-500 shrink-0" />
                        <span className="text-slate-400">Tagihan:</span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                            Rp {formatShortIDR(sumInvoiced)}
                        </span>
                    </div>
                    <span className="hidden sm:inline text-slate-300 dark:text-slate-600">|</span>
                    <div className="flex items-center justify-center sm:justify-start gap-1.5 border-l sm:border-l-0 border-slate-200/70 dark:border-slate-700 pl-2 sm:pl-0">
                        <span className="h-2 w-2 rounded-xs bg-emerald-500 shrink-0" />
                        <span className="text-slate-400">Lunas:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                            Rp {formatShortIDR(sumPaid)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Chart Area */}
            <div
                className="relative h-48 pt-6 pb-6 px-2 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800/80"
                onMouseLeave={() => setHoveredIndex(null)}
            >
                {/* Reference Lines */}
                <div className="absolute inset-x-3 top-6 bottom-6 flex flex-col justify-between pointer-events-none">
                    {[1, 0.5, 0].map((_, idx) => (
                        <div
                            key={idx}
                            className="w-full border-b border-dashed border-slate-200/80 dark:border-slate-800"
                        />
                    ))}
                </div>

                {/* Grouped Bars */}
                <div className="relative z-10 h-full flex items-end justify-between gap-2 sm:gap-3 px-2">
                    {displayedData.map((_, i) => {
                        const invVal = totalData[i];
                        const paidVal = paidTotalData[i];
                        const invPct = Math.max((invVal / maxValue) * 100, invVal > 0 ? 4 : 1);
                        const paidPct = Math.max((paidVal / maxValue) * 100, paidVal > 0 ? 4 : 1);
                        const isHovered = hoveredIndex === i;

                        return (
                            <div
                                key={i}
                                className="flex-1 h-full flex flex-col items-center justify-end relative cursor-pointer"
                                onMouseEnter={() => setHoveredIndex(i)}
                            >
                                {isHovered && (
                                    <div className="absolute -top-3 z-30 bg-slate-900 text-white text-[10px] px-2.5 py-1.5 rounded-md shadow-md whitespace-nowrap pointer-events-none">
                                        <div className="font-bold text-slate-200 mb-0.5">
                                            {fullLabels[i]}
                                        </div>
                                        <div className="text-indigo-300 tabular-nums">
                                            Tagihan: <strong>{formatIDR(invVal)}</strong>
                                        </div>
                                        <div className="text-emerald-300 tabular-nums">
                                            Dibayar: <strong>{formatIDR(paidVal)}</strong>
                                        </div>
                                    </div>
                                )}

                                <div className="w-full h-full flex items-end justify-center gap-1">
                                    {/* Total Invoiced Bar */}
                                    <div
                                        className="w-full max-w-[16px] rounded-t-sm bg-gradient-to-t from-indigo-600/85 to-indigo-400/85 transition-all duration-300"
                                        style={{ height: `${invPct}%` }}
                                    />
                                    {/* Paid Bar */}
                                    <div
                                        className="w-full max-w-[16px] rounded-t-sm bg-gradient-to-t from-emerald-600/90 to-emerald-400/90 transition-all duration-300"
                                        style={{ height: `${paidPct}%` }}
                                    />
                                </div>

                                <span className="absolute -bottom-5 text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                    {labels[i]}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
