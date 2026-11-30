import * as React from "react";
import Decimal from "decimal.js";
import {
    BarChart2,
    TrendingDown,
    TrendingUp,
} from "lucide-react";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import { SalesOrder } from "@/types/salesOrder";

export function TrendCell({ order }: { order: SalesOrder }) {
    const [isOpen, setIsOpen] = React.useState(false);

    const allDetails = order.spk?.flatMap(spk =>
        spk.purchaseRequest?.flatMap(pr => pr.details ?? []) ?? []
    ) ?? [];

    if (allDetails.length === 0) {
        return <span className="text-[11px] text-slate-300 dark:text-slate-600">—</span>;
    }

    const totalBiaya = allDetails.reduce((sum, detail) => {
        const detailJumlah = new Decimal(detail.estimasiTotalHarga ?? 0);
        return sum.plus(detailJumlah);
    }, new Decimal(0));

    const totalSales = (order.items ?? []).reduce(
        (sum, item) => sum.plus(new Decimal(item.qty ?? 0).times(new Decimal(item.unitPrice ?? 0))),
        new Decimal(0)
    );

    if (totalSales.isZero()) {
        return <span className="text-[11px] text-slate-300 dark:text-slate-600">—</span>;
    }

    const ratio = totalBiaya.div(totalSales);
    const ratioPercent = ratio.times(100).toFixed(0);
    const ratioPercentDetail = ratio.times(100).toFixed(1);

    let IconComponent = TrendingUp;
    let colorClass = "text-emerald-700 dark:text-emerald-300";
    let pillBg = "bg-emerald-50 border-emerald-200/80 dark:bg-emerald-950/50 dark:border-emerald-800/70";
    let statusText = "Sehat";

    if (ratio.gt(1)) {
        IconComponent = TrendingDown;
        colorClass = "text-rose-700 dark:text-rose-300";
        pillBg = "bg-rose-50 border-rose-200/80 dark:bg-rose-950/50 dark:border-rose-800/70";
        statusText = "Overbudget";
    } else if (ratio.gte(0.8)) {
        IconComponent = BarChart2;
        colorClass = "text-amber-700 dark:text-amber-300";
        pillBg = "bg-amber-50 border-amber-200/80 dark:bg-amber-950/50 dark:border-amber-800/70";
        statusText = "Warning";
    }

    const formattedBiaya = new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(totalBiaya.toNumber());

    const formattedSales = new Intl.NumberFormat("id-ID", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    }).format(totalSales.toNumber());

    return (
        <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
            <Popover open={isOpen} onOpenChange={setIsOpen}>
                <PopoverTrigger asChild>
                    <button
                        type="button"
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold tabular-nums transition-transform hover:scale-105 cursor-pointer ${pillBg} ${colorClass}`}
                        onMouseEnter={() => setIsOpen(true)}
                        onMouseLeave={() => setIsOpen(false)}
                    >
                        <IconComponent className="h-3 w-3 shrink-0" />
                        <span>{ratioPercent}%</span>
                    </button>
                </PopoverTrigger>
                <PopoverContent
                    className="w-72 p-3 font-sans"
                    align="center"
                    onMouseEnter={() => setIsOpen(true)}
                    onMouseLeave={() => setIsOpen(false)}
                >
                    <div className="space-y-2.5">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-1.5">
                                <IconComponent className={`h-4 w-4 ${colorClass}`} />
                                <h4 className="font-bold text-xs text-slate-800 dark:text-slate-100">
                                    Analisa Rasio Biaya PR
                                </h4>
                            </div>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${pillBg} ${colorClass}`}>
                                {statusText} ({ratioPercentDetail}%)
                            </span>
                        </div>

                        <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500">Total Estimasi PR:</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">Rp {formattedBiaya}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500">Nilai Kontrak SO:</span>
                                <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">Rp {formattedSales}</span>
                            </div>
                            <div className="border-t border-slate-100 dark:border-slate-800 pt-1.5 flex justify-between items-center">
                                <span className="text-slate-500 font-medium">Rasio Biaya / SO:</span>
                                <span className={`font-bold tabular-nums ${colorClass}`}>{ratioPercentDetail}%</span>
                            </div>
                        </div>

                        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-2 space-y-1 text-[11px]">
                            <p className="font-semibold text-slate-700 dark:text-slate-300 mb-1">Indikator Margin:</p>
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                <span>0–80%: Sehat (Margin aman)</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <span className="h-2 w-2 rounded-full bg-amber-500" />
                                <span>80–100%: Warning (Margin tipis)</span>
                            </div>
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <span className="h-2 w-2 rounded-full bg-rose-500" />
                                <span>&gt;100%: Overbudget (Biaya &gt; SO)</span>
                            </div>
                        </div>
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    );
}
