import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.SESSION_JWT,
  baseURL: `${process.env.PROXY_URL}/anthropic`,
});

const stream = client.messages.stream({
  model: 'claude-haiku-5-5',
  max_tokens: 200,
  messages: [{ role: 'user', content: 'Name one Postgres extension in a sentence.' }],
});
stream.on('text', (text) => process.stdout.write(text));
await stream.finalMessage();
console.log();
