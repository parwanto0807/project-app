"use client";

import React from "react";
import {
    Search,
    RefreshCw,
    WarehouseIcon,
    Filter,
    Monitor,
    Smartphone,
    CalendarDays,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import DateRangePicker from "@/components/shared/DateRangePicker";

interface InventoryFilterBarProps {
    searchTerm: string;
    setSearchTerm: (value: string) => void;
    period?: string;
    setPeriod?: (value: string) => void;
    startDate?: string;
    setStartDate?: (date: string) => void;
    endDate?: string;
    setEndDate?: (date: string) => void;
    warehouseFilter: string;
    setWarehouseFilter: (value: string) => void;
    warehouses: { id: string; name: string }[];
    statusFilter: string;
    setStatusFilter: (value: string) => void;
    viewMode: 'desktop' | 'mobile';
    onViewModeChange: (mode: 'desktop' | 'mobile') => void;
    lastUpdated: Date;
    onRefresh: () => void;
    loading: boolean;
}

const selectTriggerClass =
    "h-8 w-full text-[11px] font-medium rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-none focus:ring-2 focus:ring-blue-500/20 dark:text-slate-200";

export default function InventoryFilterBar({
    searchTerm,
    setSearchTerm,
    period,
    setPeriod,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    warehouseFilter,
    setWarehouseFilter,
    warehouses,
    statusFilter,
    setStatusFilter,
    viewMode,
    onViewModeChange,
    lastUpdated,
    onRefresh,
    loading,
}: InventoryFilterBarProps) {
    return (
        <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-2 shadow-2xs">
            <div className="flex flex-col xl:flex-row xl:items-center gap-2">
                {/* Search */}
                <div className="relative w-full xl:max-w-[280px] group">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                    <Input
                        placeholder="Cari nama barang, SKU, kategori..."
                        className="h-8 pl-8 pr-2.5 text-[11px] rounded-lg bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-none focus-visible:ring-2 focus-visible:ring-blue-500/20 dark:text-white"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                {/* Filters */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full xl:w-auto">
                    <div className="col-span-1 sm:w-[140px]">
                        {period !== undefined && setPeriod ? (
                            <div className="relative">
                                <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                                <Input
                                    type="month"
                                    value={period}
                                    onChange={(e) => setPeriod(e.target.value)}
                                    className="h-8 pl-8 pr-1 text-[11px] rounded-lg bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-none focus-visible:ring-2 focus-visible:ring-blue-500/20 dark:text-white"
                                />
                            </div>
                        ) : (
                            <DateRangePicker
                                startDate={startDate}
                                endDate={endDate}
                                onChange={(start, end) => {
                                    if (setStartDate) setStartDate(start);
                                    if (setEndDate) setEndDate(end);
                                }}
                            />
                        )}
                    </div>

                    <Select value={warehouseFilter} onValueChange={setWarehouseFilter}>
                        <SelectTrigger size="sm" className={cn(selectTriggerClass, "col-span-1 sm:w-[150px]")}>
                            <WarehouseIcon className="h-3.5 w-3.5 mr-1.5 text-slate-400 shrink-0" />
                            <SelectValue placeholder="Gudang" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl dark:bg-slate-900 dark:border-slate-800">
                            <SelectItem value="all">Semua Gudang</SelectItem>
                            {warehouses.map((wh) => (
                                <SelectItem key={wh.id} value={wh.id}>
                                    {wh.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger size="sm" className={cn(selectTriggerClass, "col-span-1 sm:w-[140px]")}>
                            <Filter className="h-3.5 w-3.5 mr-1.5 text-slate-400 shrink-0" />
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl dark:bg-slate-900 dark:border-slate-800">
                            <SelectItem value="all">Semua Status</SelectItem>
                            <SelectItem value="SAFE">Stok Aman</SelectItem>
                            <SelectItem value="WARNING">Stok Menipis</SelectItem>
                            <SelectItem value="CRITICAL">Stok Kritis</SelectItem>
                            <SelectItem value="inactive">Nonaktif</SelectItem>
                        </SelectContent>
                    </Select>

                    {/* View mode */}
                    <div className="col-span-2 sm:col-span-1 flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5 w-fit">
                        <button
                            type="button"
                            onClick={() => onViewModeChange('desktop')}
                            className={cn(
                                "inline-flex items-center justify-center h-7 w-8 rounded-md transition-colors",
                                viewMode === 'desktop'
                                    ? "bg-white dark:bg-slate-900 text-blue-600 shadow-2xs"
                                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            )}
                            title="Tampilan tabel"
                        >
                            <Monitor className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => onViewModeChange('mobile')}
                            className={cn(
                                "inline-flex items-center justify-center h-7 w-8 rounded-md transition-colors",
                                viewMode === 'mobile'
                                    ? "bg-white dark:bg-slate-900 text-blue-600 shadow-2xs"
                                    : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            )}
                            title="Tampilan kartu"
                        >
                            <Smartphone className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    {/* Sync + Refresh */}
                    <div className="col-span-2 sm:col-span-1 flex items-center gap-1.5 ml-auto">
                        <div className="hidden sm:flex items-center gap-1.5 px-2 h-8 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="tabular-nums">{format(lastUpdated, "HH:mm:ss")}</span>
                        </div>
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
            </div>
        </div>
    );
}
