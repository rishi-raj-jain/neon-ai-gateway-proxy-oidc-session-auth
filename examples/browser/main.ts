import { createNeon } from '@neon/ai-sdk-provider';
import { createAuthClient } from '@neon/auth';
import { BetterAuthVanillaAdapter } from '@neon/auth/vanilla/adapters';
import { streamText } from 'ai';

const auth = createAuthClient(import.meta.env.VITE_NEON_AUTH_URL, {
  adapter: BetterAuthVanillaAdapter({ fetchOptions: { credentials: 'include' } }),
});

// getToken runs before each model request. getSession() returns the session's
// current JWT in data.session.token.
const neon = createNeon({
  baseURL: import.meta.env.VITE_PROXY_URL,
  getToken: async () => {
    const { data } = await auth.getSession();
    if (!data) throw new Error('Sign in first');
    return data.session.token;
  },
});

const status = document.querySelector('#status')!;
const reply = document.querySelector('#reply')!;

document.querySelector<HTMLFormElement>('#sign-in')!.onsubmit = async (event) => {
  event.preventDefault();
  const form = new FormData(event.target as HTMLFormElement);
  const { data, error } = await auth.signIn.email({
    email: String(form.get('email')),
    password: String(form.get('password')),
  });
  status.textContent = error ? error.message : `Signed in as ${data.user.email}`;
};

document.querySelector<HTMLFormElement>('#ask')!.onsubmit = async (event) => {
  event.preventDefault();
  const prompt = String(new FormData(event.target as HTMLFormElement).get('prompt'));
  reply.textContent = '';
  const result = streamText({
    model: neon('claude-haiku-5-5'),
    prompt,
    onError: ({ error }) => (reply.textContent = String(error)),
  });
  for await (const text of result.textStream) reply.textContent += text;
};
