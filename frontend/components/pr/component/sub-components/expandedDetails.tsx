import { PurchaseRequestWithRelations } from "@/types/pr";
import { Package } from "lucide-react";

interface ExpandedDetailsProps {
  details: PurchaseRequestWithRelations["details"];
}

const formatIDR = (amount: number) =>
  `Rp ${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0)}`;

export function ExpandedDetails({ details }: ExpandedDetailsProps) {
  return (
    <div className="font-sans">
      <h4 className="font-semibold text-xs text-slate-700 dark:text-slate-200 mb-2 flex items-center gap-1.5">
        <Package className="h-3.5 w-3.5 text-blue-600" />
        <span>Rincian Item Purchase Request ({details?.length || 0})</span>
      </h4>

      <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/90 overflow-hidden">
        <div className="grid grid-cols-12 bg-slate-50 dark:bg-slate-800/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 px-3 py-1.5 border-b border-slate-200/80 dark:border-slate-700">
          <div className="col-span-1 text-center">No</div>
          <div className="col-span-5">Produk / Item</div>
          <div className="col-span-2 text-center">Sumber</div>
          <div className="col-span-1 text-center">Qty</div>
          <div className="col-span-1 text-right">Harga</div>
          <div className="col-span-2 text-right">Subtotal</div>
        </div>

        {details && details.length > 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-700/60 max-h-56 overflow-y-auto">
            {details.map((detail, index) => (
              <div
                key={detail.id || index}
                className="grid grid-cols-12 px-3 py-2 text-xs items-center hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                <div className="col-span-1 text-center text-[11px] text-slate-400 tabular-nums">
                  {index + 1}
                </div>
                <div className="col-span-5 pr-2">
                  <p className="font-medium text-slate-800 dark:text-slate-100 truncate">
                    {detail.product?.name || "Unnamed Item"}
                  </p>
                  {detail.catatanItem && (
                    <p className="text-[10px] text-slate-400 truncate">
                      {detail.catatanItem}
                    </p>
                  )}
                </div>
                <div className="col-span-2 text-center">
                  <span className="inline-flex items-center rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-0 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                    {(detail.sourceProduct || "-").replace(/_/g, " ")}
                  </span>
                </div>
                <div className="col-span-1 text-center tabular-nums text-slate-700 dark:text-slate-200">
                  {detail.jumlah} {detail.satuan}
                </div>
                <div className="col-span-1 text-right tabular-nums text-slate-600 dark:text-slate-300">
                  {formatIDR(detail.estimasiHargaSatuan)}
                </div>
                <div className="col-span-2 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  {formatIDR(detail.estimasiTotalHarga)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-400">
            Tidak ada item pada Purchase Request ini.
          </div>
        )}
      </div>
    </div>
  );
}
