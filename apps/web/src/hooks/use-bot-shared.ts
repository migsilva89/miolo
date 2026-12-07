import { useEffect, useRef, useState } from 'react';
import { rpc } from '../services/rpc/rpc.client';
import { settingsFailure } from '../types/settings.types';
import type { BotMcpCatalog, BotMcpShared, BotSkill } from '@miolo/contracts';

const BOT_SHARED_REFRESH_MS = 3_000;

const BOT_SHARED_SIGN_IN_POLL_MS = 1_000;

const BOT_SHARED_TOOLS_SHOWN = 5;

export function useBotShared(instanceId: string, botId: string | null) {
  const [skills, setSkills] = useState<BotSkill[] | null>(null);
  const [servers, setServers] = useState<BotMcpShared | null>(null);
  const [catalog, setCatalog] = useState<BotMcpCatalog | null>(null);
  const [signingIn, setSigningIn] = useState<string | null>(null);
  const [code, setCode] = useState<{ userCode: string; verificationUri: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const offered = useRef<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void Promise.all([
      rpc.bots.skills(),
      rpc.bots.mcp.shared(),
    ]).then(([foundSkills, foundServers]) => {
      if (!active) {
        return;
      }

      setSkills(foundSkills);
      setServers(foundServers);
    }, () => {
      if (active) {
        setFailure('Could not read the shared skills and servers.');
      }
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!botId) {
      return;
    }

    let active = true;

    const botSharedRefresh = () => void rpc.bots.mcp.catalog({ instanceId, botId }).then((found) => {
      if (active) {
        setCatalog(found);
      }
    }, () => undefined);

    botSharedRefresh();
    const timer = setInterval(botSharedRefresh, BOT_SHARED_REFRESH_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [instanceId, botId]);

  useEffect(() => {
    if (!botId || !signingIn) {
      return;
    }

    let active = true;

    const timer = setInterval(() => {
      void rpc.bots.mcp.authStatus({
        instanceId,
        botId,
        name: signingIn,
      }).then((result) => {
        if (!active) {
          return;
        }

        if (result.status === 'pending') {
          const { userCode, verificationUri } = result;

          if (userCode && verificationUri) {
            if (offered.current !== userCode) {
              offered.current = userCode;
              void navigator.clipboard.writeText(userCode).then(() => setCopied(userCode), () => undefined);
            }

            setCode((current) => (current?.userCode === userCode ? current : { userCode, verificationUri }));
          }

          return;
        }

        setSigningIn(null);
        setCode(null);
        setFailure(result.status === 'failed' ? result.reason ?? `Could not sign in to ${signingIn}.` : null);
      }, () => {
        if (!active) {
          return;
        }

        setSigningIn(null);
        setCode(null);
        setFailure(`Could not sign in to ${signingIn}.`);
      });
    }, BOT_SHARED_SIGN_IN_POLL_MS);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [instanceId, botId, signingIn]);

  const signIn = (name: string) => {
    if (!botId) {
      return;
    }

    setSigningIn(name);
    setCode(null);
    setFailure(null);
    void rpc.bots.mcp.signIn({
      instanceId,
      botId,
      name,
    }).catch(() => {
      setSigningIn(null);
      setFailure(`Could not sign in to ${name}.`);
    });
  };

  const copyCode = () => {
    if (code) {
      void navigator.clipboard.writeText(code.userCode).then(() => setCopied(code.userCode), () => undefined);
    }
  };

  const cancelSignIn = () => {
    if (!botId || !signingIn) {
      return;
    }

    void rpc.bots.mcp.signInCancel({
      instanceId,
      botId,
      name: signingIn,
    }).catch(() => undefined);
    setSigningIn(null);
    setCode(null);
  };

  const add = async (server: { name: string; address: string; isForAll: boolean }): Promise<string | null> => {
    if (!botId) {
      return 'Save the bot first.';
    }

    try {
      await rpc.bots.mcp.add({
        instanceId,
        botId,
        ...server,
      });
      setServers(await rpc.bots.mcp.shared());

      return null;
    } catch (error) {
      const fields = settingsFailure.safeParse(error);

      return fields.success ? Object.values(fields.data.data.fields).map((field) => field.message).join(' ') : String(error);
    }
  };

  const test = async (name: string): Promise<string> => {
    if (!botId) {
      return 'Save the bot first.';
    }

    try {
      const result = await rpc.bots.mcp.test({
        instanceId,
        botId,
        name,
      });

      if (result.isOk) {
        const shown = result.tools.slice(0, BOT_SHARED_TOOLS_SHOWN).join(', ');

        return `Connected · ${result.tools.length} tools${shown ? `: ${shown}${result.tools.length > BOT_SHARED_TOOLS_SHOWN ? '…' : ''}` : ''}`;
      }

      return result.needsLogin ? 'Needs sign-in: press Sign in, then run the test once more.' : `Could not connect: ${result.reason ?? 'no reason given'}`;
    } catch (error) {
      return `Could not test: ${error instanceof Error ? error.message : String(error)}`;
    }
  };

  return {
    skills,
    servers,
    catalog,
    signingIn,
    code,
    isCodeCopied: copied !== null && copied === code?.userCode,
    failure,
    signIn,
    copyCode,
    cancelSignIn,
    add,
    test,
  };
}
