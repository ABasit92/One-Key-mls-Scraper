import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

const envSchema = z.object({
  HEADLESS: z.enum(['true', 'false', 'new']).default('true'),
  TIMEOUT: z.coerce.number().int().nonnegative().default(30000),
  USER_AGENT: z.string().optional(),
  PROXY: z.string().url().optional(),
  OUTPUT_DIR: z.string().default('./src/output'),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Invalid environment variables:', _env.error.format());
  process.exit(1);
}

export const env = _env.data;
