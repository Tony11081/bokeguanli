"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useToast } from "@/lib/hooks/useToast";

type Product = {
  id: string;
  titleEn: string;
  slug: string;
  price: string;
  currency: string;
  inventory: number;
  isActive: boolean;
  isNew: boolean;
  isBestSeller: boolean;
};

type ImportResult = {
  created: number;
  failed: number;
  errorsCsv?: string;
};

type ImportError = {
  row: number;
  message: string;
  title?: string;
  slug?: string;
};

type PreviewRow = {
  row: number;
  titleEn: string;
  descriptionEn?: string | null;
  slug: string;
  categorySlug?: string;
  categoryName?: string;
  tags: string[];
  imageUrls: string[];
  price: number | null;
  currency: string;
  inventory: number;
  isNew: boolean;
  isBestSeller: boolean;
  isActive: boolean;
  error?: string;
  warnings?: string[];
};

type PreviewEstimate = {
  totalTokens: number;
  totalCostUsd: number;
  perRowTokens: number;
  perRowCostUsd: number;
};

export function ProductsClient() {
  const toast = useToast();
  const lowStockThreshold = Number(process.env.NEXT_PUBLIC_LOW_STOCK_THRESHOLD ?? "5");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkAction, setBulkAction] = useState("");
  const [bulkValue, setBulkValue] = useState("");
  const [importing, setImporting] = useState(false);
  const [aiAssist, setAiAssist] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewRow[] | null>(null);
  const [previewErrors, setPreviewErrors] = useState<ImportError[]>([]);
  const [usePreviewResults, setUsePreviewResults] = useState(false);
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [previewEstimate, setPreviewEstimate] = useState<PreviewEstimate | null>(null);

  const allSelected = useMemo(
    () => products.length > 0 && selected.length === products.length,
    [products.length, selected.length],
  );
  const hasPreviewErrors = useMemo(
    () => (previewRows ?? []).some((row) => Boolean(row.error)),
    [previewRows],
  );

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (status) params.set("status", status);
      const res = await fetch(`/api/admin/products?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Unable to load products");
      }
      setProducts(json.data?.products ?? []);
      setSelected([]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load products");
    } finally {
      setLoading(false);
    }
  }, [query, status, toast]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const toggleSelected = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleBulkApply = async () => {
    if (!bulkAction || selected.length === 0) {
      toast.error("Select products and an action");
      return;
    }
    const needsValue = ["set_inventory", "adjust_inventory", "set_price", "adjust_price"].includes(bulkAction);
    if (needsValue && !bulkValue) {
      toast.error("Enter a value for this action");
      return;
    }
    try {
      const payload = {
        ids: selected,
        action: bulkAction,
        value: bulkValue ? Number(bulkValue) : undefined,
      };
      const res = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Bulk update failed");
      }
      toast.success("Bulk update applied");
      setBulkValue("");
      await loadProducts();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Bulk update failed");
    }
  };

  const handleImport = async (file: File | null, useAi: boolean, usePreview: boolean) => {
    if (usePreview && (!previewRows || !previewToken)) {
      toast.error("Preview results are required");
      return;
    }
    setImporting(true);
    setImportResult(null);
    try {
      let res: Response;
      if (usePreview && previewRows) {
        const endpoint = "/api/admin/products/import?mode=ai&usePreview=1";
        res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ previewRows, previewToken }),
        });
      } else {
        if (!file) {
          throw new Error("Select a file to import");
        }
        const formData = new FormData();
        formData.append("file", file);
        const endpoint = useAi ? "/api/admin/products/import?mode=ai" : "/api/admin/products/import";
        res = await fetch(endpoint, {
          method: "POST",
          body: formData,
        });
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Import failed");
      }
      const result: ImportResult = {
        created: json.data?.created ?? json.created ?? 0,
        failed: json.data?.failed ?? json.failed ?? 0,
        errorsCsv: json.data?.errorsCsv ?? json.errorsCsv,
      };
      setImportResult(result);
      toast.success("Import completed");
      setSelectedFile(null);
      setPreviewRows(null);
      setPreviewErrors([]);
      setUsePreviewResults(false);
      setPreviewToken(null);
      setPreviewEstimate(null);
      await loadProducts();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const handlePreview = async () => {
    if (!selectedFile) {
      toast.error("Select a file to preview");
      return;
    }
    if (!aiAssist) {
      toast.error("Enable AI assist to preview");
      return;
    }
    setPreviewing(true);
    setPreviewRows(null);
    setPreviewErrors([]);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/admin/products/import?mode=ai&preview=1", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Preview failed");
      }
      const rows = (json.data?.preview ?? json.preview ?? []) as PreviewRow[];
      const errors = (json.data?.errors ?? json.errors ?? []) as ImportError[];
      const token = (json.data?.previewToken ?? json.previewToken ?? null) as string | null;
      const estimate = (json.data?.estimate ?? json.estimate ?? null) as PreviewEstimate | null;
      setPreviewRows(rows);
      setPreviewErrors(errors);
      setPreviewToken(token);
      setPreviewEstimate(estimate);
      setUsePreviewResults(Boolean(token) && errors.length === 0);
      toast.success("Preview ready");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Preview failed");
    } finally {
      setPreviewing(false);
    }
  };

  const downloadErrors = () => {
    if (!importResult?.errorsCsv) return;
    const blob = new Blob([importResult.errorsCsv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "import-errors.csv";
    link.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          label="Search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title or slug"
        />
        <label className="flex flex-col gap-2 text-sm text-ink">
          <span className="font-medium text-ink">Status</span>
          <select
            className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-ink"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <Button variant="ghost" onClick={loadProducts}>
          Refresh
        </Button>
        <Button asChild>
          <Link href="/admin/products/new">New product</Link>
        </Button>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={(event) =>
                setSelected(event.target.checked ? products.map((product) => product.id) : [])
              }
            />
            Select all
          </label>
          <select
            className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink"
            value={bulkAction}
            onChange={(event) => setBulkAction(event.target.value)}
          >
            <option value="">Bulk action</option>
            <option value="set_active">Set active</option>
            <option value="set_inactive">Set inactive</option>
            <option value="set_inventory">Set inventory</option>
            <option value="adjust_inventory">Adjust inventory</option>
            <option value="set_price">Set price</option>
            <option value="adjust_price">Adjust price</option>
            <option value="mark_new">Mark new</option>
            <option value="mark_not_new">Clear new</option>
            <option value="mark_best_seller">Mark best seller</option>
            <option value="mark_not_best_seller">Clear best seller</option>
          </select>
          <Input
            label="Value"
            value={bulkValue}
            onChange={(event) => setBulkValue(event.target.value)}
            placeholder="For price or inventory"
          />
          <Button variant="ghost" onClick={handleBulkApply}>
            Apply
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex flex-col gap-2 text-sm text-ink">
            <span className="font-medium text-ink">Import CSV / Excel</span>
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              disabled={importing}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  setSelectedFile(file);
                  setImportResult(null);
                  setPreviewRows(null);
                  setPreviewErrors([]);
                  setUsePreviewResults(false);
                  setPreviewToken(null);
                  setPreviewEstimate(null);
                }
              }}
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={aiAssist}
              onChange={(event) => {
                setAiAssist(event.target.checked);
                setPreviewRows(null);
                setPreviewErrors([]);
                setUsePreviewResults(false);
                setPreviewToken(null);
                setPreviewEstimate(null);
              }}
            />
            AI assist (translate, generate titles, categorize)
          </label>
          <div className="text-sm text-muted-foreground">
            <a className="underline underline-offset-4" href="/templates/products-template.csv" download>
              CSV template
            </a>
            <span className="mx-2">·</span>
            <a className="underline underline-offset-4" href="/templates/products-template.xlsx" download>
              Excel template
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Button
              variant="ghost"
              loading={previewing}
              disabled={!selectedFile || !aiAssist || previewing || importing}
              onClick={handlePreview}
            >
              Preview AI
            </Button>
            {aiAssist && previewRows && previewToken && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={usePreviewResults}
                  disabled={hasPreviewErrors}
                  onChange={(event) => setUsePreviewResults(event.target.checked)}
                />
                Use preview results (skip re-running AI)
              </label>
            )}
            <Button
              loading={importing}
              disabled={
                (!selectedFile && !(usePreviewResults && previewRows)) ||
                importing ||
                previewing ||
                (usePreviewResults && hasPreviewErrors)
              }
              onClick={() => handleImport(selectedFile, aiAssist, usePreviewResults)}
            >
              {aiAssist ? (usePreviewResults ? "Import (preview)" : "Import (AI)") : "Import"}
            </Button>
          </div>
          {importResult && (
            <div className="text-sm text-muted-foreground">
              Imported {importResult.created} items, {importResult.failed} failed.
              {importResult.errorsCsv && (
                <button className="ml-2 underline underline-offset-4" onClick={downloadErrors}>
                  Download errors
                </button>
              )}
            </div>
          )}
        </div>
        {previewRows && (
          <div className="mt-4 space-y-2 text-sm text-muted-foreground">
            <div>
              Previewed {previewRows.length} rows
              {previewErrors.length ? `, ${previewErrors.length} errors` : ""}.
            </div>
            {previewEstimate && (
              <div className="text-xs text-muted-foreground">
                Estimated cost: ${previewEstimate.totalCostUsd.toFixed(4)} ({previewEstimate.totalTokens} tokens,
                ~{previewEstimate.perRowTokens} tokens/row)
              </div>
            )}
            {hasPreviewErrors && (
              <div className="text-xs text-red-600">Fix preview errors before importing.</div>
            )}
            <div className="max-h-80 overflow-auto rounded-2xl border border-border bg-background">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/60 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Category</th>
                    <th className="px-3 py-2">Price</th>
                    <th className="px-3 py-2">Inventory</th>
                    <th className="px-3 py-2">Tags</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row) => (
                    <tr key={`${row.row}-${row.slug}`} className="border-b border-border/40">
                      <td className="px-3 py-2 text-muted-foreground">{row.row}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-ink">{row.titleEn || "-"}</div>
                        <div className="text-[11px] text-muted-foreground">{row.slug || "-"}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="text-ink">{row.categoryName || row.categorySlug || "-"}</div>
                        {row.warnings?.length ? (
                          <div className="text-[11px] text-amber-600">{row.warnings.join(", ")}</div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-ink">
                        {row.price !== null ? `${row.currency} ${row.price}` : "-"}
                      </td>
                      <td className="px-3 py-2 text-ink">{row.inventory}</td>
                      <td className="px-3 py-2 text-ink">{row.tags?.join(", ") || "-"}</td>
                      <td className="px-3 py-2">
                        {row.error ? (
                          <span className="text-xs text-red-600">{row.error}</span>
                        ) : (
                          <span className="text-xs text-emerald-600">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {aiAssist && !previewRows.length ? (
              <div className="text-xs text-muted-foreground">No preview rows found.</div>
            ) : null}
            {aiAssist && previewRows.length > 0 && (
              <div className="text-xs text-muted-foreground">
                {usePreviewResults
                  ? "Import will use the preview results without re-running AI."
                  : "Import will re-run AI to ensure clean server-side processing."}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface p-4">
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading products...</p>
        ) : products.length === 0 ? (
          <p className="text-sm text-muted-foreground">No products found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border/60 text-xs uppercase tracking-[0.2em] text-muted-foreground">
              <tr>
                <th className="py-2 pr-2">Select</th>
                <th className="py-2 pr-2">Title</th>
                <th className="py-2 pr-2">Price</th>
                <th className="py-2 pr-2">Inventory</th>
                <th className="py-2 pr-2">Status</th>
                <th className="py-2 pr-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-border/40">
                  <td className="py-3 pr-2">
                    <input
                      type="checkbox"
                      checked={selected.includes(product.id)}
                      onChange={() => toggleSelected(product.id)}
                    />
                  </td>
                  <td className="py-3 pr-2">
                    <div className="font-medium">{product.titleEn}</div>
                    <div className="text-xs text-muted-foreground">{product.slug}</div>
                  </td>
                  <td className="py-3 pr-2">
                    {product.currency} {product.price}
                  </td>
                  <td className="py-3 pr-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{product.inventory}</span>
                      {product.inventory <= 0 && (
                        <Badge tone="solid">Out of stock</Badge>
                      )}
                      {product.inventory > 0 && product.inventory <= lowStockThreshold && (
                        <Badge tone="outline">Low stock</Badge>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-2">{product.isActive ? "Active" : "Inactive"}</td>
                  <td className="py-3 pr-2">
                    <Link href={`/admin/products/${product.id}`} className="underline underline-offset-4">
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
