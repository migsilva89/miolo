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
};
