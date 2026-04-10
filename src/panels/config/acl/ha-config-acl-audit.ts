import { mdiDeleteSweep } from "@mdi/js";
import type { PropertyValues } from "lit";
import { LitElement, css, html } from "lit";
import { customElement, property, state } from "lit/decorators";
import memoizeOne from "memoize-one";
import type { LocalizeFunc } from "../../../common/translations/localize";
import type { DataTableColumnContainer } from "../../../components/data-table/ha-data-table";
import "../../../components/ha-button";
import "../../../components/ha-icon-button";
import "../../../layouts/hass-tabs-subpage-data-table";
import type { HomeAssistant, Route } from "../../../types";
import type { PageNavigation } from "../../../layouts/hass-tabs-subpage";
import type { ACLAuditEntry } from "../../../data/acl";
import { fetchACLAuditLog, clearACLAuditLog } from "../../../data/acl";
import { fetchUsers } from "../../../data/user";
import type { User } from "../../../data/user";
import { showConfirmationDialog } from "../../../dialogs/generic/show-dialog-box";
import { storage } from "../../../common/decorators/storage";

@customElement("ha-config-acl-audit")
class HaConfigACLAudit extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: "is-wide", type: Boolean }) public isWide = false;

  @property({ type: Boolean }) public narrow = false;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public tabs!: PageNavigation[];

  @state() private _entries: ACLAuditEntry[] = [];

  @state() private _users: User[] = [];

  @storage({
    storage: "sessionStorage",
    key: "acl-audit-table-search",
    state: true,
    subscribe: false,
  })
  private _filter = "";

  private _userNameMap = memoizeOne(
    (users: User[]): Record<string, string> => {
      const map: Record<string, string> = {};
      for (const u of users) {
        map[u.id] = u.name || u.username || u.id;
      }
      return map;
    }
  );

  private _columns = memoizeOne(
    (
      _narrow: boolean,
      localize: LocalizeFunc,
      userNames: Record<string, string>
    ): DataTableColumnContainer => ({
      timestamp: {
        title: localize("ui.panel.config.acl.audit.headers.timestamp"),
        sortable: true,
        direction: "desc",
        template: (entry: ACLAuditEntry) => {
          const date = new Date(entry.timestamp);
          return date.toLocaleString();
        },
      },
      action: {
        title: localize("ui.panel.config.acl.audit.headers.action"),
        sortable: true,
        filterable: true,
        groupable: true,
        template: (entry: ACLAuditEntry) =>
          localize(
            `ui.panel.config.acl.audit.actions.${entry.action}` as any
          ) || entry.action,
      },
      user: {
        title: localize("ui.panel.config.acl.audit.headers.user"),
        sortable: true,
        filterable: true,
        template: (entry: ACLAuditEntry) =>
          entry.user_id ? userNames[entry.user_id] || entry.user_id : "—",
      },
      target: {
        title: localize("ui.panel.config.acl.audit.headers.target"),
        sortable: true,
        filterable: true,
        flex: 2,
        template: (entry: ACLAuditEntry) => entry.target || "—",
      },
      result: {
        title: localize("ui.panel.config.acl.audit.headers.result"),
        sortable: true,
        filterable: true,
        template: (entry: ACLAuditEntry) => {
          if (entry.result === "denied") {
            return html`<span style="color: var(--error-color)">Denied</span>`;
          }
          if (entry.result === "allowed") {
            return html`<span style="color: var(--success-color)"
              >Allowed</span
            >`;
          }
          return entry.result || "—";
        },
      },
    })
  );

  protected firstUpdated(_changedProperties: PropertyValues): void {
    super.firstUpdated(_changedProperties);
    this._fetchData();
  }

  protected render() {
    const userNames = this._userNameMap(this._users);

    return html`
      <hass-tabs-subpage-data-table
        .hass=${this.hass}
        .narrow=${this.narrow}
        .isWide=${this.isWide}
        .route=${this.route}
        .tabs=${this.tabs}
        .columns=${this._columns(this.narrow, this.hass.localize, userNames)}
        .data=${this._entries}
        .filter=${this._filter}
        @search-changed=${this._handleSearchChange}
        id="id"
        back-path="/config/person"
      >
        <div slot="toolbar-icon">
          <ha-icon-button
            .path=${mdiDeleteSweep}
            @click=${this._clearLog}
            .label=${this.hass.localize("ui.panel.config.acl.audit.clear")}
          ></ha-icon-button>
        </div>
      </hass-tabs-subpage-data-table>
    `;
  }

  private async _fetchData(): Promise<void> {
    [this._entries, this._users] = await Promise.all([
      fetchACLAuditLog(this.hass, { limit: 500 }),
      fetchUsers(this.hass),
    ]);
  }

  private _handleSearchChange(ev: CustomEvent): void {
    this._filter = ev.detail.value;
  }

  private async _clearLog(): Promise<void> {
    const confirmed = await showConfirmationDialog(this, {
      title: this.hass.localize("ui.panel.config.acl.audit.clear"),
      text: this.hass.localize("ui.panel.config.acl.audit.clear_confirm"),
      confirmText: this.hass.localize("ui.panel.config.acl.audit.clear"),
      destructive: true,
    });
    if (!confirmed) return;
    await clearACLAuditLog(this.hass);
    this._entries = [];
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-acl-audit": HaConfigACLAudit;
  }
}
