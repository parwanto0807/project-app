import React from 'react';
import {
    BarChart3,
    ChevronUp,
    ChevronDown,
    DollarSign,
    ShoppingCart,
    CreditCard,
    PieChart,
    TrendingUp,
    AlertTriangle,
    AlertCircle,
    CheckCircle,
    Info,
} from 'lucide-react';
import Decimal from "decimal.js";

type DecimalType = InstanceType<typeof Decimal>;

interface SummaryTotals {
    totalSales: DecimalType;
    totalPR: DecimalType;
    totalUangMuka: DecimalType;
    totalLPP: DecimalType;
    profit: DecimalType;
    profitMargin: number;
    totalOrders: number;
    validOrdersCount: number;
}

interface SalesOrderSummaryProps {
    role: string;
    summaryExpanded: boolean;
    setSummaryExpanded: (expanded: boolean) => void;
    summaryTotals: SummaryTotals;
}

const formatCurrency = (amount: DecimalType): string => {
    return amount.toNumber().toLocaleString('id-ID');
};

const formatCompactIDR = (amount: DecimalType): string => {
    const val = amount.toNumber();
    const abs = Math.abs(val);
    const sign = val < 0 ? "-" : "";
    if (abs >= 1_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
    }
    if (abs >= 1_000_000) {
        return `${sign}Rp ${(abs / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} Jt`;
    }
    return `Rp ${val.toLocaleString("id-ID")}`;
};

const getAmountColor = (amount: DecimalType, sales: DecimalType): string => {
    if (sales.isZero()) return "text-slate-700 dark:text-slate-300";
    if (amount.gt(sales)) return "text-rose-600 dark:text-rose-400";
    if (amount.div(sales).gte(0.8)) return "text-amber-600 dark:text-amber-400";
    return "text-emerald-600 dark:text-emerald-400";
};

const getProgressBarWidth = (lpp: DecimalType, sales: DecimalType): number => {
    if (sales.isZero()) return 0;
    const percentage = lpp.div(sales).times(100).toNumber();
    return Math.max(0, Math.min(100, 100 - percentage));
};

const getPRStatusIcon = (pr: DecimalType, sales: DecimalType) => {
    if (sales.isZero()) return <Info className="h-3 w-3 text-slate-400" />;
    if (pr.gt(sales)) return <AlertTriangle className="h-3 w-3 text-rose-600" />;
    if (pr.div(sales).gte(0.8)) return <AlertCircle className="h-3 w-3 text-amber-600" />;
    return <CheckCircle className="h-3 w-3 text-emerald-600" />;
};

const getPRPercentageText = (pr: DecimalType, sales: DecimalType): string => {
    if (sales.isZero()) return "0% dari SO";
    return `${pr.div(sales).times(100).toFixed(1)}% dari nilai SO`;
};

