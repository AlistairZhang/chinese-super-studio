import { Component, Plugin } from "obsidian";
import { OutlineModule } from "./modules/outline";
import { TimeMarkerModule } from "./modules/time-marker";
import { ModuleId, StudioSettings, StudioSettingTab, mergeSettings } from "./settings";

/** 每个功能模块都是一个可独立加载／卸载的 Component，并可选地响应设置变更。 */
interface StudioModule extends Component {
  applySettings?(): void;
}

const MODULE_FACTORIES: Record<ModuleId, (plugin: ChineseSuperStudioPlugin) => StudioModule> = {
  outline: (plugin) => new OutlineModule(plugin),
  timeMarker: (plugin) => new TimeMarkerModule(plugin),
};

export default class ChineseSuperStudioPlugin extends Plugin {
  settings!: StudioSettings;
  private readonly modules = new Map<ModuleId, StudioModule>();

  async onload(): Promise<void> {
    await this.loadSettings();
    this.addSettingTab(new StudioSettingTab(this.app, this));
    for (const id of Object.keys(MODULE_FACTORIES) as ModuleId[]) {
      if (this.settings.modules[id]) this.startModule(id);
    }
  }

  onunload(): void {
    // 模块作为子组件，会随插件一起自动卸载。
    this.modules.clear();
  }

  async setModuleEnabled(id: ModuleId, enabled: boolean): Promise<void> {
    this.settings.modules[id] = enabled;
    if (enabled) this.startModule(id);
    else this.stopModule(id);
    await this.saveData(this.settings);
  }

  private startModule(id: ModuleId): void {
    if (this.modules.has(id)) return;
    this.modules.set(id, this.addChild(MODULE_FACTORIES[id](this)));
  }

  private stopModule(id: ModuleId): void {
    const module = this.modules.get(id);
    if (!module) return;
    this.removeChild(module);
    this.modules.delete(id);
  }

  async loadSettings(): Promise<void> {
    this.settings = mergeSettings(await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    for (const module of this.modules.values()) module.applySettings?.();
  }
}
