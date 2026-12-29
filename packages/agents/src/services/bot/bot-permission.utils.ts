import { awaitWithContext, BACKGROUND_CONTEXT } from '@earendil-works/chord/context';
import { defineExtension, hook, ToolTask } from '@earendil-works/pi-durable';
import { match, P } from 'ts-pattern';
import { botManageActivityArgs } from '../../types/bot-manage.types';
import { botCommandArgs, botMadeId, botModuleArgs, botToolArgs, botToolPath } from '../../types/bot.types';
import { routineToolAsker, routineToolCreate, routineToolProposed } from '../../types/routine-tool.types';
import { spaceManageAdd, spaceManageArgs } from '../../types/space-manage.types';
import { ATTACHMENT_ENTRY } from '../attachment/attachment.constants';
import { BACKGROUND_TOOL } from '../background/background.constants';
import { collaborationQueryInput } from '../collaboration/collaboration-query.input';
import { JUDGE, JUDGE_ALLOWED, judgeDocument } from '../judge/judge.constants';
import { ROUTINE, ROUTINE_PROPOSED } from '../routine/routine.constants';
import { botBashKind } from './bot-bash.utils';
import { botGuardProtected, botGuardShell } from './bot-guard.utils';
import { botQuestionChat, botQuestionHide, botQuestionShow } from './bot-question.utils';
import { botToolKey } from './bot-tool.utils';
import { BOT_ACTIVITY_TOOLS, BOT_ALWAYS_GROUPS, BOT_APPROVAL, BOT_APPROVAL_TIMEOUT_MS, BOT_ASK_EVEN_BYPASS, BOT_MOCK_FIRST, BOT_MOCK_GATED, BOT_MOCK_QUESTION, BOT_MOCK_REFUSED, BOT_MOCK_TOOL, BOT_MODULE_BUILD_TOOLS, BOT_MODULE_STARTS, BOT_PERMISSION_DENIED, BOT_PERMISSION_TOOLS, BOT_SHELL_TOOL, BOT_TERMINAL_TOOL } from './bot.constants';
import type { BotManageActivityOutcome } from '../../types/bot-manage.types';
import type * as BotTypes from '../../types/bot.types';
import type { Context } from '@earendil-works/chord/context';
import type { Message } from '@earendil-works/pi-ai';
import type { HookApi, TaskId } from '@earendil-works/pi-durable';

function botPermissionAlways(target: BotTypes.BotTarget, name: string): boolean {
  const group = BOT_ALWAYS_GROUPS.find((tools) => tools.includes(name)) ?? [name];

  return group.some((tool) => target.alwaysAllow.includes(tool));
}

function botPermissionDecide(target: BotTypes.BotTarget, call: BotTypes.BotToolCall, hasAskRules = false): BotTypes.BotDecision {
  return match({
    permission: target.permission,
    isReadOnly: call.isReadOnly,
    isOwn: call.isOwn,
    isAlwaysAsk: call.isAlwaysAsk,
    isSystem: call.isSystem,
    isAskEvenBypass: call.isAskEvenBypass,
    approved: call.approved,
    isAlways: botPermissionAlways(target, call.name),
    hasAskRules,
  })
    .with({ isReadOnly: true }, () => 'allow' as const)
    .with({ permission: 'read-only' }, () => 'deny' as const)
    .with({ isSystem: true, approved: true }, () => 'allow' as const)
    .with({ isSystem: true }, () => 'ask' as const)
    .with({ isAskEvenBypass: true, approved: true }, () => 'allow' as const)
    .with({ isAskEvenBypass: true }, () => 'ask' as const)
    .with({ permission: 'bypass' }, () => 'allow' as const)
    .with({ isAlwaysAsk: true, approved: true }, () => 'allow' as const)
    .with({ isAlwaysAsk: true }, () => 'ask' as const)
    .with({ permission: 'full' }, () => 'allow' as const)
    .with({ isOwn: true }, () => 'allow' as const)
    .with({ approved: true }, () => 'allow' as const)
    .with({
      isAlways: true,
      permission: 'auto',
      hasAskRules: true,
    }, () => 'judge-rules' as const)
    .with({ isAlways: true }, () => 'allow' as const)
    .with({ permission: 'auto' }, () => 'judge' as const)
    .otherwise(() => 'ask' as const);
}

