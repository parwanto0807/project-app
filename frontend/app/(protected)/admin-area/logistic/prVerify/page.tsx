"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { AdminLayout } from "@/components/admin-panel/admin-layout";
import { LayoutProps } from "@/types/layout";
import { PurchaseRequestVerifyTable } from "@/components/prVerify/tableData";
import { usePurchaseRequest } from "@/hooks/use-pr";
import { AdminLoading } from "@/components/admin-loading";
import { PurchaseRequestFilters, PurchaseRequest, PaginationInfo } from "@/types/pr";
import { useSession } from "@/components/clientSessionProvider";
import { ensureFreshToken } from "@/lib/http";

const STORAGE_KEY = "prVerify_filters";
const VALID_STATUSES = new Set([
    "DRAFT",
    "REVISION_NEEDED",
    "SUBMITTED",
    "APPROVED",
    "REJECTED",
    "COMPLETED",
]);

function parseInitialFilters(searchParams: URLSearchParams): PurchaseRequestFilters {
    const hasUrlFilter =
        searchParams.has("status") ||
        searchParams.has("search") ||
        searchParams.has("projectId") ||
        searchParams.has("dateFrom") ||
        searchParams.has("dateTo") ||
        searchParams.has("page") ||
        searchParams.has("limit");

    if (hasUrlFilter) {
        const rawStatus = searchParams.get("status");
        const status =
            rawStatus === "ALL"
                ? undefined
                : rawStatus && VALID_STATUSES.has(rawStatus)
                    ? (rawStatus as PurchaseRequestFilters["status"])
                    : "SUBMITTED";
        const dateFromStr = searchParams.get("dateFrom");
        const dateToStr = searchParams.get("dateTo");
        const parsedPage = Number(searchParams.get("page"));
        const parsedLimit = Number(searchParams.get("limit"));

        return {
            status,
            projectId: searchParams.get("projectId") || undefined,
            dateFrom: dateFromStr ? new Date(dateFromStr) : undefined,
            dateTo: dateToStr ? new Date(dateToStr) : undefined,
            search: searchParams.get("search") || "",
            page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
            limit: Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 50,
        };
    }

    if (typeof window !== "undefined") {
        try {
            const saved = sessionStorage.getItem(STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.dateFrom) parsed.dateFrom = new Date(parsed.dateFrom);
                if (parsed.dateTo) parsed.dateTo = new Date(parsed.dateTo);
                return {
                    status: parsed.status ?? "SUBMITTED",
                    projectId: parsed.projectId || undefined,
                    dateFrom: parsed.dateFrom,
                    dateTo: parsed.dateTo,
                    search: parsed.search || "",
                    page: parsed.page || 1,
                    limit: parsed.limit || 50,
                };
            }
        } catch {}
    }

    return { status: "SUBMITTED", page: 1, limit: 50, search: "" };
}

function saveFilters(f: PurchaseRequestFilters) {
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(f));
    } catch {}
}

