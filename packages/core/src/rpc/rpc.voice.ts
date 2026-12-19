import { authedRouter } from './rpc.procedures';

export const voice = {
  status: authedRouter.voice.status.handler(async ({ context }) => context.voice.queries.status()),
  choose: authedRouter.voice.choose.handler(async ({ context, input }) => {
    context.instances.actions.voiceDictation(input);

    return context.voice.queries.status();
  }),
  key: authedRouter.voice.key.handler(async ({ context, input }) => {
    context.instances.actions.voiceKey(input);

    return context.voice.queries.status();
  }),
  speech: authedRouter.voice.speech.handler(async ({ context, input }) => {
    context.instances.actions.voiceSpeech(input);

    return context.voice.queries.status();
  }),
  speak: authedRouter.voice.speak.handler(async ({ context, input }) => context.voice.actions.speak(input)),
  download: authedRouter.voice.download.handler(async ({ context, input }) => context.voice.actions.download(input)),
  remove: authedRouter.voice.remove.handler(async ({ context, input }) => context.voice.actions.remove(input)),
  saveKey: authedRouter.voice.saveKey.handler(async ({ context, input }) => context.voice.actions.saveKey(input)),
  transcribe: authedRouter.voice.transcribe.handler(async ({ context, input }) => context.voice.actions.transcribe(input)),
  talk: {
    open: authedRouter.voice.talk.open.handler(async ({ context }) => context.voice.actions.talkOpen()),
    hear: authedRouter.voice.talk.hear.handler(({ context, input }) => {
      context.voice.actions.talkHear(input);
    }),
    mute: authedRouter.voice.talk.mute.handler(({ context, input }) => {
      context.voice.actions.talkMute(input);
    }),
    watch: authedRouter.voice.talk.watch.handler(({ context, input, signal }) => context.voice.queries.talkWatch({ ...input, signal })),
    close: authedRouter.voice.talk.close.handler(({ context, input }) => {
      context.voice.actions.talkClose(input);
    }),
  },
};
