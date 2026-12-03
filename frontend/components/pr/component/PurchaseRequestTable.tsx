"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PurchaseRequestTableProps } from "./types";
import { TableHeader } from "./sub-components/TableHeader";
import { DesktopTableView } from "./sub-components/DesktopTableView";
import { MobileCardView } from "./sub-components/MobileCardView";
import { Pagination } from "./sub-components/Pagination";
import SimplePurchaseRequestPdfDialog from "../prPdfDialog";
import { PurchaseRequestDetailSheet } from "../detailSheetPr";
import { SettleBudgetDialog } from "./sub-components/SettleBudgetDialog";
import { RefreshCw } from "lucide-react";
import { deletePurchaseRequest, updatePurchaseRequestStatus } from "@/lib/action/pr/pr";
import { PRStatus, PurchaseRequestWithRelations } from "@/types/pr";
import { Button } from "@/components/ui/button";
import CreateButtonPR from "./sub-components/createButtonPr";
import { useSession } from "@/components/clientSessionProvider";
import { ensureFreshToken } from "@/lib/http";
import { toast } from "sonner";

function getBaseEditPath(role?: string) {
    const paths: Record<string, string> = {
        super: "/super-admin-area/logistic/lpp/edit/",
        pic: "/pic-area/logistic/lpp/edit/",
        admin: "/admin-area/logistic/lpp/edit/",
    };
    return paths[role ?? "admin"] || "/admin-area/logistic/lpp/edit/";
}

function getBaseCreatePath(role?: string) {
    const paths: Record<string, string> = {
        super: "/super-admin-area/logistic/lpp/create/",
        pic: "/pic-area/logistic/lpp/create/",
        admin: "/admin-area/logistic/lpp/create/",
    };
    return paths[role ?? "admin"] || "/admin-area/logistic/lpp/create/";
}

function getBaseEditPrPath(role?: string) {
    const paths: Record<string, string> = {
        super: "/super-admin-area/logistic/pr/update/",
        pic: "/pic-area/logistic/pr/update/",
        admin: "/admin-area/logistic/pr/update/",
    };
    return paths[role ?? "admin"] || "/admin-area/logistic/pr/update/";
}

