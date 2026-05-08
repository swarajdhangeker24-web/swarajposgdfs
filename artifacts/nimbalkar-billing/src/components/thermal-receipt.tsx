import { forwardRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { format } from "date-fns";

type ReceiptItem = {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
};

type ReceiptSettings = {
  businessName: string;
  address: string;
  phone: string;
  email?: string | null;
  gstNumber?: string | null;
  paymentUpiId?: string | null;
  thermalPrinterWidth: string;
};

type ReceiptInvoice = {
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
  items: ReceiptItem[];
};

type ThermalReceiptProps = {
  invoice: ReceiptInvoice;
  settings: ReceiptSettings;
  qrValue?: string;
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: "CASH",
  upi: "UPI / PhonePe",
  card: "CARD",
  online: "ONLINE",
};

export const ThermalReceipt = forwardRef<HTMLDivElement, ThermalReceiptProps>(
  ({ invoice, settings, qrValue }, ref) => {
    const is80mm = settings.thermalPrinterWidth !== "58mm";
    const width = is80mm ? "80mm" : "58mm";
    const now = new Date(invoice.createdAt);

    return (
      <div
        ref={ref}
        id="thermal-receipt"
        style={{
          width,
          maxWidth: width,
          fontFamily: "'Courier New', Courier, monospace",
          fontSize: is80mm ? "11px" : "10px",
          color: "#000",
          backgroundColor: "#fff",
          padding: "4mm 3mm",
          margin: "0 auto",
          lineHeight: 1.4,
        }}
      >
        {/* ── Header ── */}
        <div style={{ textAlign: "center", marginBottom: "4px" }}>
          <div style={{ fontSize: is80mm ? "15px" : "13px", fontWeight: "bold", letterSpacing: "0.5px" }}>
            {settings.businessName}
          </div>
          <div style={{ fontSize: "9px", marginTop: "2px" }}>{settings.address}</div>
          <div style={{ fontSize: "9px" }}>Ph: {settings.phone}</div>
          {settings.email && <div style={{ fontSize: "9px" }}>{settings.email}</div>}
          {settings.gstNumber && (
            <div style={{ fontSize: "9px", marginTop: "2px" }}>
              GSTIN: <strong>{settings.gstNumber}</strong>
            </div>
          )}
        </div>

        <Dashes />

        {/* ── Invoice Meta ── */}
        <Row label="Invoice" value={invoice.invoiceNumber} bold />
        <Row label="Date" value={format(now, "dd/MM/yyyy")} />
        <Row label="Time" value={format(now, "hh:mm a")} />
        <Row label="Customer" value={invoice.customerName} />
        {invoice.customerPhone && <Row label="Mobile" value={invoice.customerPhone} />}
        <Row label="Payment" value={PAYMENT_LABELS[invoice.paymentMode] ?? invoice.paymentMode} />

        <Dashes />

        {/* ── Items ── */}
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", fontSize: "9px", marginBottom: "3px" }}>
          <span style={{ flex: 3 }}>ITEM</span>
          <span style={{ flex: 1, textAlign: "center" }}>QTY</span>
          <span style={{ flex: 1, textAlign: "right" }}>RATE</span>
          <span style={{ flex: 1, textAlign: "right" }}>AMT</span>
        </div>

        {invoice.items.map((item, idx) => {
          const lineTotal = item.unitPrice * item.quantity * (1 + item.gstRate / 100);
          return (
            <div key={idx} style={{ marginBottom: "3px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ flex: 3, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", maxWidth: is80mm ? "32mm" : "22mm" }}>
                  {item.productName}
                </span>
                <span style={{ flex: 1, textAlign: "center" }}>{item.quantity}</span>
                <span style={{ flex: 1, textAlign: "right" }}>{item.unitPrice.toFixed(0)}</span>
                <span style={{ flex: 1, textAlign: "right" }}>{lineTotal.toFixed(2)}</span>
              </div>
              <div style={{ fontSize: "8px", color: "#555", paddingLeft: "2px" }}>
                GST {item.gstRate}%: ₹{(item.unitPrice * item.quantity * item.gstRate / 100).toFixed(2)}
              </div>
            </div>
          );
        })}

        <Dashes />

        {/* ── Totals ── */}
        <Row label="Subtotal" value={`Rs.${invoice.subtotal.toFixed(2)}`} />
        <Row label="GST Total" value={`Rs.${invoice.gstTotal.toFixed(2)}`} />
        {invoice.discount > 0 && <Row label="Discount" value={`-Rs.${invoice.discount.toFixed(2)}`} />}

        <Dashes char="=" />

        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", fontSize: is80mm ? "14px" : "12px", marginBottom: "4px" }}>
          <span>TOTAL</span>
          <span>Rs.{invoice.grandTotal.toFixed(2)}</span>
        </div>

        <Dashes char="=" />

        {/* ── QR Code (for UPI payments) ── */}
        {qrValue && (invoice.paymentMode === "upi" || invoice.paymentMode === "online") && (
          <div style={{ textAlign: "center", margin: "6px 0" }}>
            <div style={{ fontSize: "9px", marginBottom: "4px", fontWeight: "bold" }}>
              Scan to Pay / Save Receipt
            </div>
            <div style={{ display: "inline-block", padding: "4px", border: "1px solid #000", borderRadius: "4px" }}>
              <QRCodeSVG value={qrValue} size={is80mm ? 100 : 80} level="M" />
            </div>
            {settings.paymentUpiId && (
              <div style={{ fontSize: "8px", marginTop: "3px" }}>{settings.paymentUpiId}</div>
            )}
          </div>
        )}

        {/* ── Footer ── */}
        <Dashes />
        <div style={{ textAlign: "center", fontSize: "9px" }}>
          <div style={{ fontWeight: "bold", marginBottom: "2px" }}>*** Thank You! Visit Again ***</div>
          <div>Goods sold once are not returnable</div>
          <div style={{ marginTop: "2px" }}>
            {invoice.status === "paid" ? "✓ PAYMENT RECEIVED" : "PAYMENT PENDING"}
          </div>
        </div>
        <Dashes />
        <div style={{ textAlign: "center", fontSize: "8px", color: "#555" }}>
          Powered by Nimbalkar POS
        </div>

        {/* Trailing blank lines for cutter */}
        <div style={{ marginTop: "12px" }}>&nbsp;</div>
        <div>&nbsp;</div>
        <div>&nbsp;</div>
      </div>
    );
  }
);

ThermalReceipt.displayName = "ThermalReceipt";

function Dashes({ char = "-" }: { char?: string }) {
  return (
    <div style={{ borderTop: `1px dashed #000`, margin: "4px 0" }} />
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "2px", fontWeight: bold ? "bold" : "normal" }}>
      <span>{label}:</span>
      <span>{value}</span>
    </div>
  );
}
