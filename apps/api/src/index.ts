import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { streamText, generateText, Output, convertToModelMessages, stepCountIs } from 'ai';
import { chatTools } from './tools.js';
import { google } from '@ai-sdk/google';
import { db } from './db/index.js';
import { chats, messages as messagesTable } from './db/schema.js';
import { asc, desc, eq } from 'drizzle-orm';
import { taskExtractionSchema } from '@repo/shared';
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
    messages: await convertToModelMessages(messages),
    tools: chatTools,
    // Allow the model to execute a tool and then generate a final text response (multi-step loop)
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

serve({ fetch: app.fetch, port: 3000 }, (info) => {
  console.log(`API running on http://localhost:${info.port}`);
});
