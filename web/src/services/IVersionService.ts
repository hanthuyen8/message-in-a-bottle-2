import type IService from "./IService.ts";

export interface VersionInfo {
  id: string;
}

export default interface IVersionService extends IService {
  checkForUpdates(): Promise<void>;
  startPeriodicCheck(): void;
  stopPeriodicCheck(): void;
  getCurrentVersion(): string;
}