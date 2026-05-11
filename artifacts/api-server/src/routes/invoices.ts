import { Router, type IRouter } from "express";
import { db, invoicesTable, invoiceItemsTable, productsTable, customersTable, settingsTable } from "@workspace/db";
import { eq, and, gte, lte, or, ilike, desc } from "drizzle-orm";
import {
  CreateInvoiceBody,
  UpdateInvoiceBody,
  GetInvoiceParams,
  UpdateInvoiceParams,
  DeleteInvoiceParams,
  MarkInvoicePaidParams,
  MarkInvoicePaidBody,
  GetInvoiceQrParams,
  ListInvoicesQueryParams,
} from "@workspace/api-zod";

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

function formatItem(item: typeof invoiceItemsTable.$inferSelect) {
  return {
    id: item.id,
    invoiceId: item.invoiceId,
    productId: item.productId,
    productName: item.productName,
    quantity: item.quantity,
    unitPrice: parseFloat(item.unitPrice as string),
    gstRate: parseFloat(item.gstRate as string),
    gstAmount: parseFloat(item.gstAmount as string),
    total: parseFloat(item.total as string),
  };
}

async function generateInvoiceNumber(): Promise<string> {
  const [settings] = await db.select().from(settingsTable);
  const prefix = settings?.invoicePrefix ?? "INV";

  // Find the highest existing number for this prefix to avoid collisions on delete/retry
  const existing = await db
    .select({ invoiceNumber: invoicesTable.invoiceNumber })
    .from(invoicesTable);

  let maxNum = 0;
  for (const inv of existing) {
    const parts = inv.invoiceNumber.split("-");
    const n = parseInt(parts[parts.length - 1] ?? "0", 10);
    if (!isNaN(n) && n > maxNum) maxNum = n;
  }

  return `${prefix}-${String(maxNum + 1).padStart(5, "0")}`;
}

router.get("/invoices", async (req, res): Promise<void> => {
  const params = ListInvoicesQueryParams.safeParse(req.query);
  let results = await db.select().from(invoicesTable).orderBy(desc(invoicesTable.createdAt));

  if (params.success) {
    if (params.data.status) {
      results = results.filter((i) => i.status === params.data.status);
    }
    if (params.data.search) {
      const s = params.data.search.toLowerCase();
      results = results.filter(
        (i) =>
          i.invoiceNumber.toLowerCase().includes(s) ||
          i.customerName.toLowerCase().includes(s) ||
          (i.customerPhone ?? "").includes(s)
      );
    }
    if (params.data.dateFrom) {
      const from = new Date(params.data.dateFrom as string);
      results = results.filter((i) => i.createdAt >= from);
    }
    if (params.data.dateTo) {
      const to = new Date(params.data.dateTo as string);
      to.setHours(23, 59, 59, 999);
      results = results.filter((i) => i.createdAt <= to);
    }
    if (params.data.customerId) {
      results = results.filter((i) => i.customerId === Number(params.data.customerId));
    }
  }

  res.json(results.map(formatInvoice));
});

