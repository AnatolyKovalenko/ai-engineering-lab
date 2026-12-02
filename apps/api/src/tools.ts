import { tool, embed } from 'ai';
import { google } from '@ai-sdk/google';
import { z } from 'zod';
import { desc, cosineDistance, gt, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { tasks, documents } from './db/schema.js';

export const chatTools = {
  // Tool 1: Create and persist a new task in PostgreSQL
  createTask: tool({
    description:
      'Create a new development task in the database when the user asks to add or track a task',
    inputSchema: z.object({
      title: z.string().describe('Short, clear task title'),
      priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
      estimatedHours: z.number().default(1).describe('Estimated hours to complete'),
    }),
    execute: async ({ title, priority, estimatedHours }) => {
      const [created] = await db
        .insert(tasks)
        .values({
          title,
          priority,
          estimatedHours: String(estimatedHours),
        })
        .returning();

      return created;
    },
  }),

  // Tool 2: Fetch existing tasks from PostgreSQL
  listTasks: tool({
    description:
      'Get the list of existing tasks from the database when the user asks to show, list, or check tasks',
    inputSchema: z.object({
      limit: z.number().min(1).max(20).default(5).describe('Maximum number of tasks to return'),
    }),
    execute: async ({ limit }) => {
      const items = await db.select().from(tasks).orderBy(desc(tasks.createdAt)).limit(limit);

      return { tasks: items };
    },
  }),

  // Tool 3: Search internal knowledge base using vector similarity (RAG)
  searchKnowledgeBase: tool({
    description:
      'Search the internal knowledge base for policies, rules, guides, or saved facts to answer user questions accurately',
    inputSchema: z.object({
      query: z
        .string()
        .describe('Search query formulated to find relevant facts in the knowledge base'),
    }),
    execute: async ({ query }) => {
      const { embedding } = await embed({
        model: google.textEmbeddingModel('gemini-embedding-001'),
        value: query,
        providerOptions: {
          google: { outputDimensionality: 768 },
        },
      });

      const similarity = sql<number>`1 - (${cosineDistance(documents.embedding, embedding)})`;

      const sources = await db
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

      return { sources };
    },
  }),
};
