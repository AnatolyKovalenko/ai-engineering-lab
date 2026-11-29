import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { streamText, convertToModelMessages } from 'ai';
import { google } from '@ai-sdk/google';
import 'dotenv/config';

const app = new Hono();

app.use('/*', cors());

app.post('/api/chat', async (c) => {
  const { messages } = await c.req.json();

  const result = streamText({
    model: google('gemini-3.5-flash-lite'),
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
});

serve({ fetch: app.fetch, port: 3000 }, (info) => {
  console.log(`API running on http://localhost:${info.port}`);
});
