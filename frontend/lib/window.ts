// Mode layar penuh. Di aplikasi desktop memakai runtime Wails; di browser memakai Fullscreen API.
import * as wails from "./wailsjs/runtime/runtime";
import { isDesktop } from "./api/client";

export async function isFullscreen(): Promise<boolean> {
  if (isDesktop) return wails.WindowIsFullscreen();
  return document.fullscreenElement !== null;
}

export async function setFullscreen(on: boolean): Promise<void> {
  if (isDesktop) {
    if (on) wails.WindowFullscreen();
    else wails.WindowUnfullscreen();
    return;
  }
  if (on) await document.documentElement.requestFullscreen();
  else if (document.fullscreenElement) await document.exitFullscreen();
}
