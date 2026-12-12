import { NativeConnection, Worker } from '@temporalio/worker';
import * as activities from './activities';

async function run() {
  const address = process.env.TEMPORAL_ADDRESS ?? 'localhost:7233';
  const connection = await NativeConnection.connect({ address });
  const worker = await Worker.create({
    connection,
    namespace: process.env.TEMPORAL_NAMESPACE ?? 'default',
    taskQueue: 'hotel-search',
    workflowsPath: require.resolve('./workflows'),
    activities,
  });
  console.log(`Temporal worker polling hotel-search at ${address}`);
  await worker.run();
}

run().catch((error) => { console.error(error); process.exit(1); });
