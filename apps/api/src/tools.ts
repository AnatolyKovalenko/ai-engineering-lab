import { tool } from 'ai';
import { z } from 'zod';
import { desc } from 'drizzle-orm';
import { db } from './db/index.js';
import { tasks } from './db/schema.js';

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
};
