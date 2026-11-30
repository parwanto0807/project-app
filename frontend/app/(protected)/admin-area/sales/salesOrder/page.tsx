"use client";

import React, { useCallback, useEffect, useState } from "react";
import z from "zod";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminLayout } from "@/components/admin-panel/admin-layout";
import { LayoutProps } from "@/types/layout";
import { SalesOrderTable } from "@/components/sales/salesOrder/tabelData";
import { useSalesOrder } from "@/hooks/use-salesOrder";
import { AdminLoading } from "@/components/admin-loading";
import { useSession } from "@/components/clientSessionProvider";
import Pagination from "@/components/ui/paginationNew";
import { Package, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

import CreateSalesOrderButton from "@/components/sales/salesOrder/create-salesOrder-button";
import StatusFilterDropdown from "@/components/sales/salesOrder/statusFilterDropdown";
import ItemsPerPageDropdown from "@/components/shared/itemsPerPageDropdown";
import { OrderStatusEnum } from "@/schemas/index";
import SearchInput from "@/components/shared/SearchInput";

type OrderStatus = z.infer<typeof OrderStatusEnum>;

const statusConfig = {
  DRAFT: {
    label: "Draft",
    className: "bg-gray-500"
  },
  CONFIRMED: {
    label: "Confirmed",
    className: "bg-blue-500"
  },
  IN_PROGRESS_SPK: {
    label: "In Progress SPK",
    className: "bg-yellow-500"
  },
  FULFILLED: {
    label: "Fulfilled",
    className: "bg-green-500"
  },
  BAST: {
    label: "BAST",
    className: "bg-purple-500"
  },
  PARTIALLY_INVOICED: {
    label: "Partially Invoiced",
    className: "bg-orange-500"
  },
  INVOICED: {
    label: "Invoiced",
    className: "bg-indigo-500"
  },
  PARTIALLY_PAID: {
    label: "Partially Paid",
    className: "bg-pink-500"
  },
  PAID: {
    label: "Paid",
    className: "bg-green-600"
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-red-500"
  },
};

export default function SalesOrderPageAdmin() {
  const { user, isLoading: userLoading } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlSearchTerm = searchParams.get("search") || "";
  const urlPage = Number(searchParams.get("page")) || 1;
  const urlPageSize = Number(searchParams.get("pageSize")) || 10;
  const urlStatus = searchParams.get("status") as OrderStatus | null;
  const highlightId = searchParams.get("highlightId") || null;


  // ===============================
  //    STATE MANAGEMENT
  // ===============================

  const [statusFilter, setStatusFilter] = useState<OrderStatus | "ALL">(
    urlStatus && (OrderStatusEnum.options as readonly string[]).includes(urlStatus)
      ? urlStatus
      : "ALL"
  );
  const [itemsPerPage, setItemsPerPage] = useState(urlPageSize);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // ===============================
  //    FETCH SALES ORDER DATA
  // ===============================
  const {
    data: salesOrderData,
    isLoading: isSalesOrderLoading,
    isFetching: isSalesOrderFetching,
    error: salesOrderError,
  } = useSalesOrder(urlPage, itemsPerPage, urlSearchTerm, statusFilter, refreshTrigger);

  const salesOrders = salesOrderData?.data || [];
  const paginationMeta = salesOrderData?.pagination;

  useEffect(() => {
    if (urlStatus && (OrderStatusEnum.options as readonly string[]).includes(urlStatus)) {
      setStatusFilter(urlStatus);
    } else {
      setStatusFilter("ALL");
    }
  }, [urlStatus]);

  // ===============================
  //    TRACK INITIAL LOAD COMPLETION
  // ===============================
  useEffect(() => {
    // Set initial load to false setelah data pertama berhasil dimuat
    if (!isSalesOrderLoading && salesOrderData && isInitialLoad) {
      setIsInitialLoad(false);
    }
  }, [isSalesOrderLoading, salesOrderData, isInitialLoad]);

  // ===============================
  //    STATUS FILTER HANDLER
  // ===============================
  const handleStatusFilterChange = useCallback(
    (value: OrderStatus | "ALL") => {
      const params = new URLSearchParams(searchParams);

      if (value === "ALL") params.delete("status");
      else params.set("status", value);

      params.set("page", "1");

      router.push(`?${params.toString()}`);
    },
    [searchParams, router]
  );


  // ===============================
  //    SEARCH HANDLER
  // ===============================
  const handleSearch = useCallback((term: string) => {
    const params = new URLSearchParams(searchParams);

    if (term) {
      params.set("search", term);
    } else {
      params.delete("search");
    }

    // Reset ke page 1 ketika search berubah
    params.set("page", "1");

    router.push(`?${params.toString()}`);
  }, [searchParams, router]);

  const handleCreateSuccess = useCallback(() => {
    setRefreshTrigger((prev) => prev + 1);
  }, []);

  // ===============================
  //    ITEMS PER PAGE HANDLER
  // ===============================
  const handleItemsPerPageChange = (newItemsPerPage: number) => {
    setItemsPerPage(newItemsPerPage);

    const params = new URLSearchParams(searchParams);
    params.set("pageSize", newItemsPerPage.toString());
    params.set("page", "1");

    router.push(`?${params.toString()}`);
  };

  // ===============================
  //    SCROLL TO TOP EFFECT
  // ===============================
  useEffect(() => {
    const scrollToTop = () => {
      if (typeof window !== "undefined") {
        // Scroll window ke atas
        window.scrollTo({ top: 0, behavior: "smooth" });

        // Scroll container table jika ada
        const tableContainer = document.querySelector(".table-container") ||
          document.querySelector(".overflow-auto") ||
          document.querySelector("[data-table-container]");

        if (tableContainer instanceof HTMLElement) {
          tableContainer.scrollTop = 0;
        }
      }
    };

    // Delay sedikit untuk memastikan render selesai
    const timeout = setTimeout(scrollToTop, 100);
    return () => clearTimeout(timeout);
  }, [itemsPerPage, urlPage]);

  // ===============================
  //    AUTH CHECK
  // ===============================
  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      router.replace("/auth/login");
      return;
    }

    if (user.role !== "admin") {
      router.replace("/not-authorized");
      return;
    }
  }, [userLoading, user, router]);

  // ===============================
  //    LOADING & ERROR STATE
  // ===============================

  // Hanya show AdminLoading untuk initial load
  if (userLoading || isInitialLoad) {
    return <AdminLoading message="Loading sales orders..." />;
  }

  if (salesOrderError) {
    return (
      <AdminLayout title="Sales Order Management" role="admin">
        <div className="p-4">
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <h3 className="text-red-800 font-medium">Error loading sales orders</h3>
            <p className="text-red-700 text-sm mt-1">
              {salesOrderError.message || "Failed to load sales orders"}
            </p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  // ===============================
  //    RENDER PAGINATION COMPONENT
  // ===============================
  const renderPagination = () => {
    if (!paginationMeta || paginationMeta.totalPages <= 1) return null;

    return (
      <div className="flex justify-center sm:justify-end">
        <Pagination totalPages={paginationMeta.totalPages} />
      </div>
    );
  };

  // ===============================
  //    RENDER ITEMS INFO & PAGINATION BAR
  // ===============================
  const renderFooterPaginationBar = () => {
    if (!paginationMeta || paginationMeta.totalCount === 0) return null;

    return (
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 px-3.5 py-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
        <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
          Menampilkan{" "}
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {(urlPage - 1) * itemsPerPage + 1}–{Math.min(urlPage * itemsPerPage, paginationMeta.totalCount)}
          </span>{" "}
          dari{" "}
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {paginationMeta.totalCount}
          </span>{" "}
          Sales Order
          {statusFilter !== "ALL" && (
            <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-[10px] font-semibold">
              Filter: {statusConfig[statusFilter]?.label}
            </span>
          )}
        </div>
        {renderPagination()}
      </div>
    );
  };

  // ===============================
  //    RENDER LOADING SKELETON FOR SUBSEQUENT FETCHES
  // ===============================
  const renderLoadingSkeleton = () => (
    <div className="border border-slate-200/80 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 shadow-2xs">
      <div className="p-3.5 space-y-2.5">
        <div className="flex justify-between items-center">
          <div className="h-5 bg-slate-100 dark:bg-slate-800 rounded w-1/4 animate-pulse"></div>
          <div className="h-7 bg-slate-100 dark:bg-slate-800 rounded w-24 animate-pulse"></div>
        </div>
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center space-x-3 py-2.5 px-2 border-b border-slate-100 dark:border-slate-800/70">
            <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-1/6 animate-pulse"></div>
            <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-1/4 animate-pulse"></div>
            <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-1/5 animate-pulse"></div>
            <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-1/6 animate-pulse"></div>
            <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-1/12 ml-auto animate-pulse"></div>
          </div>
        ))}
      </div>
    </div>
  );

  // ===============================
  //    PAGE LAYOUT
  // ===============================
  const layoutProps: LayoutProps = {
    title: "Sales Order Management",
    role: "admin",
    children: (
      <div className="h-full flex flex-col min-h-0 font-sans">
        {/* Compact Breadcrumb */}
        <div className="flex-shrink-0 px-2 md:px-3 pt-1">
          <Breadcrumb>
            <BreadcrumbList className="text-[11px]">
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/admin-area" className="text-slate-500 hover:text-blue-600 transition-colors font-medium">
                    Dashboard
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="[&>svg]:size-3" />
              <BreadcrumbItem>
                <span className="text-slate-500 font-medium">Sales Management</span>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="[&>svg]:size-3" />
              <BreadcrumbItem>
                <BreadcrumbPage className="font-semibold text-slate-800 dark:text-slate-200">
                  Sales Order List
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-auto">
          <div className="space-y-3 p-2 pt-1.5 md:p-3">
            {/* SLEEK MODERN HEADER & INTEGRATED FILTER TOOLBAR (Matches Executive Dashboard) */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 bg-white dark:bg-slate-900 px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
              {/* Left: Title & Subtitle */}
              <div className="flex items-center justify-between lg:justify-start gap-2.5 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="h-5 w-1 bg-blue-600 rounded-full shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                        Sales Order Management
                      </h1>
                      {paginationMeta && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800 shrink-0">
                          {paginationMeta.totalCount.toLocaleString("id-ID")} SO
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Kontrak Penjualan • Monitoring SPK & PR • Realisasi Biaya LPP
                    </p>
                  </div>
                </div>

                {/* Mobile Refresh Button */}
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setRefreshTrigger((prev) => prev + 1)}
                  disabled={isSalesOrderFetching}
                  className="lg:hidden h-7 w-7 rounded-lg border-slate-200 dark:border-slate-700 shrink-0"
                  title="Refresh Data"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSalesOrderFetching ? "animate-spin" : ""}`} />
                </Button>
              </div>

              {/* Right: Integrated Compact Search, Filter, PageSize & Create Button */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-2">
                <div className="w-full sm:w-52 xl:w-64">
                  <SearchInput
                    onSearch={handleSearch}
                    placeholder="Cari No. SO, Project, Customer..."
                    className="w-full"
                    disabled={userLoading}
                    initialValue={urlSearchTerm}
                    isLoading={isSalesOrderFetching}
                  />
                </div>

                <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
                  <StatusFilterDropdown
                    statusFilter={statusFilter}
                    setStatusFilter={handleStatusFilterChange}
                    statusConfig={statusConfig}
                    disabled={isSalesOrderFetching}
                    className="w-full sm:w-auto"
                  />

                  <ItemsPerPageDropdown
                    itemsPerPage={itemsPerPage}
                    itemsPerPageOptions={[10, 20, 50, 100, 200, 300, 400]}
                    onItemsPerPageChange={handleItemsPerPageChange}
                    disabled={isSalesOrderFetching}
                    className="w-full sm:w-auto"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setRefreshTrigger((prev) => prev + 1)}
                    disabled={isSalesOrderFetching}
                    className="hidden lg:inline-flex gap-1.5 rounded-lg h-8 px-2.5 text-xs font-medium border-slate-200 dark:border-slate-700"
                    title="Refresh Data"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSalesOrderFetching ? "animate-spin" : ""}`} />
                  </Button>

                  <CreateSalesOrderButton
                    role={user?.role || "admin"}
                    onSuccess={handleCreateSuccess}
                    variant="default"
                    size="sm"
                    colorScheme="blue"
                    disabled={isSalesOrderFetching}
                    className="w-full sm:w-auto h-8 text-xs px-3 rounded-lg"
                  />
                </div>
              </div>
            </div>

            {/* TABLE */}
            {isSalesOrderFetching && !isInitialLoad ? (
              renderLoadingSkeleton()
            ) : (
              <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs overflow-hidden" data-table-container>
                <SalesOrderTable
                  salesOrders={salesOrders}
                  isLoading={false}
                  role={user?.role || "admin"}
                  highlightId={highlightId}
                  userEmail={user?.email}
                />
              </div>
            )}

            {/* BOTTOM PAGINATION & ITEMS INFO */}
            {paginationMeta && paginationMeta.totalCount > 0 && renderFooterPaginationBar()}

            {/* EMPTY STATE */}
            {salesOrders.length === 0 && !isSalesOrderFetching && (
              <div className="text-center py-10 border border-slate-200/80 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
                <Package className="h-9 w-9 mx-auto text-slate-400 mb-2.5" />
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-200">Tidak ada Sales Order ditemukan</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {statusFilter !== "ALL"
                    ? `Tidak ada Sales Order dengan status "${statusConfig[statusFilter]?.label}"`
                    : "Mulai dengan membuat Sales Order baru"}
                </p>
                {statusFilter === "ALL" && (
                  <div className="mt-3">
                    <CreateSalesOrderButton
                      role={user?.role || "admin"}
                      onSuccess={handleCreateSuccess}
                      variant="default"
                      size="sm"
                      colorScheme="blue"
                      className="h-8 text-xs px-3 rounded-lg"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
  };

  return <AdminLayout {...layoutProps} />;
}