import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { providerDetectClaudeAccount, providerDetectClaudeSignIn, providerDetectCodexSignIn } from '../../types/provider-detect.types';
import { PROVIDER_DETECT } from './provider-detect.constants';
import type * as ContractsTypes from '@miolo/contracts';

export async function providerQueryDetect(): Promise<ContractsTypes.ProviderDetected[]> {
  const providerDetectRead = async (path: string) => readFile(path, 'utf8').catch(() => null);

  const providerDetectKeychain = async (service: string) => {
    if (process.platform !== 'darwin') {
      return null;
    }

    try {
      const { stdout } = await promisify(execFile)(PROVIDER_DETECT.keychain, ['find-generic-password', '-w', '-s', service], { timeout: PROVIDER_DETECT.keychainTimeoutMs });
      const text = stdout.trim();

      return /^(?:[0-9a-f]{2})+$/iu.test(text) ? Buffer.from(text, 'hex').toString('utf8') : text;
    } catch {
      return null;
    }
  };

  const providerDetectClaude = async (): Promise<ContractsTypes.ProviderDetected | null> => {
    const customDir = process.env.CLAUDE_CONFIG_DIR;
    const configDir = customDir ?? join(homedir(), '.claude');
    const suffix = customDir ? `-${createHash('sha256').update(customDir).digest('hex').slice(0, 8)}` : '';
    const stored = await providerDetectKeychain(`${PROVIDER_DETECT.keychainService}${suffix}`) ?? await providerDetectRead(join(configDir, PROVIDER_DETECT.claudeFile));
    const signIn = providerDetectClaudeSignIn.safeParse(stored ?? '');

    if (!signIn.success || (signIn.data.expiresAt !== null && signIn.data.expiresAt < Date.now())) {
      return null;
    }

    const email = providerDetectClaudeAccount.parse(await providerDetectRead(join(customDir ?? homedir(), PROVIDER_DETECT.claudeAccountFile)) ?? '');

    return { provider: PROVIDER_DETECT.claudeProvider, email, plan: signIn.data.plan };
  };

  const providerDetectCodex = async (): Promise<ContractsTypes.ProviderDetected | null> => {
    const codexDir = process.env.CODEX_HOME ?? join(homedir(), '.codex');
    const signIn = providerDetectCodexSignIn.safeParse(await providerDetectRead(join(codexDir, PROVIDER_DETECT.codexFile)) ?? '');

    return signIn.success ? { provider: PROVIDER_DETECT.codexProvider, ...signIn.data } : null;
  };

  const found = await Promise.all([
    providerDetectClaude(),
    providerDetectCodex(),
  ]);

  return found.flatMap((detected) => (detected ? [detected] : []));
}
