import { defineApp } from "@a13n/harness-ui";
import {
  PetManagerPage,
  PetSettingsView,
  SidebarPetBadge,
} from "./manager.js";
import { PetStage } from "./stage.js";

export default defineApp({
  sidebarItems: [
    {
      pageId: "pets",
      label: { en: "Pets", "zh-CN": "宠物", zh: "宠物" },
      icon: "paw",
      badge: SidebarPetBadge,
    },
  ],
  pages: [
    {
      id: "pets",
      label: { en: "Pets", "zh-CN": "宠物", zh: "宠物" },
      icon: "paw",
      component: PetManagerPage,
    },
  ],
  settings: [
    {
      id: "general",
      label: { en: "Pets", "zh-CN": "宠物", zh: "宠物" },
      icon: "paw",
      component: PetSettingsView,
    },
  ],
  overlays: [
    {
      id: "stage",
      component: PetStage,
    },
  ],
});
