import OpenAI from 'openai';

const client = new OpenAI({
  apiKey: process.env.SESSION_JWT,
  baseURL: `${process.env.PROXY_URL}/v1`,
});

const stream = await client.chat.completions.create({
  model: 'gpt-5-4-mini',
  messages: [{ role: 'user', content: 'Name one Postgres extension in a sentence.' }],
  stream: true,
});
for await (const chunk of stream) process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
console.log();