router.post("/invoices", async (req, res): Promise<void> => {
  const parsed = CreateInvoiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { customerName, customerPhone, customerId, items: itemInputs, discount, paymentMode, notes } = parsed.data;

  let subtotal = 0;
  let gstTotal = 0;
  const resolvedItems: {
    productId: number;
    productName: string;
    quantity: number;
    unitPrice: number;
    gstRate: number;
    gstAmount: number;
    total: number;
  }[] = [];

  for (const item of itemInputs) {
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
    if (!product) {
      res.status(400).json({ error: `Product ${item.productId} not found` });
      return;
    }
    const unitPrice = parseFloat(product.price as string);
    const gstRate = parseFloat(product.gstRate as string);
    const lineSubtotal = unitPrice * item.quantity;
    const gstAmount = (lineSubtotal * gstRate) / 100;
    const total = lineSubtotal + gstAmount;
    subtotal += lineSubtotal;
    gstTotal += gstAmount;
    resolvedItems.push({
      productId: product.id,
      productName: product.name,
      quantity: item.quantity,
      unitPrice,
      gstRate,
      gstAmount,
      total,
    });
  }

  const disc = discount ?? 0;
  const grandTotal = subtotal + gstTotal - disc;
  const invoiceNumber = await generateInvoiceNumber();

  const [invoice] = await db
    .insert(invoicesTable)
    .values({
      invoiceNumber,
      customerId: customerId ?? null,
      customerName,
      customerPhone: customerPhone ?? null,
      subtotal: String(subtotal),
      gstTotal: String(gstTotal),
      discount: String(disc),
      grandTotal: String(grandTotal),
      status: "pending",
      paymentMode: paymentMode ?? "cash",
      notes: notes ?? null,
    })
    .returning();

  const insertedItems = await db
    .insert(invoiceItemsTable)
    .values(
      resolvedItems.map((item) => ({
        invoiceId: invoice.id,
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPrice: String(item.unitPrice),
        gstRate: String(item.gstRate),
        gstAmount: String(item.gstAmount),
        total: String(item.total),
      }))
    )
    .returning();

  // Deduct stock
  for (const item of resolvedItems) {
    const [product] = await db.select().from(productsTable).where(eq(productsTable.id, item.productId));
    if (product) {
      await db
        .update(productsTable)
        .set({ stock: Math.max(0, product.stock - item.quantity) })
        .where(eq(productsTable.id, item.productId));
    }
  }

  // Update customer total purchases
  if (customerId) {
    const [customer] = await db.select().from(customersTable).where(eq(customersTable.id, customerId));
    if (customer) {
      const current = parseFloat(customer.totalPurchases as string);
      await db
        .update(customersTable)
        .set({ totalPurchases: String(current + grandTotal) })
        .where(eq(customersTable.id, customerId));
    }
  }

  res.status(201).json({ ...formatInvoice(invoice), items: insertedItems.map(formatItem) });
});

router.get("/invoices/:id", async (req, res): Promise<void> => {
  const params = GetInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, params.data.id));
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }

  const items = await db.select().from(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, invoice.id));

  res.json({ ...formatInvoice(invoice), items: items.map(formatItem) });
});

router.patch("/invoices/:id", async (req, res): Promise<void> => {
  const params = UpdateInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateInvoiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.customerName !== undefined) updateData.customerName = parsed.data.customerName;
  if (parsed.data.customerPhone !== undefined) updateData.customerPhone = parsed.data.customerPhone;
  if (parsed.data.discount !== undefined) updateData.discount = String(parsed.data.discount);
  if (parsed.data.paymentMode !== undefined) updateData.paymentMode = parsed.data.paymentMode;
  if (parsed.data.notes !== undefined) updateData.notes = parsed.data.notes;
  if (parsed.data.status !== undefined) updateData.status = parsed.data.status;

  const [invoice] = await db
    .update(invoicesTable)
    .set(updateData)
    .where(eq(invoicesTable.id, params.data.id))
    .returning();
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }

  const items = await db.select().from(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, invoice.id));

  res.json({ ...formatInvoice(invoice), items: items.map(formatItem) });
});

router.delete("/invoices/:id", async (req, res): Promise<void> => {
  const params = DeleteInvoiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, params.data.id));
  const [invoice] = await db.delete(invoicesTable).where(eq(invoicesTable.id, params.data.id)).returning();
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }

  res.sendStatus(204);
});

router.post("/invoices/:id/mark-paid", async (req, res): Promise<void> => {
  const params = MarkInvoicePaidParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = MarkInvoicePaidBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [invoice] = await db
    .update(invoicesTable)
    .set({
      status: "paid",
      paymentMode: parsed.data.paymentMode,
      paidAt: new Date(),
    })
    .where(eq(invoicesTable.id, params.data.id))
    .returning();

  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }

  const items = await db.select().from(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, invoice.id));

  res.json({ ...formatInvoice(invoice), items: items.map(formatItem) });
});

router.get("/invoices/:id/qr", async (req, res): Promise<void> => {
  const params = GetInvoiceQrParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, params.data.id));
  if (!invoice) {
    res.status(404).json({ error: "Invoice not found" });
    return;
  }

  const [settings] = await db.select().from(settingsTable);
  const upiId = settings?.paymentUpiId ?? "nimbalkar@upi";
  const amount = parseFloat(invoice.grandTotal as string);
  const paymentLink = settings?.paymentLink ?? null;

  const upiString = `upi://pay?pa=${upiId}&am=${amount.toFixed(2)}&tn=Invoice%20${invoice.invoiceNumber}&cu=INR`;

  res.json({
    qrValue: paymentLink ?? upiString,
    amount,
    invoiceNumber: invoice.invoiceNumber,
    paymentLink: paymentLink ?? null,
  });
});

export default router;
