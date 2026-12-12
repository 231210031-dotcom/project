export interface SearchInput {
  city: string;
  checkIn: string;
  checkOut: string;
}

export interface Hotel {
  hotelId: string;
  name: string;
  price: number;
  supplier: 'Supplier A' | 'Supplier B';
}

export interface SupplierResponse {
  hotels: Hotel[];
}

export interface SearchResult {
  hotel: Hotel;
  supplier: Hotel['supplier'];
}

export type SearchOutcome = SearchResult | { error: string; code: 'NO_HOTELS' | 'SUPPLIERS_UNAVAILABLE' };
