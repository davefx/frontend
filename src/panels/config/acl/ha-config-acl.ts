import {
  mdiShieldAccount,
  mdiShieldLock,
  mdiClipboardText,
} from "@mdi/js";
import { customElement, property } from "lit/decorators";
import type { RouterOptions } from "../../../layouts/hass-router-page";
import { HassRouterPage } from "../../../layouts/hass-router-page";
import type { PageNavigation } from "../../../layouts/hass-tabs-subpage";
import type { HomeAssistant, Route } from "../../../types";
import { configSections } from "../ha-panel-config";

export const aclTabs: PageNavigation[] = [
  {
    path: "/config/acl/roles",
    translationKey: "ui.panel.config.acl.roles.caption",
    iconPath: mdiShieldAccount,
  },
  {
    path: "/config/acl/rules",
    translationKey: "ui.panel.config.acl.rules.caption",
    iconPath: mdiShieldLock,
  },
  {
    path: "/config/acl/audit",
    translationKey: "ui.panel.config.acl.audit.caption",
    iconPath: mdiClipboardText,
  },
];

@customElement("ha-config-acl")
class HaConfigAcl extends HassRouterPage {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: "is-wide", type: Boolean }) public isWide = false;

  @property({ type: Boolean }) public narrow = false;

  @property({ attribute: false }) public route!: Route;

  protected routerOptions: RouterOptions = {
    defaultPage: "roles",
    routes: {
      roles: {
        tag: "ha-config-acl-roles",
        load: () => import("./ha-config-acl-roles"),
      },
      rules: {
        tag: "ha-config-acl-rules",
        load: () => import("./ha-config-acl-rules"),
      },
      audit: {
        tag: "ha-config-acl-audit",
        load: () => import("./ha-config-acl-audit"),
      },
    },
  };

  protected updatePageEl(pageEl: HTMLElement): void {
    (pageEl as any).hass = this.hass;
    (pageEl as any).isWide = this.isWide;
    (pageEl as any).narrow = this.narrow;
    (pageEl as any).route = this.route;
    (pageEl as any).tabs = aclTabs;
    (pageEl as any).configSections = configSections;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-acl": HaConfigAcl;
  }
}
