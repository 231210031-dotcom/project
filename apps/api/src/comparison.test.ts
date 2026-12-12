import { chooseBestHotel } from './comparison';
import { Hotel } from './types';

const a: Hotel = { hotelId: 'a', name: 'A Hotel', price: 100, supplier: 'Supplier A' };
const b: Hotel = { hotelId: 'b', name: 'B Hotel', price: 90, supplier: 'Supplier B' };

describe('chooseBestHotel', () => {
  it('returns the lower rate', () => expect(chooseBestHotel([a, b])).toMatchObject({ hotel: b, supplier: 'Supplier B' }));
  it('chooses Supplier A for an equal rate', () => expect(chooseBestHotel([a, { ...b, price: 100 }])).toMatchObject({ supplier: 'Supplier A' }));
  it('returns null for an empty result set', () => expect(chooseBestHotel([])).toBeNull());
});
