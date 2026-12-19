import { MODULE_TOOL_MS } from './module.constants';

export class ModuleToolLate extends Error {
  readonly settled: Promise<number>;

  constructor(name: string, settled: Promise<number>) {
    super(`${name} gave no answer in ${MODULE_TOOL_MS / 1000} seconds; it may still finish, so check before running it again`);
    this.settled = settled;
  }
}
