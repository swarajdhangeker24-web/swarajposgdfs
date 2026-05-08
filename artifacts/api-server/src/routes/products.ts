import { Router, type IRouter } from "express";
import { db, productsTable } from "@workspace/db";
import { eq, ilike, or, lte } from "drizzle-orm";
import {
  CreateProductBody,
  UpdateProductBody,
  GetProductParams,
  UpdateProductParams,
  DeleteProductParams,
  ListProductsQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function formatProduct(p: typeof productsTable.$inferSelect) {
  return {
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
  };
}

router.get("/products/categories", async (_req, res): Promise<void> => {
  const products = await db.select({ category: productsTable.category }).from(productsTable);
  const categories = [...new Set(products.map((p) => p.category))].sort();
  res.json(categories);
});

router.get("/products", async (req, res): Promise<void> => {
  const params = ListProductsQueryParams.safeParse(req.query);
  let query = db.select().from(productsTable);

  const conditions = [];
  if (params.success && params.data.search) {
    conditions.push(or(ilike(productsTable.name, `%${params.data.search}%`), ilike(productsTable.category, `%${params.data.search}%`)));
  }
  if (params.success && params.data.category) {
    conditions.push(eq(productsTable.category, params.data.category));
  }

  let results;
  if (params.success && params.data.lowStock) {
    results = await db.select().from(productsTable).where(lte(productsTable.stock, productsTable.lowStockThreshold));
  } else {
    results = await db.select().from(productsTable);
  }

  if (params.success && params.data.search) {
    results = results.filter(p =>
      p.name.toLowerCase().includes((params.data.search ?? "").toLowerCase()) ||
      p.category.toLowerCase().includes((params.data.search ?? "").toLowerCase())
    );
  }
  if (params.success && params.data.category) {
    results = results.filter(p => p.category === params.data.category);
  }

  res.json(results.map(formatProduct));
});

router.post("/products", async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [product] = await db.insert(productsTable).values({
    name: parsed.data.name,
    category: parsed.data.category,
    description: parsed.data.description ?? null,
    price: String(parsed.data.price),
    gstRate: String(parsed.data.gstRate ?? 18),
    stock: parsed.data.stock ?? 0,
    lowStockThreshold: parsed.data.lowStockThreshold ?? 10,
    unit: parsed.data.unit ?? "pcs",
    barcode: parsed.data.barcode ?? null,
  }).returning();

  res.status(201).json(formatProduct(product));
});

router.get("/products/:id", async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [product] = await db.select().from(productsTable).where(eq(productsTable.id, params.data.id));
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(formatProduct(product));
});

router.patch("/products/:id", async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
  if (parsed.data.category !== undefined) updateData.category = parsed.data.category;
  if (parsed.data.description !== undefined) updateData.description = parsed.data.description;
  if (parsed.data.price !== undefined) updateData.price = String(parsed.data.price);
  if (parsed.data.gstRate !== undefined) updateData.gstRate = String(parsed.data.gstRate);
  if (parsed.data.stock !== undefined) updateData.stock = parsed.data.stock;
  if (parsed.data.lowStockThreshold !== undefined) updateData.lowStockThreshold = parsed.data.lowStockThreshold;
  if (parsed.data.unit !== undefined) updateData.unit = parsed.data.unit;
  if (parsed.data.barcode !== undefined) updateData.barcode = parsed.data.barcode;

  const [product] = await db.update(productsTable).set(updateData).where(eq(productsTable.id, params.data.id)).returning();
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.json(formatProduct(product));
});

router.delete("/products/:id", async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [product] = await db.delete(productsTable).where(eq(productsTable.id, params.data.id)).returning();
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
