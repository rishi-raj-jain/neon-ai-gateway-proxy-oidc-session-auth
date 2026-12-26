import { GoogleGenAI } from '@google/genai';

const client = new GoogleGenAI({
  apiKey: process.env.SESSION_JWT,
  httpOptions: { baseUrl: `${process.env.PROXY_URL}/gemini`, apiVersion: 'v1beta' },
});

const stream = await client.models.generateContentStream({
  model: 'gemini-3-8-flash',
  contents: 'Name one Postgres extension in a sentence.',
});
for await (const chunk of stream) process.stdout.write(chunk.text ?? '');
console.log();
