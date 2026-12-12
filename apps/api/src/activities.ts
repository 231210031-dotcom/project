import { Context } from '@temporalio/activity';
import { Hotel, SearchInput, SupplierResponse } from './types';

const supplierUrls = {
  supplierA: process.env.SUPPLIER_A_URL ?? 'http://localhost:4000/supplierA/hotels',
  supplierB: process.env.SUPPLIER_B_URL ?? 'http://localhost:4000/supplierB/hotels',
};

async function fetchSupplier(url: string, input: SearchInput, supplier: Hotel['supplier']): Promise<SupplierResponse> {
  Context.current().heartbeat();
  const query = new URLSearchParams({ city: input.city, checkIn: input.checkIn, checkOut: input.checkOut });
  const response = await fetch(`${url}?${query}`, {
    signal: AbortSignal.any([Context.current().cancellationSignal, AbortSignal.timeout(1800)]),
  });
  if (!response.ok) throw new Error(`${supplier} returned HTTP ${response.status}`);
  const data = await response.json() as { hotels?: Array<Omit<Hotel, 'supplier'>> };
  if (!Array.isArray(data.hotels)) throw new Error(`${supplier} returned an invalid response`);
  return { hotels: data.hotels.map((hotel) => ({ ...hotel, supplier })) };
}

export const supplierAActivity = (input: SearchInput) => fetchSupplier(supplierUrls.supplierA, input, 'Supplier A');
export const supplierBActivity = (input: SearchInput) => fetchSupplier(supplierUrls.supplierB, input, 'Supplier B');
