import { serve } from '@hono/node-server';
import { google } from '@ai-sdk/google';
import { taskExtractionSchema } from '@repo/shared';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { streamText, generateText, Output, convertToModelMessages, stepCountIs, embed } from 'ai';
import { chats, messages as messagesTable, documents } from './db/schema.js';
import { db } from './db/index.js';
import { chatTools } from './tools.js';
import { documentQueue } from './queue.js';
import { asc, desc, eq, cosineDistance, gt, sql } from 'drizzle-orm';
import 'dotenv/config';

const app = new Hono();

app.use('/*', cors());

// Fetch the most recent chat or create a default one if none exists
async function getOrCreateDefaultChat() {
  const existing = await db.select().from(chats).orderBy(desc(chats.createdAt)).limit(1);
  if (existing.length > 0) return existing[0];

  const [created] = await db.insert(chats).values({ title: 'Main chat' }).returning();
  return created;
}

// Load chat history on initial page load
app.get('/api/chat', async (c) => {
  const chat = await getOrCreateDefaultChat();
  const history = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.chatId, chat.id))
    .orderBy(asc(messagesTable.createdAt));

  return c.json({ chatId: chat.id, messages: history });
});

// Stream AI response and persist messages to PostgreSQL
app.post('/api/chat', async (c) => {
  const { messages } = await c.req.json();
  const chat = await getOrCreateDefaultChat();

  // Persist the latest user message before starting the stream
  const lastUserMessage = messages[messages.length - 1];
  if (lastUserMessage?.role === 'user') {
    await db.insert(messagesTable).values({
      chatId: chat.id,
      role: 'user',
      parts: lastUserMessage.parts,
    });
  }
  const result = streamText({
    model: google('gemini-3.5-flash-lite'),
    system:
      'You are a helpful AI assistant with access to a task database and an internal knowledge base. ' +
      'When the user asks questions about rules, policies, documentation, or saved notes, ALWAYS call searchKnowledgeBase first. ' +
      'Base your answer strictly on the retrieved sources. If no relevant sources are found, honestly say you do not have that information in the knowledge base.',
    messages: await convertToModelMessages(messages),
    tools: chatTools,
    stopWhen: stepCountIs(5),
    async onFinish({ text }) {
      if (text) {
        await db.insert(messagesTable).values({
          chatId: chat.id,
          role: 'assistant',
          parts: [{ type: 'text', text }],
        });
      }
    },
  });

  return result.toUIMessageStreamResponse();
});

app.post('/api/extract', async (c) => {
  const { text } = await c.req.json();

  const { output } = await generateText({
    model: google('gemini-3.5-flash-lite'),
    output: Output.object({
      schema: taskExtractionSchema,
    }),
    prompt: `Extract structured task details from the following text:\n\n${text}`,
  });

  return c.json(output);
});

// Delete all chats and cascade-delete associated messages
app.delete('/api/chat', async (c) => {
  await db.delete(chats);
  return c.json({ success: true });
});

// Save a document and generate its 768-dimensional vector embedding
app.post('/api/documents', async (c) => {
  const { title, content } = await c.req.json();

  const job = await documentQueue.add('index-doc', { title, content });

  return c.json({ jobId: job.id, status: 'queued' }, 202);
});

// Check background job status by ID
app.get('/api/jobs/:id', async (c) => {
  const jobId = c.req.param('id');
  const job = await documentQueue.getJob(jobId);

  if (!job) {
    return c.json({ error: 'Job not found' }, 404);
  }

  const state = await job.getState(); // 'waiting' | 'active' | 'completed' | 'failed'
  return c.json({
    jobId: job.id,
    state,
    result: job.returnvalue,
  });
});

// Semantic vector search using cosine similarity
app.post('/api/search', async (c) => {
  const { query } = await c.req.json();

  const { embedding } = await embed({
    model: google.textEmbeddingModel('gemini-embedding-001'),
    value: query,
    providerOptions: {
      google: { outputDimensionality: 768 },
    },
  });

  // Convert cosine distance (0..2) into similarity score (closer to 1 = more relevant)
  const similarity = sql<number>`1 - (${cosineDistance(documents.embedding, embedding)})`;

  const results = await db
    .select({
      id: documents.id,
      title: documents.title,
      content: documents.content,
      similarity,
    })
    .from(documents)
    .where(gt(similarity, 0.62)) // Stricter relevance threshold to filter out noise
    .orderBy(desc(similarity))
    .limit(3);

  return c.json({ results });
});

serve({ fetch: app.fetch, port: 3000 }, (info) => {
  console.log(`API running on http://localhost:${info.port}`);
});
