import { useState, useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  useListProducts,
  useCreateInvoice,
  useMarkInvoicePaid,
  useGetInvoiceQr,
  useGetSettings,
  getListInvoicesQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { ThermalReceipt } from "@/components/thermal-receipt";
import {
  Search,
  Plus,
  Minus,
  QrCode,
  Printer,
  CheckCircle2,
  ShoppingCart,
  X,
  Loader2,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type CartItem = {
  productId: number;
  productName: string;
  unitPrice: number;
  gstRate: number;
  quantity: number;
  stock: number;
  unit: string;
};

type CreatedInvoice = {
  id: number;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string | null;
  subtotal: number;
  gstTotal: number;
  discount: number;
  grandTotal: number;
  paymentMode: string;
  status: string;
  createdAt: string;
  items: Array<{
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    gstRate: number;
  }>;
};

export default function Billing() {
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState("Walk-in Customer");
  const [customerPhone, setCustomerPhone] = useState("");
  const [discount, setDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "card" | "online">("cash");
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [createdInvoice, setCreatedInvoice] = useState<CreatedInvoice | null>(null);
  const [printReady, setPrintReady] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const printPortalRef = useRef<HTMLDivElement | null>(null);

  const { data: products, isLoading: isLoadingProducts } = useListProducts({ search });
  const { data: settings } = useGetSettings();
  const createInvoice = useCreateInvoice();
  const markPaid = useMarkInvoicePaid();

  const { data: qrData } = useGetInvoiceQr(createdInvoice?.id ?? 0, {
    query: {
      enabled: !!createdInvoice?.id && qrDialogOpen,
      queryKey: [`invoice-qr-${createdInvoice?.id}`] as any,
    },
  });

  // Ensure print portal container exists
  useEffect(() => {
    let el = document.getElementById("receipt-print-portal") as HTMLDivElement | null;
    if (!el) {
      el = document.createElement("div");
      el.id = "receipt-print-portal";
      el.style.display = "none";
      document.body.appendChild(el);
    }
    printPortalRef.current = el;
    return () => {};
  }, []);

  // Auto-print when printReady flips true
  useEffect(() => {
    if (!printReady) return;
    // Small delay so React renders the receipt into the portal first
    const timer = setTimeout(() => {
      window.print();
      setPrintReady(false);
    }, 150);
    return () => clearTimeout(timer);
  }, [printReady]);

  const triggerPrint = () => setPrintReady(true);

  const addToCart = useCallback((product: NonNullable<typeof products>[number]) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: Math.min(i.quantity + 1, i.stock) }
            : i
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          unitPrice: product.price,
          gstRate: product.gstRate,
          quantity: 1,
          stock: product.stock,
          unit: product.unit,
        },
      ];
    });
  }, []);

  const updateQty = (productId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) =>
          i.productId === productId
            ? { ...i, quantity: Math.max(0, Math.min(i.quantity + delta, i.stock)) }
            : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  };

  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const gstTotal = cart.reduce((s, i) => s + (i.unitPrice * i.quantity * i.gstRate) / 100, 0);
  const grandTotal = subtotal + gstTotal - discount;

  const handleCreateInvoice = () => {
    if (cart.length === 0) {
      toast({ title: "Cart is empty", description: "Add products to the cart first.", variant: "destructive" });
      return;
    }
    createInvoice.mutate(
      {
        data: {
          customerName,
          customerPhone: customerPhone || undefined,
          items: cart.map((i) => ({ productId: i.productId, quantity: i.quantity })),
          discount,
          paymentMode,
        },
      },
      {
        onSuccess: (invoice) => {
          const inv: CreatedInvoice = {
            id: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            customerName: invoice.customerName,
            customerPhone: invoice.customerPhone,
            subtotal: invoice.subtotal,
            gstTotal: invoice.gstTotal,
            discount: invoice.discount,
            grandTotal: invoice.grandTotal,
            paymentMode: invoice.paymentMode,
            status: invoice.status,
            createdAt: invoice.createdAt,
            items: (invoice.items ?? []).map((it: any) => ({
              productId: it.productId,
              productName: it.productName,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              gstRate: it.gstRate,
            })),
          };
          setCreatedInvoice(inv);
          queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });

          if (paymentMode === "upi" || paymentMode === "online") {
            // UPI: show QR dialog — auto-print after Mark as Paid
            setQrDialogOpen(true);
          } else {
            // Cash / Card: immediate success + auto-print
            setSuccessDialogOpen(true);
            triggerPrint();
          }
        },
        onError: () => {
          toast({ title: "Failed to create invoice", variant: "destructive" });
        },
      }
    );
  };

  const handleMarkPaid = () => {
    if (!createdInvoice) return;
    markPaid.mutate(
      { id: createdInvoice.id, data: { paymentMode } },
      {
        onSuccess: (updated) => {
          setCreatedInvoice((prev) => prev ? { ...prev, status: "paid" } : prev);
          setQrDialogOpen(false);
          setSuccessDialogOpen(true);
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          // Auto-print after PhonePe/UPI payment confirmed
          triggerPrint();
        },
        onError: () => toast({ title: "Failed to mark as paid", variant: "destructive" }),
      }
    );
  };

  const handleNewBill = () => {
    setCart([]);
    setCustomerName("Walk-in Customer");
    setCustomerPhone("");
    setDiscount(0);
    setPaymentMode("cash");
    setCreatedInvoice(null);
    setSuccessDialogOpen(false);
    setQrDialogOpen(false);
    setPrintReady(false);
  };

  const defaultSettings = {
    businessName: settings?.businessName ?? "Nimbalkar Fireworks",
    address: settings?.address ?? "",
    phone: settings?.phone ?? "",
    email: settings?.email,
    gstNumber: settings?.gstNumber,
    paymentUpiId: settings?.paymentUpiId,
    thermalPrinterWidth: settings?.thermalPrinterWidth ?? "80mm",
  };

  return (
    <div className="flex h-full overflow-hidden bg-muted/20">
      {/* ── LEFT: Products ── */}
      <div className="flex-1 flex flex-col overflow-hidden border-r bg-background">
        <div className="p-4 border-b bg-card">
          <h2 className="text-lg font-bold mb-3 text-foreground">Products</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 bg-background"
              data-testid="input-product-search"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {isLoadingProducts ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[...Array(9)].map((_, i) => (
                <div key={i} className="h-28 bg-muted rounded-xl animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {products?.map((product) => {
                const cartItem = cart.find((i) => i.productId === product.id);
                return (
                  <button
                    key={product.id}
                    data-testid={`card-product-${product.id}`}
                    onClick={() => addToCart(product)}
                    disabled={product.stock === 0}
                    className={`text-left p-4 rounded-xl border transition-all duration-150 hover:shadow-md hover:border-primary/50 hover:-translate-y-0.5 active:translate-y-0 active:shadow-sm ${
                      cartItem ? "border-primary bg-primary/5 shadow-sm" : "border-border bg-card"
                    } ${product.stock === 0 ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <Badge variant="secondary" className="text-[10px] px-1.5 h-4 font-normal">
                        {product.category}
                      </Badge>
                      {cartItem && (
                        <Badge className="text-[10px] px-1.5 h-4 bg-primary">
                          {cartItem.quantity}
                        </Badge>
                      )}
                    </div>
                    <p className="font-semibold text-sm leading-tight line-clamp-2 mb-2">{product.name}</p>
                    <div className="flex justify-between items-end">
                      <span className="text-primary font-bold text-base">₹{product.price.toFixed(0)}</span>
                      <span className={`text-xs ${product.stock <= product.lowStockThreshold ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                        {product.stock} {product.unit}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── RIGHT: Invoice Panel ── */}
      <div className="w-96 flex flex-col bg-card border-l">
        <div className="p-4 border-b">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary" />
            Invoice
          </h2>
        </div>

        {/* Customer Info */}
        <div className="p-4 border-b space-y-2">
          <Input
            placeholder="Customer name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="bg-background"
            data-testid="input-customer-name"
          />
          <Input
            placeholder="Phone number (optional)"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            className="bg-background"
            data-testid="input-customer-phone"
          />
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-muted-foreground text-sm">
              <ShoppingCart className="h-8 w-8 mb-2 opacity-30" />
              <p>Click products to add them</p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                data-testid={`row-cart-${item.productId}`}
                className="flex items-center gap-2 p-3 bg-background rounded-lg border"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{item.productName}</p>
                  <p className="text-xs text-muted-foreground">₹{item.unitPrice.toFixed(2)} + {item.gstRate}% GST</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => updateQty(item.productId, -1)}
                    className="h-6 w-6 rounded-md border bg-background flex items-center justify-center hover:bg-muted transition-colors"
                    data-testid={`button-qty-decrease-${item.productId}`}
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold" data-testid={`text-qty-${item.productId}`}>{item.quantity}</span>
                  <button
                    onClick={() => updateQty(item.productId, 1)}
                    className="h-6 w-6 rounded-md border bg-background flex items-center justify-center hover:bg-muted transition-colors"
                    data-testid={`button-qty-increase-${item.productId}`}
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <p className="text-sm font-bold w-16 text-right">
                  ₹{(item.unitPrice * item.quantity * (1 + item.gstRate / 100)).toFixed(0)}
                </p>
                <button
                  onClick={() => removeFromCart(item.productId)}
                  className="h-6 w-6 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors"
                  data-testid={`button-remove-${item.productId}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Totals & Payment */}
        <div className="border-t bg-background p-4 space-y-3">
          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>GST</span>
              <span>₹{gstTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Discount</span>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">₹</span>
                <input
                  type="number"
                  min="0"
                  max={subtotal + gstTotal}
                  value={discount || ""}
                  onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                  className="w-20 text-right border rounded px-1 py-0.5 text-sm bg-background"
                  data-testid="input-discount"
                />
              </div>
            </div>
          </div>
          <Separator />
          <div className="flex justify-between items-baseline">
            <span className="font-bold text-foreground">Total</span>
            <span className="text-3xl font-extrabold text-primary" data-testid="text-grand-total">
              ₹{grandTotal.toFixed(2)}
            </span>
          </div>

          <Select value={paymentMode} onValueChange={(v: any) => setPaymentMode(v)}>
            <SelectTrigger className="bg-background" data-testid="select-payment-mode">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="upi">UPI / PhonePe</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="online">Online</SelectItem>
            </SelectContent>
          </Select>

          <Button
            className="w-full h-12 text-base font-bold shadow-lg"
            onClick={handleCreateInvoice}
            disabled={createInvoice.isPending || cart.length === 0}
            data-testid="button-create-invoice"
          >
            {createInvoice.isPending ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Processing...</>
            ) : paymentMode === "upi" || paymentMode === "online"
              ? "Generate QR & Show Payment"
              : "Create Invoice & Print"}
          </Button>
        </div>
      </div>

      {/* ── QR / PhonePe Payment Dialog ── */}
      <Dialog open={qrDialogOpen} onOpenChange={setQrDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-primary" />
              Scan to Pay via PhonePe / UPI
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-2">
            <div className="text-sm text-muted-foreground text-center">
              Invoice:{" "}
              <span className="font-mono font-semibold text-foreground">
                {createdInvoice?.invoiceNumber}
              </span>
            </div>

            {/* PhonePe / UPI QR */}
            <div className="relative p-5 bg-white rounded-2xl shadow-lg border flex flex-col items-center gap-3">
              {/* PhonePe logo badge */}
              <div className="flex items-center gap-2 mb-1">
                <div className="h-8 w-8 rounded-full bg-[#5f259f] flex items-center justify-center">
                  <span className="text-white font-black text-xs">Pe</span>
                </div>
                <span className="font-bold text-[#5f259f] text-sm">PhonePe / UPI</span>
              </div>
              {qrData ? (
                <QRCodeSVG value={qrData.qrValue} size={200} level="H" includeMargin />
              ) : (
                <div className="h-52 w-52 bg-muted animate-pulse rounded-xl flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              )}
              <div className="text-xs text-center text-muted-foreground">
                UPI ID:{" "}
                <span className="font-mono font-semibold text-foreground">
                  {qrData?.qrValue?.split("pa=")?.[1]?.split("&")?.[0] ??
                    settings?.paymentUpiId ??
                    "nimbalkar@upi"}
                </span>
              </div>
            </div>

            <div className="text-4xl font-extrabold text-primary">
              ₹{(qrData?.amount ?? createdInvoice?.grandTotal ?? 0).toFixed(2)}
            </div>

            {/* Instruction */}
            <div className="text-xs text-center text-muted-foreground bg-muted/50 rounded-lg px-4 py-2 w-full">
              Ask customer to scan with PhonePe, Google Pay, or any UPI app.
              <br />
              Once payment is received, click <strong>Confirm Payment</strong> below.
            </div>

            <div className="flex gap-3 w-full pt-1">
              <Button
                variant="outline"
                className="flex-1"
                onClick={triggerPrint}
                data-testid="button-print-qr"
              >
                <Printer className="h-4 w-4 mr-2" /> Print Bill
              </Button>
              <Button
                className="flex-1 bg-[#5f259f] hover:bg-[#4e1f85] text-white shadow-lg"
                onClick={handleMarkPaid}
                disabled={markPaid.isPending}
                data-testid="button-mark-paid"
              >
                {markPaid.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Confirming...</>
                ) : (
                  <><CheckCircle2 className="h-4 w-4 mr-2" /> Confirm Payment & Print</>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Success Dialog ── */}
      <Dialog open={successDialogOpen} onOpenChange={setSuccessDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="h-20 w-20 rounded-full bg-green-100 flex items-center justify-center">
              <CheckCircle2 className="h-10 w-10 text-green-600" />
            </div>
            <div className="text-center">
              <h3 className="text-xl font-bold text-foreground">Payment Confirmed!</h3>
              <p className="text-muted-foreground text-sm mt-1">
                Invoice{" "}
                <span className="font-mono font-semibold">
                  {createdInvoice?.invoiceNumber}
                </span>{" "}
                created
              </p>
              <p className="text-2xl font-extrabold text-primary mt-2">
                ₹{createdInvoice?.grandTotal.toFixed(2)}
              </p>
              <p className="text-xs text-green-600 mt-1 flex items-center justify-center gap-1">
                <Printer className="h-3 w-3" /> Bill sent to printer automatically
              </p>
            </div>
            <div className="flex gap-3 w-full">
              <Button
                variant="outline"
                className="flex-1"
                onClick={triggerPrint}
                data-testid="button-reprint"
              >
                <Printer className="h-4 w-4 mr-2" /> Re-print
              </Button>
              <Button
                className="flex-1"
                onClick={handleNewBill}
                data-testid="button-new-bill"
              >
                New Bill
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Hidden Thermal Receipt (rendered into print portal) ── */}
      {createdInvoice &&
        printPortalRef.current &&
        createPortal(
          <ThermalReceipt
            invoice={createdInvoice}
            settings={defaultSettings}
            qrValue={qrData?.qrValue}
          />,
          printPortalRef.current
        )}
    </div>
  );
}
