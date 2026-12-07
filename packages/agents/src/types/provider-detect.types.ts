import { z } from 'zod';

const providerDetectTitle = z.string().nullable().catch(null).transform((plan) => (plan ? `${plan.charAt(0).toUpperCase()}${plan.slice(1)}` : null));

const providerDetectJson = z.string().transform((text, context) => {
  try {
    return JSON.parse(text);
  } catch {
    context.addIssue({ code: 'custom', message: 'The file is not JSON' });

    return z.NEVER;
  }
});

export const providerDetectClaudeSignIn = providerDetectJson.pipe(z.object({
  claudeAiOauth: z.object({
    refreshToken: z.string().min(1),
    refreshTokenExpiresAt: z.number().nullable().catch(null).optional(),
    subscriptionType: providerDetectTitle.optional(),
  }),
})).transform(({ claudeAiOauth }) => ({
  expiresAt: claudeAiOauth.refreshTokenExpiresAt ?? null,
  plan: claudeAiOauth.subscriptionType ?? null,
}));

export const providerDetectClaudeAccount = providerDetectJson.pipe(z.object({
  oauthAccount: z.object({ emailAddress: z.string().nullable().catch(null) }).nullable().catch(null).optional(),
})).transform(({ oauthAccount }) => oauthAccount?.emailAddress ?? null).catch(null);

export const providerDetectCodexSignIn = providerDetectJson.pipe(z.object({
  tokens: z.object({ id_token: z.string(), refresh_token: z.string().min(1) }),
})).transform(({ tokens }, context) => {
  try {
    return JSON.parse(Buffer.from(tokens.id_token.split('.')[1] ?? '', 'base64url').toString('utf8'));
  } catch {
    context.addIssue({ code: 'custom', message: 'The sign-in has no readable claims' });

    return z.NEVER;
  }
}).pipe(z.object({
  email: z.string().nullable().catch(null).optional(),
  'https://api.openai.com/auth': z.object({ chatgpt_plan_type: providerDetectTitle.optional() }).catch({}).optional(),
})).transform((claims) => ({
  email: claims.email ?? null,
  plan: claims['https://api.openai.com/auth']?.chatgpt_plan_type ?? null,
}));
