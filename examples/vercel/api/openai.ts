import { getVercelOidcToken } from '@vercel/oidc';
import OpenAI from 'openai';

export async function GET(request: Request) {
  const prompt = new URL(request.url).searchParams.get('q') ?? 'Say hello in five words.';
  // Get the token inside the handler, on each request.
  const client = new OpenAI({
    apiKey: await getVercelOidcToken({ audience: process.env.AI_PROXY_URL }),
    baseURL: `${process.env.AI_PROXY_URL}/v1`,
  });
  const completion = await client.chat.completions.create({
    model: 'gpt-5-4-mini',
    messages: [{ role: 'user', content: prompt }],
  });
  return Response.json({ text: completion.choices[0].message.content });
}
