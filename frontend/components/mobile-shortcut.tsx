"use client";

import { motion, AnimatePresence } from "framer-motion";
import React, { useState } from "react";
import {
  CreditCard,
  Package,
  Users,
  ChevronRight,
  FileText,
  ClipboardList,
  Settings,
  DollarSign,
  UserCog,
  PackageOpen,
  PackageCheck,
  Wallet,
  Banknote,
  Briefcase,
  TrendingUp,
  Warehouse,
  ShoppingCart,
  Receipt,
  X,
  LayoutGrid,
} from "lucide-react";
import Link from "next/link";

interface MenuItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description?: string;
}

interface MenuGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  menus: MenuItem[];
}

interface MobileShortcutProps {
  basePath?: string;
  customGroups?: MenuGroup[];
}

export function MobileShortcut({ basePath = "/admin-area", customGroups }: MobileShortcutProps) {
  const [activeGroup, setActiveGroup] = useState<string | null>(null);

  const getDefaultGroups = (): MenuGroup[] => [
    {
      id: "sales",
      label: "Sales",
      icon: CreditCard,
      color: "from-blue-500 to-blue-600",
      menus: [
        {
          href: `${basePath}/sales/salesOrder`,
          label: "Sales Order",
          icon: FileText,
          description: "Kelola order penjualan",
        },
        {
          href: `${basePath}/sales/quotation`,
          label: "Quotation",
          icon: FileText,
          description: "Buat dan kelola penawaran",
        },
      ],
    },
    {
      id: "logistic",
      label: "Logistik",
      icon: PackageOpen,
      color: "from-orange-500 to-orange-600",
      menus: [
        {
          href: `${basePath}/logistic/spk`,
          label: "Surat Perintah Kerja (SPK)",
          icon: ClipboardList,
          description: "Buat dan kelola SPK",
        },
        {
          href: `${basePath}/logistic/pr`,
          label: "Purchase Request (PR)",
          icon: FileText,
          description: "Permintaan pembelian",
        },
        {
          href: `${basePath}/logistic/prVerify`,
          label: "Verifikasi PR",
          icon: Settings,
          description: "Verifikasi purchase request",
        },
        {
          href: `${basePath}/logistic/purchasing`,
          label: "Purchase Order (PO)",
          icon: ShoppingCart,
          description: "Kelola purchase order",
        },
        {
          href: `${basePath}/logistic/bap`,
          label: "Berita Acara (BAP)",
          icon: FileText,
          description: "Dokumentasi pekerjaan",
        },
        {
          href: `${basePath}/logistic/rab`,
          label: "RAB Proyek",
          icon: DollarSign,
          description: "Rancangan anggaran",
        },
      ],
    },
    {
      id: "inventory",
      label: "Inventory",
      icon: Warehouse,
      color: "from-purple-500 to-purple-600",
      menus: [
        {
          href: `${basePath}/inventory/dashboard`,
          label: "Stock Monitor",
          icon: TrendingUp,
          description: "Monitor stok barang",
        },
        {
          href: `${basePath}/inventory/goods-receipt`,
          label: "Penerimaan Barang (GR)",
          icon: PackageOpen,
          description: "Terima barang masuk",
        },
        {
          href: `${basePath}/inventory/requisition`,
          label: "Pengeluaran Barang (MR)",
          icon: PackageCheck,
          description: "Kelola pengeluaran barang",
        },
        {
          href: `${basePath}/inventory/transfer`,
          label: "Transfer Gudang",
          icon: Package,
          description: "Transfer antar gudang",
        },
        {
          href: `${basePath}/inventory/stock-opname`,
          label: "Stock Opname",
          icon: ClipboardList,
          description: "Perhitungan stok fisik",
        },
        {
          href: `${basePath}/inventory/wh`,
          label: "Data Gudang",
          icon: Warehouse,
          description: "Kelola data gudang",
        },
      ],
    },
    {
      id: "production",
      label: "Progres SPK",
      icon: PackageCheck,
      color: "from-amber-500 to-amber-600",
      menus: [
        {
          href: `${basePath}/logistic/spkReport`,
          label: "Laporan Progres SPK",
          icon: TrendingUp,
          description: "Monitor progres lapangan",
        },
      ],
    },
    {
      id: "finance",
      label: "Finance",
      icon: Banknote,
      color: "from-emerald-500 to-emerald-600",
      menus: [
        {
          href: `${basePath}/finance/invoice`,
          label: "Invoicing Customer",
          icon: FileText,
          description: "Kelola invoice & tagihan",
        },
        {
          href: `${basePath}/finance/prApprove`,
          label: "Approval PR & Biaya",
          icon: Settings,
          description: "Persetujuan pembiayaan",
        },
      ],
    },
    {
      id: "accounting",
      label: "Accounting",
      icon: Wallet,
      color: "from-cyan-500 to-cyan-600",
      menus: [
        {
          href: `${basePath}/accounting/staff-balance`,
          label: "Staff Balance",
          icon: Wallet,
          description: "Kelola saldo staff",
        },
        {
          href: `${basePath}/accounting/supplier-invoice`,
          label: "Supplier Invoice",
          icon: Receipt,
          description: "Kelola tagihan supplier",
        },
        {
          href: `${basePath}/accounting/supplier-payment`,
          label: "Supplier Payment",
          icon: Banknote,
          description: "Pembayaran ke supplier",
        },
      ],
    },
    {
      id: "master",
      label: "Master",
      icon: Briefcase,
      color: "from-slate-600 to-slate-700",
      menus: [
        {
          href: `${basePath}/master/customers`,
          label: "Data Customer",
          icon: Users,
          description: "Kelola data pelanggan",
        },
        {
          href: `${basePath}/master/supplier`,
          label: "Data Supplier",
          icon: Users,
          description: "Kelola data supplier",
        },
        {
          href: `${basePath}/master/products`,
          label: "Data Products",
          icon: Package,
          description: "Kelola katalog produk",
        },
        {
          href: `${basePath}/master/karyawan`,
          label: "Data Karyawan",
          icon: UserCog,
          description: "Kelola data karyawan",
        },
        {
          href: `${basePath}/master/team`,
          label: "Data Team",
          icon: Users,
          description: "Kelola tim kerja",
        },
        {
          href: `${basePath}/master/coa`,
          label: "Chart of Account",
          icon: DollarSign,
          description: "Kelola akun COA",
        },
      ],
    },
  ];

  const menuGroups = customGroups || getDefaultGroups();
  const activeGroupData = menuGroups.find((group) => group.id === activeGroup);

  return (
    <div className="lg:hidden bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 shadow-xs">
      {/* Compact Header */}
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5">
          <LayoutGrid className="w-3.5 h-3.5 text-blue-600" />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Pintasan Modul
          </span>
        </div>
        {activeGroup ? (
          <button
            type="button"
            onClick={() => setActiveGroup(null)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md"
          >
            <X className="w-3 h-3" />
            Tutup
          </button>
        ) : (
          <span className="text-[10px] text-slate-400">Ketuk modul untuk buka menu</span>
        )}
      </div>

      {/* Horizontal Scrollable Pill Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {menuGroups.map((group) => {
          const isSelected = activeGroup === group.id;
          return (
            <button
              key={group.id}
              type="button"
              onClick={() => setActiveGroup(isSelected ? null : group.id)}
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left shrink-0 transition-all ${
                isSelected
                  ? "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 shadow-xs"
                  : "bg-slate-50/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 border-slate-200/70 dark:border-slate-700 hover:bg-slate-100"
              }`}
            >
              <div
                className={`w-6 h-6 rounded-md bg-gradient-to-br ${group.color} flex items-center justify-center shrink-0`}
              >
                <group.icon className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="pr-0.5">
                <div className="text-[11px] font-bold leading-none">{group.label}</div>
                <div
                  className={`text-[9px] mt-0.5 leading-none ${
                    isSelected ? "text-slate-300 dark:text-slate-600" : "text-slate-400"
                  }`}
                >
                  {group.menus.length} menu
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Expandable Submenu Drawer */}
      <AnimatePresence>
        {activeGroup && activeGroupData && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2.5 mt-2 border-t border-slate-100 dark:border-slate-800">
              {activeGroupData.menus.map((menu) => (
                <Link
                  key={menu.href}
                  href={menu.href}
                  className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50/60 dark:hover:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-md bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0">
                      <menu.icon className="w-3.5 h-3.5 text-slate-700 dark:text-slate-200" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {menu.label}
                      </div>
                      {menu.description && (
                        <div className="text-[10px] text-slate-400 truncate">
                          {menu.description}
                        </div>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
