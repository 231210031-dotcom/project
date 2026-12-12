import { Hotel, SearchResult } from './types';

export function chooseBestHotel(hotels: Hotel[]): SearchResult | null {
  if (hotels.length === 0) return null;
  const ordered = [...hotels].sort((left, right) =>
    left.price - right.price ||
    (left.supplier === right.supplier ? 0 : left.supplier === 'Supplier A' ? -1 : 1),
  );
  const hotel = ordered[0];
  return { hotel, supplier: hotel.supplier };
}