export function PurchaseRequestTable(props: PurchaseRequestTableProps) {
    const router = useRouter();
    const searchParams = useSearchParams();

    const {
        purchaseRequests,
        isLoading,
        isError,
        role,
        pagination,
        currentSearch = "",
        currentStatus,
        currentProjectId,
        currentDateFrom,
        currentDateTo,
        currentTab = "umum",
    } = props;

    const [selectedPurchaseRequest, setSelectedPurchaseRequest] =
        useState<PurchaseRequestWithRelations | null>(null);
    const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
    const [detailOpen, setDetailOpen] = useState(false);
    const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
    const [selectedPR, setSelectedPR] = useState<PurchaseRequestWithRelations | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [isChangingPage, setIsChangingPage] = useState(false);
    const [settleDialogOpen, setSettleDialogOpen] = useState(false);
    const [settlePr, setSettlePr] = useState<PurchaseRequestWithRelations | null>(null);
    const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
    const { user, isLoading: userLoading } = useSession();

    const urlPage = Number(searchParams.get("page")) || 1;
    const urlPageSize = Number(searchParams.get("limit")) || 10;
    const urlSearch = searchParams.get("search") || "";
    const urlFilter = searchParams.get("filter") || "on-progress";
    const urlStatus = searchParams.get("status") || "";
    const urlProject = searchParams.get("projectId") || "";
    const highlightId = searchParams.get("highlightId") || "";

    const [prevSearchParams, setPrevSearchParams] = useState(searchParams.toString());

    useEffect(() => {
        if (!isLoading) {
            const currentParams = searchParams.toString();
            if (currentParams !== prevSearchParams) {
                setIsChangingPage(false);
                setPrevSearchParams(currentParams);
            }
        }
    }, [isLoading, searchParams, prevSearchParams]);

    useEffect(() => {
        if (isChangingPage) {
            const timeout = setTimeout(() => {
                setIsChangingPage(false);
            }, 3000);
            return () => clearTimeout(timeout);
        }
    }, [isChangingPage]);

    const updateURL = (updates: Record<string, string | undefined>) => {
        setIsChangingPage(true);
        const params = new URLSearchParams(searchParams.toString());

        Object.entries(updates).forEach(([key, value]) => {
            if (value === undefined || value === "") {
                params.delete(key);
            } else {
                params.set(key, value);
            }
        });

        if (Object.keys(updates).some((key) => key !== "page")) {
            params.set("page", "1");
        }

        router.push(`?${params.toString()}`);
    };

    const handleSearchChange = async (search: string) => {
        return new Promise<void>((resolve) => {
            updateURL({ search });
            resolve();
        });
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
    };

    const handleTabChange = (tab: "all" | "umum" | "project") => {
        updateURL({ tab, page: "1", search: "" });
    };

    const handlePrNumberSearch = (tab: "umum" | "project", search: string) => {
        updateURL({ tab, search, page: "1" });
    };

    const handleStatusFilterChange = (status: PRStatus | undefined) => {
        updateURL({ status: status || undefined });
    };

    const handleProjectFilterChange = (projectId: string) => {
        updateURL({ projectId });
    };

    const handleDateFilterChange = (dateFrom?: Date, dateTo?: Date) => {
        updateURL({
            dateFrom: dateFrom?.toISOString(),
            dateTo: dateTo?.toISOString(),
        });
    };

    const handlePageChange = (page: number) => {
        if (isChangingPage) return;
        updateURL({ page: page.toString() });
    };

    const handleLimitChange = (limit: number) => {
        if (isChangingPage) return;
        updateURL({ limit: limit.toString(), page: "1" });
    };

    const handleClearFilters = () => {
        if (isChangingPage) return;
        setIsChangingPage(true);
        router.push("?");
        setShowFilters(false);
    };

    const handleClearDateFilters = () => {
        if (isChangingPage) return;
        handleDateFilterChange(undefined, undefined);
    };

    const handleDateFilterApply = () => {
        setShowFilters(false);
    };

    const handleToggleRowExpansion = (prId: string) => {
        setExpandedRows((prev) => {
            const next = new Set(prev);
            if (next.has(prId)) next.delete(prId);
            else next.add(prId);
            return next;
        });
    };

    const handleDelete = async (id: string) => {
        if (window.confirm("Apakah Anda yakin ingin menghapus Purchase Request ini?")) {
            setIsDeleting(true);
            try {
                await ensureFreshToken();
                await deletePurchaseRequest(id);
                toast.success("Purchase Request berhasil dihapus");
                router.refresh();
            } catch (error) {
                console.error("Failed to delete purchase request:", error);
                const message =
                    error instanceof Error ? error.message : "Gagal menghapus Purchase Request";
                toast.error(message);
            } finally {
                setIsDeleting(false);
            }
        }
    };

    const handleStatusUpdate = async (id: string, status: string) => {
        try {
            const validStatuses = [
                "DRAFT",
                "REVISION_NEEDED",
                "SUBMITTED",
                "APPROVED",
                "REJECTED",
                "COMPLETED",
            ];
            if (!validStatuses.includes(status)) {
                console.error(`Invalid status: ${status}`);
                return;
            }

            await ensureFreshToken();
            await updatePurchaseRequestStatus(id, { status: status as PRStatus });
            toast.success(`Status Purchase Request berhasil diubah ke ${status}`);
            router.refresh();
            setDetailOpen(false);
        } catch (error) {
            console.error("Failed to update purchase request status:", error);
            const message =
                error instanceof Error ? error.message : "Gagal mengupdate status Purchase Request";
            toast.error(message);
        }
    };

    const handleViewDetail = (pr: PurchaseRequestWithRelations) => {
        setSelectedPR(pr);
        setDetailOpen(true);
    };

    const handleViewPdf = (pr: PurchaseRequestWithRelations) => {
        setSelectedPurchaseRequest(pr);
        setPdfDialogOpen(true);
    };

    const handleSettleBudget = (prId: string) => {
        const pr = purchaseRequests.find((p) => p.id === prId);
        if (pr) {
            setSettlePr(pr);
            setSettleDialogOpen(true);
        }
    };

    const handleRefresh = () => {
        if (!userLoading) {
            router.refresh();
        }
    };

    const projects = useMemo(
        () =>
            Array.from(
                new Map(
                    purchaseRequests
                        .filter((pr) => pr.project?.name)
                        .map((pr) => [
                            pr.projectId,
                            {
                                id: pr.projectId,
                                name: pr.project?.name || pr.projectId,
                            },
                        ])
                ).values()
            ),
        [purchaseRequests]
    );

    const localDateFrom = currentDateFrom?.toISOString().split("T")[0] || "";
    const localDateTo = currentDateTo?.toISOString().split("T")[0] || "";
    const isCreateButtonDisabled = isLoading || userLoading || isChangingPage;

    const getSerialNumber = (index: number) =>
        (pagination.page - 1) * pagination.limit + index + 1;

    const handleCreateLpp = (id: string) => {
        if (isChangingPage) return;

        const pr = purchaseRequests?.find((p) => p.id === id);
        if (!pr) return;

        const allDetails =
            pr.uangMuka?.flatMap(
                (um) => um.pertanggungjawaban?.flatMap((pj) => pj.details ?? []) ?? []
            ) ?? [];

        const query = new URLSearchParams({
            page: String(urlPage),
            limit: String(urlPageSize),
            search: urlSearch,
            filter: urlFilter,
            status: urlStatus,
            projectId: urlProject,
        }).toString();

        const appendQuery = query ? `?${query}` : "";

        if (allDetails.length === 0) {
            router.push(`${getBaseCreatePath(role)}${id}${appendQuery}&highlightId=${pr.id}`);
        } else {
            router.push(`${getBaseEditPath(role)}${id}${appendQuery}&highlightId=${pr.id}`);
        }
    };

    useEffect(() => {
        if (!highlightId) return;

        const highlightElement = rowRefs.current[highlightId];
        if (!highlightElement) return;

        const ANIMATION_CLASSES = [
            "bg-yellow-100",
            "dark:bg-yellow-900/40",
            "ring-1",
            "ring-yellow-400",
            "transition-all",
            "duration-500",
        ];

        const scrollTimer = setTimeout(() => {
            highlightElement.scrollIntoView({
                behavior: "smooth",
                block: "center",
                inline: "nearest",
            });
        }, 300);

        highlightElement.classList.add(...ANIMATION_CLASSES);

        const cleanupTimer = setTimeout(() => {
            highlightElement.classList.remove(...ANIMATION_CLASSES);
            const params = new URLSearchParams(window.location.search);
            params.delete("highlightId");
            const newUrl = params.toString()
                ? `${window.location.pathname}?${params.toString()}`
                : window.location.pathname;
            window.history.replaceState({}, "", newUrl);
        }, 5000);

        return () => {
            clearTimeout(scrollTimer);
            clearTimeout(cleanupTimer);
            highlightElement.classList.remove(...ANIMATION_CLASSES);
        };
    }, [highlightId]);

    const showSkeleton = isLoading || isChangingPage;

    if (isError) {
        return (
            <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 font-sans">
                <div>
                    <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-300">
                        Gagal memuat Purchase Request
                    </h3>
                    <p className="text-xs text-rose-700 dark:text-rose-400 mt-0.5">
                        Terjadi kesalahan saat mengambil data Purchase Request.
                    </p>
                </div>
                <Button
                    onClick={() => router.refresh()}
                    variant="outline"
                    size="sm"
                    disabled={userLoading}
                    className="h-8 text-xs rounded-lg self-start sm:self-auto"
                >
                    {userLoading ? "Loading..." : "Coba Lagi"}
                </Button>
            </div>
        );
    }

    const handleEditPr = (pr: PurchaseRequestWithRelations) => {
        const query = new URLSearchParams({
            page: String(urlPage),
            limit: String(urlPageSize),
            search: urlSearch,
            filter: urlFilter,
            status: urlStatus,
            projectId: urlProject,
            tab: currentTab,
        }).toString();
        const basePath = getBaseEditPrPath(role);
        router.push(`${basePath}${pr.id}?highlightId=${pr.id}&${query}`);
    };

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
                                        Purchase Request Management
                                    </h1>
                                    <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800 shrink-0 tabular-nums">
                                        {pagination.totalCount.toLocaleString("id-ID")} PR
                                    </span>
                                </div>
                                <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    Pengajuan Pengadaan &amp; Stok • Monitoring Uang Muka • Realisasi LPP
                                </p>
                            </div>
                        </div>

                        <Button
                            variant="outline"
                            size="icon"
                            onClick={handleRefresh}
                            disabled={showSkeleton}
                            className="xl:hidden h-7 w-7 rounded-lg border-slate-200 dark:border-slate-700 shrink-0"
                            title="Refresh Data"
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${showSkeleton ? "animate-spin" : ""}`} />
                        </Button>
                    </div>

                    {/* Right: Integrated Search, Filter, Refresh & Create Button */}
                    <div className="flex flex-col sm:flex-row sm:flex-wrap xl:flex-nowrap items-stretch sm:items-center gap-1.5">
                        <TableHeader
                            searchInput={currentSearch}
                            showFilters={showFilters}
                            localDateFrom={localDateFrom}
                            localDateTo={localDateTo}
                            currentStatus={currentStatus}
                            currentProjectId={currentProjectId}
                            projects={projects}
                            onSearchSubmit={handleSearchSubmit}
                            onSearchChange={handleSearchChange}
                            onShowFiltersChange={setShowFilters}
                            onLocalDateFromChange={(date) => {
                                const dateFrom = date ? new Date(date) : undefined;
                                handleDateFilterChange(dateFrom, currentDateTo);
                            }}
                            onLocalDateToChange={(date) => {
                                const dateTo = date ? new Date(date) : undefined;
                                handleDateFilterChange(currentDateFrom, dateTo);
                            }}
                            onStatusFilterChange={handleStatusFilterChange}
                            onProjectFilterChange={handleProjectFilterChange}
                            onDateFilterApply={handleDateFilterApply}
                            onClearDateFilters={handleClearDateFilters}
                            onClearFilters={handleClearFilters}
                            userLoading={userLoading}
                            isDataFetching={showSkeleton}
                        />

                        <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleRefresh}
                                disabled={showSkeleton}
                                className="hidden xl:inline-flex h-8 w-8 p-0 rounded-lg border-slate-200 dark:border-slate-700"
                                title="Refresh Data"
                            >
                                <RefreshCw className={`h-3.5 w-3.5 ${showSkeleton ? "animate-spin" : ""}`} />
                            </Button>

                            <CreateButtonPR
                                role={user?.role || role || "admin"}
                                onSuccess={handleRefresh}
                                variant="default"
                                size="sm"
                                colorScheme="blue"
                                disabled={isCreateButtonDisabled}
                                className="w-full sm:w-auto h-8 text-xs px-3 rounded-lg shadow-none hover:scale-100"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* DESKTOP TABLE VIEW */}
            <div className="hidden lg:block">
                <DesktopTableView
                    purchaseRequests={purchaseRequests}
                    isLoading={false}
                    expandedRows={expandedRows}
                    role={role}
                    isDeleting={isDeleting}
                    onToggleRowExpansion={handleToggleRowExpansion}
                    onViewDetail={handleViewDetail}
                    onViewPdf={handleViewPdf}
                    onCreateLpp={handleCreateLpp}
                    enableTabFilter={true}
                    activeTab={currentTab}
                    onTabChange={handleTabChange}
                    onPrNumberSearch={handlePrNumberSearch}
                    onEdit={handleEditPr}
                    onDelete={handleDelete}
                    getSerialNumber={getSerialNumber}
                    showSkeleton={showSkeleton}
                    skeletonRows={pagination.limit}
                    counts={pagination.counts}
                    onSettleBudget={handleSettleBudget}
                />
            </div>

            {/* MOBILE & TABLET VIEW (with Compact Tab Switcher) */}
            <div className="lg:hidden space-y-2.5">
                <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
                    {(
                        [
                            { id: "umum", label: "PR Umum", count: pagination.counts?.umum },
                            { id: "project", label: "PR Project", count: pagination.counts?.project },
                            { id: "all", label: "Semua", count: pagination.counts?.all },
                        ] as const
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => handleTabChange(t.id)}
                            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors ${
                                currentTab === t.id
                                    ? "bg-blue-600 text-white"
                                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                            }`}
                        >
                            <span>{t.label}</span>
                            {t.count !== undefined && (
                                <span
                                    className={`text-[10px] px-1.5 py-0 rounded-full tabular-nums ${
                                        currentTab === t.id
                                            ? "bg-white/20 text-white"
                                            : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                                    }`}
                                >
                                    {t.count}
                                </span>
                            )}
                        </button>
                    ))}
                </div>

                <MobileCardView
                    purchaseRequests={purchaseRequests}
                    isLoading={showSkeleton}
                    expandedRows={expandedRows}
                    role={role}
                    isDeleting={isDeleting}
                    hasActiveFilters={Boolean(
                        currentSearch || currentStatus || currentProjectId || currentDateFrom
                    )}
                    onToggleRowExpansion={handleToggleRowExpansion}
                    onViewPdf={handleViewPdf}
                    onEdit={handleEditPr}
                    onDelete={handleDelete}
                />
            </div>

            {/* BOTTOM PAGINATION BAR */}
            {!showSkeleton && pagination.totalCount > 0 && (
                <Pagination
                    pagination={pagination}
                    totalPages={Math.ceil(pagination.totalCount / pagination.limit)}
                    onPageChange={handlePageChange}
                    onLimitChange={handleLimitChange}
                />
            )}

            {/* DIALOGS */}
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

            <SettleBudgetDialog
                open={settleDialogOpen}
                onOpenChange={setSettleDialogOpen}
                pr={settlePr}
                onSuccess={handleRefresh}
            />
        </div>
    );
}