function PrVerifyPageContent() {
    const pathname = usePathname();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user, isLoading: userLoading } = useSession();

    const [filters, setFilters] = useState<PurchaseRequestFilters>(() =>
        parseInitialFilters(searchParams)
    );
    const [isInitialLoad, setIsInitialLoad] = useState(true);
    const [isFetching, setIsFetching] = useState(false);

    const setFiltersAndPersist = useCallback(
        (
            updater:
                | PurchaseRequestFilters
                | ((prev: PurchaseRequestFilters) => PurchaseRequestFilters)
        ) => {
            setFilters((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                saveFilters(next);
                return next;
            });
        },
        []
    );

    // Sync URL query params with active filters
    useEffect(() => {
        const params = new URLSearchParams();
        if (filters.status) {
            params.set("status", filters.status);
        } else {
            params.set("status", "ALL");
        }
        if (filters.projectId) params.set("projectId", filters.projectId);
        if (filters.dateFrom) params.set("dateFrom", filters.dateFrom.toISOString().split("T")[0]);
        if (filters.dateTo) params.set("dateTo", filters.dateTo.toISOString().split("T")[0]);
        params.set("page", String(filters.page || 1));
        params.set("limit", String(filters.limit || 50));
        if (filters.search) params.set("search", filters.search);
        const qs = params.toString();
        window.history.replaceState(null, "", `${pathname}${qs ? `?${qs}` : ""}`);
    }, [filters, pathname]);

    // Allow both admin & super role
    useEffect(() => {
        if (!userLoading && user && user.role !== "admin" && user.role !== "super") {
            router.replace("/unauthorized");
        }
    }, [user, userLoading, router]);

    const {
        purchaseRequests,
        pagination,
        loading,
        error,
        fetchAllPurchaseRequests,
        deletePurchaseRequest,
        updatePurchaseRequestStatus,
    } = usePurchaseRequest();

    const loadData = useCallback(
        async (targetFilters: PurchaseRequestFilters) => {
            setIsFetching(true);
            try {
                await ensureFreshToken();
                await fetchAllPurchaseRequests(targetFilters);
            } finally {
                setIsFetching(false);
                setIsInitialLoad(false);
            }
        },
        [fetchAllPurchaseRequests]
    );

    useEffect(() => {
        loadData(filters);
    }, [filters, loadData]);

    const filteredRequests = purchaseRequests || [];

    const handleRefresh = useCallback(() => {
        loadData(filters);
    }, [filters, loadData]);

    const handlePageChange = useCallback(
        (page: number) => {
            setFiltersAndPersist((prev) => ({ ...prev, page }));
        },
        [setFiltersAndPersist]
    );

    const handleLimitChange = useCallback(
        (limit: number) => {
            setFiltersAndPersist((prev) => ({ ...prev, limit, page: 1 }));
        },
        [setFiltersAndPersist]
    );

    const handleSearchChange = useCallback(
        (search: string) => {
            setFiltersAndPersist((prev) => ({ ...prev, search, page: 1 }));
        },
        [setFiltersAndPersist]
    );

    const handleStatusFilterChange = useCallback(
        (status: PurchaseRequestFilters["status"]) => {
            setFiltersAndPersist((prev) => ({ ...prev, status, page: 1 }));
        },
        [setFiltersAndPersist]
    );

    const handleProjectFilterChange = useCallback(
        (projectId: string) => {
            setFiltersAndPersist((prev) => ({
                ...prev,
                projectId: projectId === "ALL" ? undefined : projectId,
                page: 1,
            }));
        },
        [setFiltersAndPersist]
    );

    const handleDateFilterChange = useCallback(
        (dateFrom?: Date, dateTo?: Date) => {
            setFiltersAndPersist((prev) => ({ ...prev, dateFrom, dateTo, page: 1 }));
        },
        [setFiltersAndPersist]
    );

    const handleClearFilters = useCallback(() => {
        setFiltersAndPersist({
            status: "SUBMITTED",
            projectId: undefined,
            dateFrom: undefined,
            dateTo: undefined,
            page: 1,
            limit: 50,
            search: "",
        });
    }, [setFiltersAndPersist]);

    const handleDelete = async (id: string) => {
        if (window.confirm("Apakah Anda yakin ingin menghapus Purchase Request ini?")) {
            try {
                await ensureFreshToken();
                await deletePurchaseRequest(id);
                toast.success("Purchase request berhasil dihapus");
                loadData(filters);
            } catch (err) {
                console.error("Failed to delete purchase request:", err);
                toast.error("Gagal menghapus purchase request");
            }
        }
    };

    // Handle status update dengan ensureFreshToken() agar Server Action tidak 401 saat token expired
    const handleStatusUpdate = async (
        id: string,
        status: PurchaseRequest["status"],
        catatan?: string,
        warehouseAllocations?: Record<string, any[]>
    ) => {
        let toastId: string | number | undefined;

        try {
            if (status === "COMPLETED") {
                const targetPR = purchaseRequests.find((pr) => pr.id === id);
                const hasExistingUM =
                    Array.isArray(targetPR?.uangMuka) && targetPR.uangMuka.length > 0;
                const umEligibleAmount = (targetPR?.details || []).reduce((sum, detail) => {
                    const amount = Number(detail.estimasiTotalHarga || 0);
                    if (targetPR?.spkId) {
                        return detail.sourceProduct === "OPERATIONAL" ? sum + amount : sum;
                    }
                    return detail.sourceProduct !== "PENGAMBILAN_STOK" ? sum + amount : sum;
                }, 0);

                // Hanya arahkan ke form Pengajuan Uang Muka jika PR memang punya biaya UM & belum pernah diajukan
                const needsUangMuka = !targetPR || (!hasExistingUM && umEligibleAmount > 0);
                if (needsUangMuka) {
                    toast.info("PR sudah di-approve. Mengarahkan ke proses pengajuan biaya...");
                    router.push(`/admin-area/finance/prApprove/create/${id}`);
                    return;
                }
            }

            toastId = toast.loading(`Memproses perubahan status ke ${status}...`);

            // Pastikan cookie accessToken segar sebelum Server Action berjalan
            const tokenOk = await ensureFreshToken();
            if (!tokenOk) {
                toast.error("Sesi login Anda telah habis. Silakan login ulang.", {
                    id: toastId,
                    duration: 5000,
                });
                return;
            }

            const result = await updatePurchaseRequestStatus(id, {
                status,
                remarks: catatan,
                warehouseAllocations,
            });

            toast.success(`Status Purchase Request berhasil diubah ke ${status}`, {
                id: toastId,
            });

            if (status === "APPROVED" && result) {
                const resultWithPO = result as PurchaseRequest & {
                    autoCreatedPO?: {
                        id: string;
                        poNumber: string;
                        message: string;
                        multiple?: boolean;
                        pos?: Array<{ id: string; poNumber: string }>;
                        summary?: string;
                    };
                    poCreationWarning?: {
                        message: string;
                        error: string;
                    };
                };

                if (resultWithPO.autoCreatedPO) {
                    if (resultWithPO.autoCreatedPO.multiple && resultWithPO.autoCreatedPO.pos) {
                        const poNumbers = resultWithPO.autoCreatedPO.pos
                            .map((po) => po.poNumber)
                            .join(", ");
                        toast.success(
                            `${resultWithPO.autoCreatedPO.pos.length} Purchase Order dibuat otomatis: ${poNumbers}`,
                            { duration: 6000 }
                        );
                    } else {
                        toast.success(
                            `${resultWithPO.autoCreatedPO.message}: ${resultWithPO.autoCreatedPO.poNumber}`,
                            { duration: 5000 }
                        );
                    }
                } else if (resultWithPO.poCreationWarning) {
                    toast.warning(resultWithPO.poCreationWarning.message, {
                        duration: 6000,
                        description: resultWithPO.poCreationWarning.error,
                    });
                }
            }

            loadData(filters);
        } catch (err) {
            console.error("Failed to update purchase request status:", err);

            if (toastId) {
                toast.dismiss(toastId);
            }

            const errorMessage = err instanceof Error ? err.message : "Unknown error";

            if (errorMessage.includes("Tidak dapat membatalkan approval")) {
                toast.warning(errorMessage, { duration: 5000 });
            } else if (/token expired|unauthorized|401/i.test(errorMessage)) {
                toast.error("Sesi login habis (401). Silakan refresh halaman atau login ulang.", {
                    duration: 6000,
                });
            } else {
                toast.error(`Gagal mengupdate status: ${errorMessage}`, { duration: 6000 });
            }
        }
    };

    if (userLoading || isInitialLoad) {
        return <AdminLoading message="Memuat data Verifikasi Purchase Request..." />;
    }

    if (error) {
        return (
            <AdminLayout title="Verifikasi Purchase Request" role="admin">
                <div className="p-4 font-sans">
                    <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-semibold text-red-800 dark:text-red-300">
                                Gagal memuat Purchase Request
                            </h3>
                            <p className="text-xs text-red-700 dark:text-red-400 mt-0.5">
                                {error || "Terjadi kesalahan saat memuat data"}
                            </p>
                        </div>
                        <button
                            onClick={handleRefresh}
                            className="px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors self-start sm:self-auto"
                        >
                            Coba Lagi
                        </button>
                    </div>
                </div>
            </AdminLayout>
        );
    }

    const tablePagination: PaginationInfo = pagination
        ? {
            page: pagination.page ?? filters.page ?? 1,
            limit: pagination.limit ?? filters.limit ?? 50,
            totalCount: pagination.totalCount ?? 0,
            totalPages: pagination.totalPages ?? 1,
        }
        : {
            page: filters.page ?? 1,
            limit: filters.limit ?? 50,
            totalCount: 0,
            totalPages: 1,
        };

    const layoutProps: LayoutProps = {
        title: "Verifikasi Purchase Request",
        role: "admin",
        children: (
            <div className="h-full flex flex-col min-h-0 font-sans">
                {/* Compact Breadcrumb (Matches Sales Order) */}
                <div className="flex-shrink-0 px-2 md:px-3 pt-1">
                    <Breadcrumb>
                        <BreadcrumbList className="text-[11px]">
                            <BreadcrumbItem>
                                <BreadcrumbLink asChild>
                                    <Link
                                        href="/admin-area"
                                        className="text-slate-500 hover:text-blue-600 transition-colors font-medium"
                                    >
                                        Dashboard
                                    </Link>
                                </BreadcrumbLink>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator className="[&>svg]:size-3" />
                            <BreadcrumbItem>
                                <span className="text-slate-500 font-medium">Logistik</span>
                            </BreadcrumbItem>
                            <BreadcrumbSeparator className="[&>svg]:size-3" />
                            <BreadcrumbItem>
                                <BreadcrumbPage className="font-semibold text-slate-800 dark:text-slate-200">
                                    PR Verifikasi
                                </BreadcrumbPage>
                            </BreadcrumbItem>
                        </BreadcrumbList>
                    </Breadcrumb>
                </div>

                {/* Main Scrollable Content */}
                <div className="flex-1 min-h-0 overflow-auto">
                    <div className="space-y-3 p-2 pt-1.5 md:p-3">
                        <PurchaseRequestVerifyTable
                            purchaseRequests={filteredRequests}
                            isLoading={loading || isFetching}
                            isError={!!error}
                            role="admin"
                            pagination={tablePagination}
                            onDelete={handleDelete}
                            isDeleting={loading}
                            onPageChange={handlePageChange}
                            onLimitChange={handleLimitChange}
                            onSearchChange={handleSearchChange}
                            onStatusFilterChange={handleStatusFilterChange}
                            onProjectFilterChange={handleProjectFilterChange}
                            onDateFilterChange={handleDateFilterChange}
                            onClearFilters={handleClearFilters}
                            onStatusUpdate={handleStatusUpdate}
                            onRefresh={handleRefresh}
                            currentSearch={filters.search}
                            currentStatus={filters.status}
                            currentProjectId={filters.projectId}
                            currentDateFrom={filters.dateFrom}
                            currentDateTo={filters.dateTo}
                        />
                    </div>
                </div>
            </div>
        ),
    };

    return <AdminLayout {...layoutProps} />;
}

export default function PurchaseRequestPageAdmin() {
    return (
        <Suspense fallback={<AdminLoading message="Memuat..." />}>
            <PrVerifyPageContent />
        </Suspense>
    );
}