function botPermissionBuilding(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, name: string, args: BotTypes.BotToolArgs) {
  const building = match(name)
    .when((tool) => BOT_MODULE_BUILD_TOOLS.includes(tool), () => botModuleArgs.parse(args).id)
    .with('space_add', () => spaceManageAdd.partial().catch({}).parse(args).module ?? '')
    .otherwise(() => '');

  const built = deps.building.get(botToolKey(target)) ?? new Set<string>();
  const spaces = deps.buildingSpaces.get(botToolKey(target)) ?? new Set<string>();

  return {
    building,
    built,
    isBuiltSpace: name === 'space_update' && spaces.has(spaceManageArgs.parse(args).spaceId ?? ''),
  };
}

async function botPermissionProposal(api: HookApi, context: Context) {
  const input = await collaborationQueryInput(async (cursor) => api.entries({ order: 'descending' }, 50, cursor, context));

  return input?.kind === ROUTINE.proposal ? routineToolAsker.safeParse(input.data).data : undefined;
}

function botPermissionText(message: Message): string {
  return match(message.content)
    .with(P.string, (text) => text)
    .otherwise((blocks) => blocks.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join(''));
}

async function botPermissionAuto(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  { api, context, harness, callId }: BotTypes.BotJudgeParams,
  call: BotTypes.BotToolCall,
) {
  const decided = botPermissionDecide(target, call, deps.judge.queries.hasAskRules(target.judgeRules));

  if (decided !== 'judge' && decided !== 'judge-rules') {
    return decided;
  }

  const page = await api.entries({ order: 'descending' }, 50, undefined, context);

  const asked = page.items
    .filter((entry) => entry.kind === 'pi.user' || entry.kind === ATTACHMENT_ENTRY || entry.kind === ROUTINE.message)
    .flatMap((entry) => (entry.model ?? []).flatMap((message) => (message.role === 'user' ? [botPermissionText(message)] : [])))
    .filter((text) => text.trim() !== '')
    .slice(0, JUDGE.recentMessages)
    .reverse();

  const started = Date.now();

  const verdict = await deps.judge.queries.call({
    bot: target.name,
    instructions: target.instructions,
    asked,
    tool: call.name,
    arguments: call.arguments,
    rules: target.judgeRules,
  });

  if (verdict === null) {
    return 'ask' as const;
  }

  const { safe: score, askFirst, isCut } = verdict;
  const isFree = !isCut && askFirst !== null && askFirst <= JUDGE.askThreshold;

  if (decided === 'judge-rules' && isFree) {
    return 'allow' as const;
  }

  const isAllowed = isFree && score !== null && score >= JUDGE.threshold;

  await harness.commit(async (tx) => {
    const doc = await tx.doc(judgeDocument, api.conversationId);

    doc.judged[callId] = { probability: score, askFirst, ms: Date.now() - started, isAllowed };
  }, context);

  if (!isAllowed) {
    return 'ask' as const;
  }

  deps.manage.log({
    bot: { instanceId: target.instanceId, botId: target.botId, name: target.name },
    tool: call.name,
    summary: `Jev ${Math.round(score * 100)}% · ${JSON.stringify(call.arguments).slice(0, JUDGE.loggedChars)}`,
    outcome: JUDGE_ALLOWED,
  });

  return 'allow' as const;
}

function botPermissionProposalQuestion(from: string, name: string, args: BotTypes.BotToolArgs): string {
  const routine = routineToolCreate.partial().safeParse(args).data;

  const when = match(routine?.schedule)
    .with({ kind: 'once' }, (schedule) => `once, at ${new Date(schedule.runAt).toLocaleString()}`)
    .with({ kind: 'interval' }, (schedule) => `every ${schedule.minutes} minutes`)
    .with({ kind: 'cron' }, (schedule) => `on the schedule "${schedule.expression}" (${schedule.timezone})`)
    .otherwise(() => '');

  return match(name)
    .with('bot_routine_create', () => `${from} proposes the routine "${routine?.name ?? ''}"${when ? `, ${when}` : ''}. It will do: ${routine?.prompt ?? ''} Create it?`)
    .with('bot_routine_remove', () => `${from} proposes removing the routine ${JSON.stringify(args.routineId ?? null)}. Remove it?`)
    .otherwise(() => `${from} proposes changing the routine ${JSON.stringify(args.routineId ?? null)}: ${JSON.stringify(args)}. Apply it?`);
}

function botPermissionLog(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  name: string,
  args: BotTypes.BotToolArgs,
  outcome: BotManageActivityOutcome,
) {
  if (!BOT_ACTIVITY_TOOLS.has(name)) {
    return;
  }

  const summary = Object.entries(botManageActivityArgs.parse(args))
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join(', ');

  deps.manage.log({
    bot: { instanceId: target.instanceId, botId: target.botId, name: target.name },
    tool: name,
    summary,
    outcome,
  });
}

