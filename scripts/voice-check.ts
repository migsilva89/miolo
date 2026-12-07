import { voiceLocalEngineCheck } from '@miolo/agents';

if (await voiceLocalEngineCheck() !== 'refused') {
  console.error('The speech engine opened a model that does not exist.');
  process.exit(1);
}

console.log(`The speech engine loads on ${process.platform}-${process.arch} and refuses a missing model, as it should.`);
