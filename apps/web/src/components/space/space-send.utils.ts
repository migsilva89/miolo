import { BOT_NO_SPACE, botAttachmentUpload } from '@miolo/contracts';
import { rpc } from '../../services/rpc/rpc.client';
import { spaceSendBoard } from '../../types/space.types';
import { artifactBoardPicture } from '../artifact/artifact.utils';
import { browserAddressHost } from '../browser/browser-address.utils';
import { browserActive, browserEntry } from '../browser/browser.utils';
import type * as SpaceTypes from '../../types/space.types';

export function spaceSendKind(pane: SpaceTypes.SpacePane | null): SpaceTypes.SpaceSendKind | null {
  if (pane === 'web' || pane === 'whiteboards' || pane === 'media') {
    return pane;
  }

  return null;
}

export async function spaceSendBuild(kind: SpaceTypes.SpaceSendKind, view: SpaceTypes.SpaceView): Promise<SpaceTypes.SpaceSendContent> {
  if (kind === 'web') {
    const { title, address } = browserActive(browserEntry(BOT_NO_SPACE));

    if (!address) {
      return { failure: 'Open a page first.', text: '', attachments: [] };
    }

    return { failure: null, text: `${title || browserAddressHost(address)}\n${address}`, attachments: [] };
  }

  if (kind === 'whiteboards') {
    const boards = (await rpc.artifacts.list({ instanceId: BOT_NO_SPACE })).filter((item) => item.kind === 'whiteboard');
    const board = boards.find((item) => item.id === view.artifactId) ?? boards.at(0);

    if (!board) {
      return { failure: 'There is no whiteboard to send.', text: '', attachments: [] };
    }

    const { spec } = await rpc.artifacts.get({ instanceId: BOT_NO_SPACE, artifactId: board.id });
    const drawn = spaceSendBoard.safeParse(spec);
    const picture = drawn.success ? await artifactBoardPicture(drawn.data.whiteboard) : null;

    return {
      failure: null,
      text: `Have a look at my whiteboard "${board.title}".`,
      attachments: picture ? [{ name: `${board.title}.png`, mediaType: 'image/png', data: picture }] : [],
    };
  }

  const files = await rpc.media.list({ instanceId: BOT_NO_SPACE });
  const file = files.find((item) => item.id === view.fileId) ?? files.at(0);

  if (!file) {
    return { failure: 'There is no file to send.', text: '', attachments: [] };
  }

  const upload = botAttachmentUpload.safeParse(await rpc.media.read({ instanceId: BOT_NO_SPACE, fileId: file.id }));

  if (!upload.success) {
    return { failure: 'A chat cannot take this kind of file.', text: '', attachments: [] };
  }

  return { failure: null, text: '', attachments: [upload.data] };
}
