import { createNeon } from '@neon/ai-sdk-provider';
import { streamText } from 'ai';

// getToken runs before each request. Return a current JWT from it.
const neon = createNeon({
  baseURL: process.env.PROXY_URL,
  getToken: async () => process.env.SESSION_JWT,
});

const result = streamText({
  model: neon('claude-haiku-5-5'),
  prompt: 'Name one Postgres extension in a sentence.',
});
for await (const text of result.textStream) process.stdout.write(text);
console.log();
