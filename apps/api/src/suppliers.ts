import { Router } from 'express';
import type { Request, Response } from 'express';

type SupplierName = 'A' | 'B';
const defaultRates: Record<SupplierName, Array<{ hotelId: string; name: string; price: number }>> = {
  A: [{ hotelId: 'harbor-inn', name: 'Harbor Inn', price: 128 }, { hotelId: 'city-suites', name: 'City Suites', price: 156 }],
  B: [{ hotelId: 'harbor-inn', name: 'Harbor Inn', price: 119 }, { hotelId: 'garden-hotel', name: 'Garden Hotel', price: 142 }],
};

function supplierHandler(name: SupplierName) {
  return async (_req: Request, res: Response) => {
    const prefix = `SUPPLIER_${name}`;
    const mode = process.env[`${prefix}_MODE`] ?? 'normal';
    const configuredDelay = Number(process.env[`${prefix}_DELAY_MS`] ?? (mode === 'slow' ? 7000 : name === 'A' ? 300 : 650));
    await new Promise((resolve) => setTimeout(resolve, configuredDelay));
    if (mode === 'error') return res.status(503).json({ error: `Supplier ${name} is unavailable` });
    return res.json({ hotels: mode === 'empty' ? [] : defaultRates[name] });
  };
}

export const supplierRouter = Router();
supplierRouter.get('/supplierA/hotels', supplierHandler('A'));
supplierRouter.get('/supplierB/hotels', supplierHandler('B'));
