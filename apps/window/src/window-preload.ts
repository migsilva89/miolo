import { contextBridge, ipcRenderer } from 'electron';
import { WINDOW_CHANNEL } from './window.constants';
import type { WindowBridge } from '@miolo/contracts';

// The one way between a Miolo page and its window: `window.mioloWindow.tell`, and events the window sends back.
const windowBridge: WindowBridge = {
  tell: async (message) => ipcRenderer.invoke(WINDOW_CHANNEL, message),
};

contextBridge.exposeInMainWorld('mioloWindow', windowBridge);

ipcRenderer.on(WINDOW_CHANNEL, (_event, name: string, detail: unknown) => {
  window.dispatchEvent(new CustomEvent(name, { detail }));
});
