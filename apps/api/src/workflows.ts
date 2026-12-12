import { CancellationScope, proxyActivities } from '@temporalio/workflow';
import type * as activities from './activities';
import { Hotel, SearchInput, SearchOutcome } from './types';
import { chooseBestHotel } from './comparison';

const { supplierAActivity, supplierBActivity } = proxyActivities<typeof activities>({
  startToCloseTimeout: '2 seconds',
  scheduleToCloseTimeout: '5 seconds',
  retry: { initialInterval: '200 milliseconds', backoffCoefficient: 2, maximumInterval: '1 second', maximumAttempts: 3 },
});

export async function searchHotels(input: SearchInput): Promise<SearchOutcome> {
  const [a, b] = await Promise.race([
    Promise.allSettled([supplierAActivity(input), supplierBActivity(input)]),
    CancellationScope.current().cancelRequested,
  ]);
  const hotels: Hotel[] = [];
  if (a.status === 'fulfilled') hotels.push(...a.value.hotels);
  if (b.status === 'fulfilled') hotels.push(...b.value.hotels);

  if (hotels.length === 0) {
    const bothEmpty = a.status === 'fulfilled' && b.status === 'fulfilled';
    return bothEmpty
      ? { error: 'No hotels found', code: 'NO_HOTELS' }
      : { error: 'Hotel suppliers are temporarily unavailable. Please try again.', code: 'SUPPLIERS_UNAVAILABLE' };
  }

  return chooseBestHotel(hotels)!;
}
