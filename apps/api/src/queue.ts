import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { embed } from 'ai';
import { google } from '@ai-sdk/google';
import { db } from './db/index.js';
import { documents } from './db/schema.js';
import 'dotenv/config';

// BullMQ requires maxRetriesPerRequest to be null for blocking Redis commands
const connection = new Redis(process.env.REDIS_URL!, {
  maxRetriesPerRequest: null,
});

export interface IndexDocumentJob {
  title: string;
  content: string;
}

// 1. Queue instance (used by API to enqueue background indexing tasks)
export const documentQueue = new Queue<IndexDocumentJob>('document-indexing', {
  connection,
  defaultJobOptions: {
    attempts: 3, // Retry up to 3 times on transient API errors
    backoff: {
      type: 'exponential',
      delay: 2000, // Wait 2s -> 4s -> 8s between retries
    },
    removeOnComplete: 50,
    removeOnFail: 50,
  },
});

// 2. Background Worker (processes jobs from the Redis queue asynchronously)
export const documentWorker = new Worker<IndexDocumentJob>(
  'document-indexing',
  async (job) => {
    const { title, content } = job.data;
    console.log(`[Worker] Processing job ${job.id}: "${title}"`);

    const { embedding } = await embed({
      model: google.textEmbeddingModel('gemini-embedding-001'),
      value: `${title}\n\n${content}`,
      providerOptions: {
        google: { outputDimensionality: 768 },
      },
    });

    const [created] = await db
      .insert(documents)
      .values({ title, content, embedding })
      .returning({ id: documents.id, title: documents.title });

    console.log(`[Worker] Job ${job.id} completed. Saved document ID: ${created.id}`);
    return created;
  },
  { connection },
);

documentWorker.on('failed', (job, err) => {
  console.error(`[Worker] Job ${job?.id} failed:`, err.message);
});
