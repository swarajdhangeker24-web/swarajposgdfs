import { Router, type IRouter } from "express";
import { db, invoicesTable, invoiceItemsTable } from "@workspace/db";
import { desc } from "drizzle-orm";
import { GetDailyReportQueryParams, GetMonthlyReportQueryParams, GetGstReportQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

function formatInvoice(inv: typeof invoicesTable.$inferSelect) {
  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    customerId: inv.customerId ?? null,
    customerName: inv.customerName,
    customerPhone: inv.customerPhone ?? null,
    subtotal: parseFloat(inv.subtotal as string),
    gstTotal: parseFloat(inv.gstTotal as string),
    discount: parseFloat(inv.discount as string),
    grandTotal: parseFloat(inv.grandTotal as string),
    status: inv.status,
    paymentMode: inv.paymentMode,
    notes: inv.notes ?? null,
    createdAt: inv.createdAt.toISOString(),
    paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
  };
}

router.get("/reports/daily", async (req, res): Promise<void> => {
  const params = GetDailyReportQueryParams.safeParse(req.query);
  const date = params.success && params.data.date ? new Date(params.data.date as string) : new Date();
  const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000 - 1);

  const allInvoices = await db.select().from(invoicesTable).orderBy(desc(invoicesTable.createdAt));
  const dayInvoices = allInvoices.filter((i) => i.createdAt >= dayStart && i.createdAt <= dayEnd && i.status === "paid");

  const totalSales = dayInvoices.reduce((s, i) => s + parseFloat(i.grandTotal as string), 0);
  const cashSales = dayInvoices.filter((i) => i.paymentMode === "cash").reduce((s, i) => s + parseFloat(i.grandTotal as string), 0);
  const onlineSales = dayInvoices.filter((i) => i.paymentMode === "online").reduce((s, i) => s + parseFloat(i.grandTotal as string), 0);
  const cardSales = dayInvoices.filter((i) => i.paymentMode === "card").reduce((s, i) => s + parseFloat(i.grandTotal as string), 0);
  const upiSales = dayInvoices.filter((i) => i.paymentMode === "upi").reduce((s, i) => s + parseFloat(i.grandTotal as string), 0);
  const gstCollected = dayInvoices.reduce((s, i) => s + parseFloat(i.gstTotal as string), 0);

  res.json({
    date: dayStart.toISOString().slice(0, 10),
    totalSales,
    totalInvoices: dayInvoices.length,
    cashSales,
    onlineSales,
    cardSales,
    upiSales,
    gstCollected,
    invoices: dayInvoices.map(formatInvoice),
  });
});

router.get("/reports/monthly", async (req, res): Promise<void> => {
  const params = GetMonthlyReportQueryParams.safeParse(req.query);
  const now = new Date();
  const year = (params.success && params.data.year) ? Number(params.data.year) : now.getFullYear();
  const monthStr = (params.success && params.data.month) ? String(params.data.month) : String(now.getMonth() + 1).padStart(2, "0");
  const monthNum = parseInt(monthStr, 10) - 1;
  const monthStart = new Date(year, monthNum, 1);
  const monthEnd = new Date(year, monthNum + 1, 0, 23, 59, 59, 999);

  const allInvoices = await db.select().from(invoicesTable);
  const monthInvoices = allInvoices.filter((i) => i.createdAt >= monthStart && i.createdAt <= monthEnd && i.status === "paid");

  const totalSales = monthInvoices.reduce((s, i) => s + parseFloat(i.grandTotal as string), 0);
  const gstCollected = monthInvoices.reduce((s, i) => s + parseFloat(i.gstTotal as string), 0);

  const byDate: Record<string, { revenue: number; invoices: number }> = {};
  for (let d = new Date(monthStart); d <= monthEnd; d.setDate(d.getDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    byDate[key] = { revenue: 0, invoices: 0 };
  }
  for (const inv of monthInvoices) {
    const key = inv.createdAt.toISOString().slice(0, 10);
    if (byDate[key]) {
      byDate[key].revenue += parseFloat(inv.grandTotal as string);
      byDate[key].invoices += 1;
    }
  }

  res.json({
    month: monthStr,
    year,
    totalSales,
    totalInvoices: monthInvoices.length,
    gstCollected,
    dailyBreakdown: Object.entries(byDate).map(([date, data]) => ({ date, ...data })),
  });
});

router.get("/reports/gst", async (req, res): Promise<void> => {
  const params = GetGstReportQueryParams.safeParse(req.query);
  const now = new Date();
  const year = (params.success && params.data.year) ? Number(params.data.year) : now.getFullYear();
  const monthStr = (params.success && params.data.month) ? String(params.data.month) : String(now.getMonth() + 1).padStart(2, "0");
  const monthNum = parseInt(monthStr, 10) - 1;
  const monthStart = new Date(year, monthNum, 1);
  const monthEnd = new Date(year, monthNum + 1, 0, 23, 59, 59, 999);

  const allInvoices = await db.select().from(invoicesTable);
  const monthInvoices = allInvoices.filter((i) => i.createdAt >= monthStart && i.createdAt <= monthEnd && i.status === "paid");

  const items = await db.select().from(invoiceItemsTable);
  const monthInvoiceIds = new Set(monthInvoices.map((i) => i.id));
  const monthItems = items.filter((item) => monthInvoiceIds.has(item.invoiceId));

  const totalTaxableAmount = monthItems.reduce((s, item) => s + parseFloat(item.unitPrice as string) * item.quantity, 0);
  const totalGst = monthInvoices.reduce((s, i) => s + parseFloat(i.gstTotal as string), 0);

  const byRate: Record<number, { taxableAmount: number; gstAmount: number }> = {};
  for (const item of monthItems) {
    const rate = parseFloat(item.gstRate as string);
    if (!byRate[rate]) byRate[rate] = { taxableAmount: 0, gstAmount: 0 };
    byRate[rate].taxableAmount += parseFloat(item.unitPrice as string) * item.quantity;
    byRate[rate].gstAmount += parseFloat(item.gstAmount as string);
  }

  res.json({
    month: monthStr,
    year,
    totalTaxableAmount,
    totalGst,
    gstByRate: Object.entries(byRate).map(([rate, data]) => ({ rate: parseFloat(rate), ...data })),
    invoices: monthInvoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber,
      customerId: inv.customerId ?? null,
      customerName: inv.customerName,
      customerPhone: inv.customerPhone ?? null,
      subtotal: parseFloat(inv.subtotal as string),
      gstTotal: parseFloat(inv.gstTotal as string),
      discount: parseFloat(inv.discount as string),
      grandTotal: parseFloat(inv.grandTotal as string),
      status: inv.status,
      paymentMode: inv.paymentMode,
      notes: inv.notes ?? null,
      createdAt: inv.createdAt.toISOString(),
      paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
    })),
  });
});

export default router;
