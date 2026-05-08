import { Router, type IRouter } from "express";
import { db, invoicesTable, invoiceItemsTable, productsTable, customersTable } from "@workspace/db";
import { eq, gte, lte, sql, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const allInvoices = await db.select().from(invoicesTable);
  const allProducts = await db.select().from(productsTable);
  const allCustomers = await db.select().from(customersTable);

  const todayInvoices = allInvoices.filter((i) => i.createdAt >= todayStart && i.status === "paid");
  const monthInvoices = allInvoices.filter((i) => i.createdAt >= monthStart && i.status === "paid");
  const pendingInvoices = allInvoices.filter((i) => i.status === "pending");

  const todaySales = todayInvoices.reduce((sum, i) => sum + parseFloat(i.grandTotal as string), 0);
  const monthSales = monthInvoices.reduce((sum, i) => sum + parseFloat(i.grandTotal as string), 0);
  const pendingAmount = pendingInvoices.reduce((sum, i) => sum + parseFloat(i.grandTotal as string), 0);
  const lowStockCount = allProducts.filter((p) => p.stock <= p.lowStockThreshold).length;

  res.json({
    todaySales,
    todayInvoices: todayInvoices.length,
    monthSales,
    monthInvoices: monthInvoices.length,
    pendingAmount,
    totalProducts: allProducts.length,
    lowStockCount,
    totalCustomers: allCustomers.length,
  });
});

router.get("/dashboard/revenue-chart", async (_req, res): Promise<void> => {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const allInvoices = await db.select().from(invoicesTable);
  const paidInvoices = allInvoices.filter((i) => i.status === "paid" && i.createdAt >= thirtyDaysAgo);

  const byDate: Record<string, { revenue: number; invoices: number }> = {};
  for (let d = new Date(thirtyDaysAgo); d <= now; d.setDate(d.getDate() + 1)) {
    const key = d.toISOString().slice(0, 10);
    byDate[key] = { revenue: 0, invoices: 0 };
  }

  for (const inv of paidInvoices) {
    const key = inv.createdAt.toISOString().slice(0, 10);
    if (byDate[key]) {
      byDate[key].revenue += parseFloat(inv.grandTotal as string);
      byDate[key].invoices += 1;
    }
  }

  const result = Object.entries(byDate).map(([date, data]) => ({ date, ...data }));
  res.json(result);
});

router.get("/dashboard/top-products", async (_req, res): Promise<void> => {
  const items = await db.select().from(invoiceItemsTable);
  const byProduct: Record<number, { productName: string; totalSold: number; totalRevenue: number }> = {};

  for (const item of items) {
    if (!byProduct[item.productId]) {
      byProduct[item.productId] = { productName: item.productName, totalSold: 0, totalRevenue: 0 };
    }
    byProduct[item.productId].totalSold += item.quantity;
    byProduct[item.productId].totalRevenue += parseFloat(item.total as string);
  }

  const result = Object.entries(byProduct)
    .map(([productId, data]) => ({ productId: parseInt(productId, 10), ...data }))
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .slice(0, 10);

  res.json(result);
});

router.get("/dashboard/recent-invoices", async (_req, res): Promise<void> => {
  const invoices = await db.select().from(invoicesTable).orderBy(desc(invoicesTable.createdAt)).limit(10);

  res.json(
    invoices.map((inv) => ({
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
    }))
  );
});

router.get("/dashboard/low-stock-alerts", async (_req, res): Promise<void> => {
  const products = await db.select().from(productsTable);
  const lowStock = products.filter((p) => p.stock <= p.lowStockThreshold);

  res.json(
    lowStock.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      description: p.description ?? null,
      price: parseFloat(p.price as string),
      gstRate: parseFloat(p.gstRate as string),
      stock: p.stock,
      lowStockThreshold: p.lowStockThreshold,
      unit: p.unit,
      barcode: p.barcode ?? null,
      createdAt: p.createdAt.toISOString(),
    }))
  );
});

export default router;
