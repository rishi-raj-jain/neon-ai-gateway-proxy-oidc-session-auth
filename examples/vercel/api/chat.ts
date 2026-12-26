import { createNeon } from '@neon/ai-sdk-provider';
import { getVercelOidcToken } from '@vercel/oidc';
import { streamText } from 'ai';

// getToken runs before each request, so every call sends a current token
// issued for the proxy's URL.
const neon = createNeon({
  baseURL: process.env.AI_PROXY_URL,
  getToken: () => getVercelOidcToken({ audience: process.env.AI_PROXY_URL }),
});

export async function GET(request: Request) {
  const prompt = new URL(request.url).searchParams.get('q') ?? 'Say hello in five words.';
  const result = streamText({ model: neon('claude-haiku-5-5'), prompt });
  return result.toTextStreamResponse();
}
