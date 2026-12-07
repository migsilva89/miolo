import { defineExtension, defineTool } from '@earendil-works/pi-durable';
import { BOT_SETTING_PAGES } from '@miolo/contracts';
import { settingLinkParameters } from '../../types/setting-link.types';
import { SETTING_LINK_PAGES, SETTING_LINK_TOOL } from './setting-link.constants';

export function settingLinkToolsExtension() {
  const link = defineTool({
    name: SETTING_LINK_TOOL,
    description: [
      'Show the owner a link that opens one page of your own settings. Use it when the owner asks where to change something about you, instead of describing menus. In your reply, name the page by its title, not by its id.',
      ...BOT_SETTING_PAGES.map((page) => `- ${page}: ${SETTING_LINK_PAGES[page].about}`),
    ].join('\n'),
    parameters: settingLinkParameters,
    replay: 'safe',
    execute: async ({ setting }) => ({ output: [{ type: 'text', text: JSON.stringify({ setting, title: SETTING_LINK_PAGES[setting].title }) }] }),
  });

  return defineExtension({ name: 'miolo.setting-link-tools', tools: [link] });
}