export const SalesOrderSummary: React.FC<SalesOrderSummaryProps> = ({
    role,
    summaryExpanded,
    setSummaryExpanded,
    summaryTotals,
}) => {
    if (role !== "admin" && role !== "super") {
        return null;
    }

    const prRatio = summaryTotals.totalSales.isZero()
        ? "0.0"
        : summaryTotals.totalPR.div(summaryTotals.totalSales).times(100).toFixed(1);

    return (
        <div className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 font-sans">
            {/* Compact Always-Visible Executive Summary Bar */}
            <div
                onClick={() => setSummaryExpanded(!summaryExpanded)}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/50 transition-colors select-none"
            >
                <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400">
                        <BarChart3 className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Ringkasan Halaman Ini
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {summaryTotals.validOrdersCount} Aktif / {summaryTotals.totalOrders} Baris
                    </span>
                </div>

                {/* Inline Quick Metrics Pill Strip (Visible even when collapsed on Laptop) */}
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-[11px]">
                    <div className="hidden md:flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="text-slate-400">SO:</span>
                        <strong className="text-blue-600 dark:text-blue-400 tabular-nums">
                            {formatCompactIDR(summaryTotals.totalSales)}
                        </strong>
                    </div>
                    <span className="hidden md:inline text-slate-300 dark:text-slate-700">•</span>
                    <div className="hidden md:flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="text-slate-400">PR:</span>
                        <strong className="text-amber-600 dark:text-amber-400 tabular-nums">
                            {formatCompactIDR(summaryTotals.totalPR)}
                        </strong>
                        <span className="text-[10px] text-slate-400">({prRatio}%)</span>
                    </div>
                    <span className="hidden md:inline text-slate-300 dark:text-slate-700">•</span>
                    <div className="hidden sm:flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="text-slate-400">LPP:</span>
                        <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {formatCompactIDR(summaryTotals.totalLPP)}
                        </strong>
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-semibold text-[10px]">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Margin {summaryTotals.profitMargin.toFixed(1)}%
                    </div>
                    <button
                        type="button"
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline ml-1"
                    >
                        <span>{summaryExpanded ? "Tutup" : "Detail"}</span>
                        {summaryExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                        )}
                    </button>
                </div>
            </div>

            {/* Expandable Proportional 4-Column KPI Cards */}
            {summaryExpanded && (
                <div className="px-3.5 pb-3 pt-1.5 space-y-2.5 border-t border-slate-200/60 dark:border-slate-800/80 bg-white dark:bg-slate-900">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {/* 1. Total Nilai SO */}
                        <div className="rounded-xl p-2.5 sm:p-3 border border-blue-200/60 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Total Nilai SO Aktif
                                </span>
                                <div className="p-1 rounded-md bg-blue-100/80 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400">
                                    <DollarSign className="h-3 w-3" />
                                </div>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums truncate">
                                Rp {formatCurrency(summaryTotals.totalSales)}
                            </p>
                            <div className="flex items-center gap-1 mt-1 text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                                <TrendingUp className="h-3 w-3 shrink-0" />
                                <span className="truncate">{summaryTotals.validOrdersCount} SO Aktif (Non-Draft/Cancel)</span>
                            </div>
                        </div>

                        {/* 2. Total Estimasi PR */}
                        <div className="rounded-xl p-2.5 sm:p-3 border border-amber-200/60 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Total Estimasi PR
                                </span>
                                <div className="p-1 rounded-md bg-amber-100/80 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400">
                                    <ShoppingCart className="h-3 w-3" />
                                </div>
                            </div>
                            <p className={`text-xs sm:text-sm font-bold tabular-nums truncate ${getAmountColor(summaryTotals.totalPR, summaryTotals.totalSales)}`}>
                                Rp {formatCurrency(summaryTotals.totalPR)}
                            </p>
                            <div className="flex items-center gap-1 mt-1 text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                                {getPRStatusIcon(summaryTotals.totalPR, summaryTotals.totalSales)}
                                <span className="truncate">{getPRPercentageText(summaryTotals.totalPR, summaryTotals.totalSales)}</span>
                            </div>
                        </div>

                        {/* 3. Total ACC Finance (Uang Muka) */}
                        <div className="rounded-xl p-2.5 sm:p-3 border border-purple-200/60 dark:border-purple-900/50 bg-purple-50/40 dark:bg-purple-950/20">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Total ACC Finance (UM)
                                </span>
                                <div className="p-1 rounded-md bg-purple-100/80 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400">
                                    <CreditCard className="h-3 w-3" />
                                </div>
                            </div>
                            <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums truncate">
                                Rp {formatCurrency(summaryTotals.totalUangMuka)}
                            </p>
                            <p className="text-[10px] text-purple-600 dark:text-purple-400 font-medium mt-1 truncate">
                                Pencairan uang muka operasional
                            </p>
                        </div>

                        {/* 4. Realisasi LPP & Margin */}
                        <div className="rounded-xl p-2.5 sm:p-3 border border-emerald-200/60 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
                            <div className="flex items-center justify-between mb-1">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Realisasi Biaya (LPP)
                                </span>
                                <div className="p-1 rounded-md bg-emerald-100/80 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400">
                                    <PieChart className="h-3 w-3" />
                                </div>
                            </div>
                            <p className={`text-xs sm:text-sm font-bold tabular-nums truncate ${getAmountColor(summaryTotals.totalLPP, summaryTotals.totalSales)}`}>
                                Rp {formatCurrency(summaryTotals.totalLPP)}
                            </p>
                            <div className="mt-1 space-y-1">
                                <div className="flex justify-between items-center text-[10px]">
                                    <span className="text-slate-500">Estimasi Margin:</span>
                                    <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                        Rp {formatCurrency(summaryTotals.profit)} ({summaryTotals.profitMargin.toFixed(1)}%)
                                    </span>
                                </div>
                                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1">
                                    <div
                                        className="bg-emerald-500 h-1 rounded-full transition-all duration-500"
                                        style={{
                                            width: `${getProgressBarWidth(summaryTotals.totalLPP, summaryTotals.totalSales)}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
