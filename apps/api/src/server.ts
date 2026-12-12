import express from 'express';
import cors from 'cors';
import { Connection, Client } from '@temporalio/client';
import { z } from 'zod';
import { supplierRouter } from './suppliers';
import { searchHotels } from './workflows';

const app = express();
app.use(cors());
app.use(express.json());
app.use(supplierRouter);

const searchSchema = z.object({
  city: z.string().trim().min(1).max(100),
  checkIn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).refine((dates) => dates.checkOut > dates.checkIn, { message: 'Check-out must be after check-in', path: ['checkOut'] });

app.post('/api/search-hotels', async (req, res) => {
  const parsed = searchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid search' });

  let cancelled = false;
  let workflowHandle: Awaited<ReturnType<InstanceType<typeof Client>['workflow']['start']>> | undefined;
  const cancelWorkflow = () => {
    if (!res.writableEnded && !cancelled) {
      cancelled = true;
      void workflowHandle?.cancel().catch(() => undefined);
    }
  };
  res.once('close', cancelWorkflow);

  try {
    const connection = await Connection.connect({ address: process.env.TEMPORAL_ADDRESS ?? 'localhost:7233' });
    const client = new Client({ connection });
    const workflowId = `hotel-search-${crypto.randomUUID()}`;
    workflowHandle = await client.workflow.start(searchHotels, {
      taskQueue: 'hotel-search', workflowId, args: [parsed.data],
    });
    const result = await workflowHandle.result();
    if (!res.writableEnded) {
      if ('error' in result) res.status(result.code === 'NO_HOTELS' ? 404 : 503).json({ error: result.error });
      else res.json(result);
    }
  } catch (error) {
    if (!res.writableEnded && !cancelled) {
      const message = error instanceof Error ? error.message : 'Hotel search failed';
      res.status(message === 'No hotels found' ? 404 : 503).json({ error: message });
    }
  } finally {
    res.off('close', cancelWorkflow);
  }
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`Hotel API listening on http://localhost:${port}`));
