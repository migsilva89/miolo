import type { AccountService } from '../services/account/account.service';
import type { ArchiveService } from '../services/archive/archive.service';
import type { ArtifactService } from '../services/artifact/artifact.service';
import type { BookmarkService } from '../services/bookmark/bookmark.service';
import type { BrainService } from '../services/brain/brain.service';
import type { CardService } from '../services/card/card.service';
import type { EventService } from '../services/event/event.service';
import type { InstanceService } from '../services/instance/instance.service';
import type { MediaService } from '../services/media/media.service';
import type { ModuleService } from '../services/module/module.service';
import type { NoteService } from '../services/note/note.service';
import type { PhoneService } from '../services/phone/phone.service';
import type { SettingsService } from '../services/settings/settings.service';
import type { SignInService } from '../services/sign-in/sign-in.service';
import type { SystemService } from '../services/system/system.service';
import type { TerminalService } from '../services/terminal/terminal.service';
import type { WorkflowService } from '../services/workflow/workflow.service';
import type * as AgentsTypes from '@miolo/agents';

export interface RpcContext {
  accounts: AccountService;
  archive: ArchiveService;
  artifacts: ArtifactService;
  bots: AgentsTypes.BotService;
  browser: AgentsTypes.BrowserService;
  brain: BrainService;
  cards: CardService;
  instances: InstanceService;
  bookmarks: BookmarkService;
  media: MediaService;
  modules: ModuleService;
  phone: PhoneService;
  providers: AgentsTypes.ProviderService;
  settings: SettingsService;
  signIn: SignInService;
  system: SystemService;
  terminals: TerminalService;
  notes: NoteService;
  workflows: WorkflowService;
  events: EventService;
  voice: AgentsTypes.VoiceService;
  webSearch: AgentsTypes.WebSearchService;
  judge: AgentsTypes.JudgeService;
  token: string;
  reqHeaders?: Headers;
}

export type RpcBotsRemoveContext = Pick<RpcContext, 'bots' | 'instances' | 'cards' | 'brain'>;
