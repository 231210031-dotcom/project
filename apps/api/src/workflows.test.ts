import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { searchHotels } from './workflows';
import { SearchInput, SupplierResponse } from './types';

const input: SearchInput = { city: 'London', checkIn: '2027-01-10', checkOut: '2027-01-12' };
const aHotel = { hotelId: 'a', name: 'A Hotel', price: 100, supplier: 'Supplier A' as const };
const bHotel = { hotelId: 'b', name: 'B Hotel', price: 90, supplier: 'Supplier B' as const };

describe('searchHotels workflow', () => {
  let env: TestWorkflowEnvironment;
  beforeAll(async () => { env = await TestWorkflowEnvironment.createTimeSkipping(); });
  afterAll(async () => { if (env) await env.teardown(); });

  async function execute(a: () => Promise<SupplierResponse>, b: () => Promise<SupplierResponse>) {
    const worker = await Worker.create({
      connection: env.nativeConnection, taskQueue: `test-${Math.random()}`, workflowsPath: require.resolve('./workflows'),
      activities: { supplierAActivity: a, supplierBActivity: b },
    });
    const taskQueue = worker.options.taskQueue;
    return worker.runUntil(async () => env.client.workflow.execute(searchHotels, {
      taskQueue, workflowId: `test-${Math.random()}`, args: [input],
    }));
  }

  it('selects Supplier A when it is cheaper', async () => {
    await expect(execute(async () => ({ hotels: [aHotel] }), async () => ({ hotels: [{ ...bHotel, price: 120 }] })))
      .resolves.toMatchObject({ supplier: 'Supplier A' });
  });
  it('selects Supplier B when it is cheaper', async () => {
    await expect(execute(async () => ({ hotels: [aHotel] }), async () => ({ hotels: [bHotel] })))
      .resolves.toMatchObject({ supplier: 'Supplier B', hotel: { price: 90 } });
  });
  it('breaks equal prices in favor of Supplier A', async () => {
    await expect(execute(async () => ({ hotels: [aHotel] }), async () => ({ hotels: [{ ...bHotel, price: 100 }] })))
      .resolves.toMatchObject({ supplier: 'Supplier A' });
  });
  it('returns B when A fails', async () => {
    await expect(execute(async () => { throw new Error('offline'); }, async () => ({ hotels: [bHotel] })))
      .resolves.toMatchObject({ supplier: 'Supplier B' });
  });
  it('errors when both suppliers fail', async () => {
    await expect(execute(async () => { throw new Error('offline'); }, async () => { throw new Error('offline'); }))
      .resolves.toMatchObject({ code: 'SUPPLIERS_UNAVAILABLE', error: 'Hotel suppliers are temporarily unavailable. Please try again.' });
  });
  it('uses available results when one supplier is empty', async () => {
    await expect(execute(async () => ({ hotels: [] }), async () => ({ hotels: [bHotel] })))
      .resolves.toMatchObject({ supplier: 'Supplier B' });
  });
  it('reports no hotels when both responses are empty', async () => {
    await expect(execute(async () => ({ hotels: [] }), async () => ({ hotels: [] })))
      .resolves.toMatchObject({ code: 'NO_HOTELS', error: 'No hotels found' });
  });
  it('returns a result when a supplier exceeds its activity timeout', async () => {
    await expect(execute(async () => new Promise<SupplierResponse>((resolve, reject) => {
      const signal = require('@temporalio/activity').Context.current().cancellationSignal as AbortSignal;
      const timer = setTimeout(() => resolve({ hotels: [aHotel] }), 8000);
      signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('activity timed out')); }, { once: true });
    }),
      async () => ({ hotels: [bHotel] }))).resolves.toMatchObject({ supplier: 'Supplier B' });
  });
  it('retries transient failures and succeeds on the third attempt', async () => {
    let attempts = 0;
    await expect(execute(async () => { if (++attempts < 3) throw new Error('temporary'); return { hotels: [aHotel] }; },
      async () => ({ hotels: [] }))).resolves.toMatchObject({ supplier: 'Supplier A' });
    expect(attempts).toBe(3);
  });
  it('cancels the workflow and in-flight activities', async () => {
    let markStarted!: () => void;
    const started = new Promise<void>((resolve) => { markStarted = resolve; });
    const worker = await Worker.create({
      connection: env.nativeConnection, taskQueue: 'test-cancel', workflowsPath: require.resolve('./workflows'),
      activities: {
        supplierAActivity: async () => new Promise<SupplierResponse>((_resolve, reject) => {
          markStarted();
          const timer = setTimeout(() => reject(new Error('still running')), 10000);
          const activity = require('@temporalio/activity');
          const signal = activity.Context.current().cancellationSignal as AbortSignal;
          const cancelled = activity.cancelled() as Promise<never>;
          const onCancel = () => {
            clearTimeout(timer);
            void cancelled.catch(reject);
          };
          if (signal.aborted) onCancel();
          else signal.addEventListener('abort', onCancel, { once: true });
        }),
        supplierBActivity: async () => new Promise<SupplierResponse>((_resolve, reject) => {
          const activity = require('@temporalio/activity');
          const signal = activity.Context.current().cancellationSignal as AbortSignal;
          const cancelled = activity.cancelled() as Promise<never>;
          if (signal.aborted) void cancelled.catch(reject);
          else signal.addEventListener('abort', () => { void cancelled.catch(reject); }, { once: true });
        }),
      },
    });
    await worker.runUntil(async () => {
      const handle = await env.client.workflow.start(searchHotels, { taskQueue: 'test-cancel', workflowId: 'cancel-test', args: [input] });
      await started;
      await handle.cancel();
      await expect(handle.result()).rejects.toThrow();
    });
  });
});
