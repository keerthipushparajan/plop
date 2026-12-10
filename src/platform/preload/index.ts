import { contextBridge, ipcRenderer } from 'electron';
import type { PlopBridge } from '../../core/bridge';
import type { Settings } from '../../core/settings';

const platform: PlopBridge['platform'] = process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

const bridge: PlopBridge = {
  getSettings: () => ipcRenderer.invoke('settings:get') as Promise<Settings>,
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings) as Promise<Settings>,
  platform,
};

contextBridge.exposeInMainWorld('plop', bridge);
