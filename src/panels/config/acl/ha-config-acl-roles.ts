import { mdiPlus } from "@mdi/js";
import type { PropertyValues } from "lit";
import { LitElement, html } from "lit";
import { customElement, property, state } from "lit/decorators";
import memoizeOne from "memoize-one";
import type { HASSDomEvent } from "../../../common/dom/fire_event";
import type { LocalizeFunc } from "../../../common/translations/localize";
import type {
  DataTableColumnContainer,
  RowClickedEvent,
} from "../../../components/data-table/ha-data-table";
import "../../../components/ha-button";
import "../../../layouts/hass-tabs-subpage-data-table";
import type { HomeAssistant, Route } from "../../../types";
import type { PageNavigation } from "../../../layouts/hass-tabs-subpage";
import type { ACLGroup } from "../../../data/acl";
import { fetchACLGroups } from "../../../data/acl";
import { showACLRoleDetailDialog } from "./show-dialog-acl-role-detail";
import { storage } from "../../../common/decorators/storage";

@customElement("ha-config-acl-roles")
class HaConfigACLRoles extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: "is-wide", type: Boolean }) public isWide = false;

  @property({ type: Boolean }) public narrow = false;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public tabs!: PageNavigation[];

  @state() private _groups: ACLGroup[] = [];

  @storage({
    storage: "sessionStorage",
    key: "acl-roles-table-search",
    state: true,
    subscribe: false,
  })
  private _filter = "";

  private _columns = memoizeOne(
    (_narrow: boolean, localize: LocalizeFunc): DataTableColumnContainer => ({
      name: {
        title: localize("ui.panel.config.acl.roles.headers.name"),
        main: true,
        sortable: true,
        filterable: true,
        direction: "asc",
        flex: 2,
      },
      type: {
        title: localize("ui.panel.config.acl.roles.headers.type"),
        sortable: true,
        filterable: true,
        template: (group: ACLGroup) =>
          group.system_generated
            ? localize("ui.panel.config.acl.roles.system_role")
            : localize("ui.panel.config.acl.roles.custom_role"),
      },
      policy: {
        title: localize("ui.panel.config.acl.roles.headers.policy"),
        template: (group: ACLGroup) => this._summarizePolicy(group.policy),
      },
    })
  );

  protected firstUpdated(_changedProperties: PropertyValues): void {
    super.firstUpdated(_changedProperties);
    this._fetchGroups();
  }

  protected render() {
    return html`
      <hass-tabs-subpage-data-table
        .hass=${this.hass}
        .narrow=${this.narrow}
        .isWide=${this.isWide}
        .route=${this.route}
        .tabs=${this.tabs}
        .columns=${this._columns(this.narrow, this.hass.localize)}
        .data=${this._groups}
        .filter=${this._filter}
        @search-changed=${this._handleSearchChange}
        @row-click=${this._handleRowClick}
        clickable
        id="id"
        has-fab
        back-path="/config/person"
      >
        <ha-button
          slot="fab"
          size="large"
          appearance="filled"
          @click=${this._addRole}
        >
          <ha-svg-icon slot="start" .path=${mdiPlus}></ha-svg-icon>
          ${this.hass.localize("ui.panel.config.acl.roles.add_role")}
        </ha-button>
      </hass-tabs-subpage-data-table>
    `;
  }

  private _summarizePolicy(policy: Record<string, unknown>): string {
    const categories = Object.keys(policy);
    if (categories.length === 0) return "No permissions";
    const parts: string[] = [];
    for (const cat of categories) {
      const val = policy[cat];
      if (val === true) {
        parts.push(`${cat}: all`);
      } else if (val === false) {
        parts.push(`${cat}: denied`);
      } else {
        parts.push(cat);
      }
    }
    return parts.join(", ");
  }

  private async _fetchGroups(): Promise<void> {
    this._groups = await fetchACLGroups(this.hass);
  }

  private _handleSearchChange(ev: CustomEvent): void {
    this._filter = ev.detail.value;
  }

  private _handleRowClick(ev: HASSDomEvent<RowClickedEvent>): void {
    const group = this._groups.find((g) => g.id === ev.detail.id);
    if (!group) return;

    showACLRoleDetailDialog(this, {
      group,
      updateCallback: () => this._fetchGroups(),
    });
  }

  private _addRole(): void {
    showACLRoleDetailDialog(this, {
      createCallback: () => this._fetchGroups(),
    });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-acl-roles": HaConfigACLRoles;
  }
}
