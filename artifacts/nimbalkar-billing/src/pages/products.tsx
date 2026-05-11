import { useState } from "react";
import {
  useListProducts,
  useListProductCategories,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  getListProductsQueryKey,
  getListProductCategoriesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import {
  Search, Plus, Filter, MoreVertical, Edit, Trash, ChevronLeft, ChevronRight, PackageOpen, AlertTriangle,
} from "lucide-react";

const PAGE_SIZE = 50;

type ProductForm = {
  name: string;
  category: string;
  price: string;
  stock: string;
  unit: string;
  barcode: string;
  lowStockThreshold: string;
  description: string;
};

const emptyForm: ProductForm = {
  name: "",
  category: "",
  price: "",
  stock: "0",
  unit: "pcs",
  barcode: "",
  lowStockThreshold: "10",
  description: "",
};

export default function Products() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [catFilterOpen, setCatFilterOpen] = useState(false);

  const { data: products, isLoading } = useListProducts({ search });
  const { data: categories } = useListProductCategories();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const filtered = (products ?? []).filter(
    (p) => !categoryFilter || p.category === categoryFilter
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListProductCategoriesQueryKey() });
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setDialogOpen(true);
  };

  const openEdit = (p: NonNullable<typeof products>[number]) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      price: String(p.price),
      stock: String(p.stock),
      unit: p.unit,
      barcode: p.barcode ?? "",
      lowStockThreshold: String(p.lowStockThreshold),
      description: p.description ?? "",
    });
    setDialogOpen(true);
  };

  const handleSave = () => {
    if (!form.name.trim() || !form.category.trim() || !form.price) {
      toast({ title: "Fill in Name, Category, and Price", variant: "destructive" });
      return;
    }
    const payload = {
      name: form.name.trim(),
      category: form.category.trim(),
      price: parseFloat(form.price),
      stock: parseInt(form.stock) || 0,
      unit: form.unit.trim() || "pcs",
      barcode: form.barcode.trim() || undefined,
      lowStockThreshold: parseInt(form.lowStockThreshold) || 10,
      description: form.description.trim() || undefined,
      gstRate: 0,
    };

    if (editingId) {
      updateProduct.mutate(
        { id: editingId, data: payload },
        {
          onSuccess: () => {
            toast({ title: "Product updated" });
            setDialogOpen(false);
            invalidate();
          },
          onError: () => toast({ title: "Failed to update product", variant: "destructive" }),
        }
      );
    } else {
      createProduct.mutate(
        { data: payload },
        {
          onSuccess: () => {
            toast({ title: "Product added" });
            setDialogOpen(false);
            invalidate();
          },
          onError: () => toast({ title: "Failed to add product", variant: "destructive" }),
        }
      );
    }
  };

  const handleDelete = () => {
    if (!deletingId) return;
    deleteProduct.mutate(
      { id: deletingId },
      {
        onSuccess: () => {
          toast({ title: "Product deleted" });
          setDeleteDialogOpen(false);
          setDeletingId(null);
          invalidate();
        },
        onError: () => toast({ title: "Failed to delete product", variant: "destructive" }),
      }
    );
  };

  const field = (key: keyof ProductForm, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const isSaving = createProduct.isPending || updateProduct.isPending;

  return (
    <div className="flex-1 h-full overflow-y-auto p-8 bg-muted/20">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Products</h1>
            <p className="text-muted-foreground mt-1">
              {filtered.length} product{filtered.length !== 1 ? "s" : ""} in inventory
            </p>
          </div>
          <Button className="shadow-sm" onClick={openAdd}>
            <Plus className="mr-2 h-4 w-4" />
            Add Product
          </Button>
        </div>

        <Card className="p-4 shadow-sm border-white/50 backdrop-blur-xl">
          <div className="flex flex-col sm:flex-row gap-3 mb-5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products by name or category..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-9 h-10 bg-background"
              />
            </div>
            <DropdownMenu open={catFilterOpen} onOpenChange={setCatFilterOpen}>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 gap-2">
                  <Filter className="h-4 w-4" />
                  {categoryFilter || "All Categories"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
                <DropdownMenuItem onClick={() => { setCategoryFilter(""); setPage(1); }}>
                  All Categories
                </DropdownMenuItem>
                {(categories ?? []).map((c) => (
                  <DropdownMenuItem key={c} onClick={() => { setCategoryFilter(c); setPage(1); }}>
                    {c}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="rounded-md border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Stock</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>Barcode</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  [...Array(8)].map((_, i) => (
                    <TableRow key={i}>
                      {[...Array(7)].map((_, j) => (
                        <TableCell key={j}><div className="h-4 bg-muted animate-pulse rounded" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-16 text-muted-foreground">
                      <PackageOpen className="h-10 w-10 mx-auto mb-2 opacity-30" />
                      No products found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((product) => (
                    <TableRow key={product.id} className="hover:bg-muted/30">
                      <TableCell className="font-medium">
                        {product.name}
                        {product.description && (
                          <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-[200px]">{product.description}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-normal capitalize">{product.category}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold">₹{product.price.toFixed(2)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className={product.stock <= product.lowStockThreshold ? "text-destructive font-bold" : ""}>
                            {product.stock}
                          </span>
                          {product.stock <= product.lowStockThreshold && (
                            <Badge variant="destructive" className="px-1 py-0 text-[10px] uppercase h-4 flex items-center gap-0.5">
                              <AlertTriangle className="h-2.5 w-2.5" /> Low
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{product.unit}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{product.barcode ?? "—"}</TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openEdit(product)}>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => { setDeletingId(product.id); setDeleteDialogOpen(true); }}
                            >
                              <Trash className="mr-2 h-4 w-4" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4">
              <p className="text-sm text-muted-foreground">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page === 1}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium">{page} / {totalPages}</span>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page === totalPages}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* ── Add / Edit Dialog ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Product" : "Add Product"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1.5">
              <Label>Product Name *</Label>
              <Input value={form.name} onChange={(e) => field("name", e.target.value)} placeholder="e.g. Chakkar (Spinning Wheel)" />
            </div>
            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Input
                list="category-list"
                value={form.category}
                onChange={(e) => field("category", e.target.value)}
                placeholder="e.g. Sparklers"
              />
              <datalist id="category-list">
                {(categories ?? []).map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label>Price (₹) *</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => field("price", e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Stock Quantity</Label>
              <Input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => field("stock", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Unit</Label>
              <Input
                list="unit-list"
                value={form.unit}
                onChange={(e) => field("unit", e.target.value)}
                placeholder="pcs"
              />
              <datalist id="unit-list">
                {["pcs", "box", "kg", "g", "set", "pack", "dozen"].map((u) => <option key={u} value={u} />)}
              </datalist>
            </div>
            <div className="space-y-1.5">
              <Label>Low Stock Alert</Label>
              <Input
                type="number"
                min="0"
                value={form.lowStockThreshold}
                onChange={(e) => field("lowStockThreshold", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Barcode</Label>
              <Input
                value={form.barcode}
                onChange={(e) => field("barcode", e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label>Description</Label>
              <Input
                value={form.description}
                onChange={(e) => field("description", e.target.value)}
                placeholder="Optional description"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Saving…" : editingId ? "Save Changes" : "Add Product"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm Dialog ── */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete Product?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            This will permanently remove the product from inventory. This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteProduct.isPending}
            >
              {deleteProduct.isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
