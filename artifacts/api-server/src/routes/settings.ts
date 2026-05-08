import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateSettingsBody } from "@workspace/api-zod";

const router: IRouter = Router();

async function getOrCreateSettings() {
  const [settings] = await db.select().from(settingsTable);
  if (settings) return settings;

  const [created] = await db
    .insert(settingsTable)
    .values({
      businessName: "Nimbalkar Fireworks",
      address: "123 Market Road, Pune, Maharashtra 411001",
      phone: "+91 98765 43210",
      email: "info@nimbalkerfireworks.com",
      gstNumber: "27ABCDE1234F1Z5",
      paymentUpiId: "nimbalkar@paytm",
      paymentLink: null,
      invoicePrefix: "NF",
      thermalPrinterWidth: "80mm",
    })
    .returning();
  return created;
}

function formatSettings(s: typeof settingsTable.$inferSelect) {
  return {
    id: s.id,
    businessName: s.businessName,
    address: s.address,
    phone: s.phone,
    email: s.email ?? null,
    gstNumber: s.gstNumber ?? null,
    paymentUpiId: s.paymentUpiId ?? null,
    paymentLink: s.paymentLink ?? null,
    invoicePrefix: s.invoicePrefix,
    thermalPrinterWidth: s.thermalPrinterWidth,
  };
}

router.get("/settings", async (_req, res): Promise<void> => {
  const settings = await getOrCreateSettings();
  res.json(formatSettings(settings));
});

router.patch("/settings", async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const settings = await getOrCreateSettings();

  const updateData: Record<string, unknown> = {};
  if (parsed.data.businessName !== undefined) updateData.businessName = parsed.data.businessName;
  if (parsed.data.address !== undefined) updateData.address = parsed.data.address;
  if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone;
  if (parsed.data.email !== undefined) updateData.email = parsed.data.email;
  if (parsed.data.gstNumber !== undefined) updateData.gstNumber = parsed.data.gstNumber;
  if (parsed.data.paymentUpiId !== undefined) updateData.paymentUpiId = parsed.data.paymentUpiId;
  if (parsed.data.paymentLink !== undefined) updateData.paymentLink = parsed.data.paymentLink;
  if (parsed.data.invoicePrefix !== undefined) updateData.invoicePrefix = parsed.data.invoicePrefix;
  if (parsed.data.thermalPrinterWidth !== undefined) updateData.thermalPrinterWidth = parsed.data.thermalPrinterWidth;

  const [updated] = await db
    .update(settingsTable)
    .set(updateData)
    .where(eq(settingsTable.id, settings.id))
    .returning();

  res.json(formatSettings(updated));
});

export default router;
