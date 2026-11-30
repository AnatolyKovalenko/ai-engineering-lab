import { z } from 'zod';

// Schema for extracting structured task details from unstructured text
export const taskExtractionSchema = z.object({
  title: z.string().describe('Short, actionable task title'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).describe('Task urgency level'),
  category: z.enum(['bug', 'feature', 'improvement', 'research']).describe('Type of work'),
  estimatedHours: z.number().min(0.5).max(100).describe('Realistic time estimate in hours'),
  tags: z.array(z.string()).max(5).describe('Relevant technical keywords'),
  summary: z.string().describe('One-sentence summary of what needs to be done'),
});

// Infer TypeScript type directly from the Zod schema
export type TaskExtraction = z.infer<typeof taskExtractionSchema>;