function botPermissionAsking(deps: BotTypes.BotServiceDeps, target: BotTypes.BotTarget, harness: BotTypes.BotApprovalRequest['harness'], question: BotTypes.BotApprovalShown) {
  botQuestionShow(deps, target, {
    question: {
      id: Number(question.id),
      text: question.question,
      secret: null,
      kind: 'approval',
      choices: [],
      isMultiSelect: false,
      canAlways: question.canAlways,
    },
    conversationId: question.conversationId,
    cancel: async () => {
      await harness.commit(async (tx) => {
        // SAFETY: approval ids are the task ids of the bot's own pending tool calls; this one was shown above.
        const doc = await tx.doc(BOT_APPROVAL, Number(question.id) as TaskId);

        if (doc.approval?.status === 'pending') {
          doc.approval = { ...doc.approval, status: 'denied', answeredAt: Date.now() };
        }
      }, BACKGROUND_CONTEXT);
    },
  });
}

async function botPermissionRequest(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  { harness, call, question, taskId, conversationId, context }: BotTypes.BotApprovalRequest,
): Promise<boolean> {
  const input = JSON.stringify(call.arguments);

  const approval = await harness.commit(async (tx) => {
    const doc = await tx.doc(BOT_APPROVAL, taskId);

    doc.approval ??= {
      id: String(taskId),
      botId: target.botId,
      toolName: call.name,
      arguments: call.arguments,
      question,
      createdAt: Date.now(),
      expiresAt: Date.now() + BOT_APPROVAL_TIMEOUT_MS,
      status: 'pending',
      answeredAt: null,
    };

    return {
      id: doc.approval.id,
      toolName: doc.approval.toolName,
      input: JSON.stringify(doc.approval.arguments),
      question: doc.approval.question,
      expiresAt: doc.approval.expiresAt,
      chat: await botQuestionChat(tx, conversationId),
    };
  }, context);

  if (approval.toolName !== call.name || approval.input !== input) {
    return false;
  }

  const watch = await harness.watchDoc(BOT_APPROVAL, taskId, context);
  let timer: ReturnType<typeof setTimeout> | undefined;

  botPermissionAsking(deps, target, harness, {
    id: approval.id,
    question: approval.question,
    canAlways: !call.isAlwaysAsk && !call.isSystem && !call.isAskEvenBypass && !botPermissionAlways(target, call.name),
    conversationId: approval.chat,
  });

  try {
    const changed = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), Math.max(0, approval.expiresAt - Date.now()));
      watch?.start(async (change) => {
        if (change.kind !== 'value' || change.value.approval?.status !== 'pending') {
          resolve(undefined);
        }
      });
    });

    if (watch?.value.approval?.status === 'pending') {
      await awaitWithContext(changed, context);
    }

    return await harness.commit(async (tx) => {
      const doc = await tx.doc(BOT_APPROVAL, taskId);

      return match(doc.approval)
        .with({ status: 'pending' }, (pending) => {
          doc.approval = { ...pending, status: 'expired', answeredAt: Date.now() };

          return false;
        })
        .with({ status: 'allowed' }, () => true)
        .otherwise(() => false);
    }, context);
  } finally {
    clearTimeout(timer);
    await watch?.stop();
    botQuestionHide(deps, target, Number(approval.id));
  }
}

function botPermissionGuardQuestion(target: BotTypes.BotTarget, name: string, path: string, args: BotTypes.BotToolArgs): string {
  const what = name === 'write' || name === 'edit' ? `change ${path}` : `run a command that touches ${path}`;

  return `${target.name} wants to ${what}, inside Miolo's own data folder (Miolo's settings, other bots or spaces it does not work in). Allow it this once? ${JSON.stringify(args)}`;
}

export function botPermissionExtension(
  deps: BotTypes.BotServiceDeps,
  target: BotTypes.BotTarget,
  { harness, readOnly, own, alwaysAsk, questions }: BotTypes.BotPermissionParams,
) {
  return defineExtension({
    name: BOT_PERMISSION_TOOLS,
    hooks: [hook(ToolTask, {
      beforeTool: async (call, api, context) => {
        const args = botToolArgs.catch({}).parse(call.arguments);
        const isShell = call.name === BOT_SHELL_TOOL || call.name === BACKGROUND_TOOL;
        const bash = isShell ? botBashKind({ command: botCommandArgs.parse(args).command, botDir: target.dir }) : null;
        const { building, built, isBuiltSpace } = botPermissionBuilding(deps, target, call.name, args);
        const mockKey = `${botToolKey(target)}/${api.conversationId}`;

        const isGated = target.buildsModules === 'all' && BOT_MOCK_GATED.has(call.name) && deps.mocked.get(mockKey) !== 'approved';

        if (isGated && deps.mocked.get(mockKey) !== 'shown') {
          return { block: BOT_MOCK_FIRST };
        }

        const isMockApproved = isGated && await botPermissionRequest(deps, target, {
          harness: harness(),
          call: {
            name: call.name,
            arguments: args,
            isReadOnly: false,
            isOwn: false,
            isAlwaysAsk: true,
            isAskEvenBypass: false,
            isSystem: false,
            approved: false,
          },
          question: BOT_MOCK_QUESTION,
          taskId: api.taskId,
          conversationId: api.conversationId,
          context,
        });

        if (isGated && !isMockApproved) {
          return { block: BOT_MOCK_REFUSED };
        }

        if (isMockApproved) {
          deps.mocked.set(mockKey, 'approved');
        }

        const proposal = ROUTINE_PROPOSED.has(call.name) ? await botPermissionProposal(api, context) : undefined;

        const guarded = match(call.name)
          .with('write', 'edit', () => botGuardProtected(target, botToolPath.parse(args).path))
          .with(BOT_SHELL_TOOL, BACKGROUND_TOOL, () => (bash === 'read' ? null : botGuardShell(target, botCommandArgs.parse(args).command)))
          .otherwise(() => null);

        const input: BotTypes.BotToolCall = {
          name: call.name,
          arguments: args,
          isReadOnly: readOnly.has(call.name) || bash === 'read',
          isOwn: own.has(call.name) && !proposal,
          isAlwaysAsk: alwaysAsk.has(call.name) || bash === 'risky' || bash === 'system' || proposal !== undefined,
          isAskEvenBypass: BOT_ASK_EVEN_BYPASS.has(call.name) || proposal !== undefined || guarded !== null,
          isSystem: bash === 'system' || call.name === BOT_TERMINAL_TOOL,
          approved: isMockApproved || isBuiltSpace || (building !== '' && built.has(building)),
        };

        const allowed = await match(await botPermissionAuto(deps, target, {
          api,
          context,
          harness: harness(),
          callId: call.id,
        }, input))
          .with('allow', () => true)
          .with('deny', () => false)
          .with('ask', async () => {
            const question = await match({ proposal, guarded })
              .with({ proposal: P.nonNullable }, ({ proposal: proposed }) => botPermissionProposalQuestion(proposed.from, call.name, args))
              .with({ guarded: P.string }, ({ guarded: path }) => botPermissionGuardQuestion(target, call.name, path, args))
              .otherwise(async () => await questions.get(call.name)?.(args) ?? `Run ${call.name} with ${JSON.stringify(args)}?`);

            const approved = await botPermissionRequest(deps, target, {
              harness: harness(),
              call: input,
              question,
              taskId: api.taskId,
              conversationId: api.conversationId,
              context,
            });

            return approved && botPermissionDecide(target, { ...input, approved: true }) === 'allow';
          })
          .exhaustive();

        if (allowed && BOT_MODULE_STARTS.has(call.name) && building !== '') {
          deps.building.set(botToolKey(target), built.add(building));
        }

        if (allowed && target.buildsModules === 'all' && BOT_MOCK_TOOL.test(call.name) && deps.mocked.get(mockKey) !== 'approved') {
          deps.mocked.set(mockKey, 'shown');
        }

        if (!allowed) {
          botPermissionLog(deps, target, call.name, args, 'denied');
        }

        return allowed ? undefined : { block: BOT_PERMISSION_DENIED };
      },
      afterTool: (call, result) => {
        const isDenied = (result.output ?? []).some((part) => part.type === 'text' && part.text === BOT_PERMISSION_DENIED);
        const outcome = result.isError ? 'failed' : 'done';

        const made = (call.name === 'space_add' || call.name === 'module_import') && !isDenied && !result.isError
          ? botMadeId.safeParse(result.output?.[0]?.type === 'text' ? result.output[0].text : '').data
          : undefined;

        const built = deps.building.get(botToolKey(target)) ?? new Set<string>();

        if (made && call.name === 'module_import') {
          deps.building.set(botToolKey(target), built.add(made.id));
        }

        if (made && call.name === 'space_add' && built.has(spaceManageAdd.partial().catch({}).parse(botToolArgs.catch({}).parse(call.arguments)).module ?? '')) {
          deps.buildingSpaces.set(botToolKey(target), (deps.buildingSpaces.get(botToolKey(target)) ?? new Set<string>()).add(made.id));
        }

        if (!isDenied) {
          botPermissionLog(deps, target, call.name, botToolArgs.catch({}).parse(call.arguments), routineToolProposed.safeParse(result.details).success ? 'proposed' : outcome);
        }

        return result;
      },
    })],
  });
}
