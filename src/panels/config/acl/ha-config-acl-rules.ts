import { mdiPlus, mdiClock } from "@mdi/js";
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
import "../../../components/ha-svg-icon";
import "../../../layouts/hass-tabs-subpage-data-table";
import type { HomeAssistant, Route } from "../../../types";
import type { PageNavigation } from "../../../layouts/hass-tabs-subpage";
import type { ACLRule, ACLGroup } from "../../../data/acl";
import { fetchACLRules, fetchACLGroups } from "../../../data/acl";
import { showACLRuleDetailDialog } from "./show-dialog-acl-rule-detail";
import { storage } from "../../../common/decorators/storage";

@customElement("ha-config-acl-rules")
class HaConfigACLRules extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: "is-wide", type: Boolean }) public isWide = false;

  @property({ type: Boolean }) public narrow = false;

  @property({ attribute: false }) public route!: Route;

  @property({ attribute: false }) public tabs!: PageNavigation[];

  @state() private _rules: ACLRule[] = [];

  @state() private _groups: ACLGroup[] = [];

  @storage({
    storage: "sessionStorage",
    key: "acl-rules-table-search",
    state: true,
    subscribe: false,
  })
  private _filter = "";

  private _groupNameMap = memoizeOne(
    (groups: ACLGroup[]): Record<string, string> => {
      const map: Record<string, string> = {};
      for (const g of groups) {
        map[g.id] = g.name || g.id;
      }
      return map;
    }
  );

  private _columns = memoizeOne(
    (
      _narrow: boolean,
      localize: LocalizeFunc,
      groupNames: Record<string, string>
    ): DataTableColumnContainer => ({
      role: {
        title: localize("ui.panel.config.acl.rules.headers.role"),
        sortable: true,
        filterable: true,
        groupable: true,
        template: (rule: ACLRule) => groupNames[rule.role_id] || rule.role_id,
      },
      category: {
        title: localize("ui.panel.config.acl.rules.headers.category"),
        sortable: true,
        filterable: true,
        template: (rule: ACLRule) =>
          localize(`ui.panel.config.acl.categories.${rule.category}`),
      },
      target: {
        title: localize("ui.panel.config.acl.rules.headers.target"),
        sortable: true,
        filterable: true,
        flex: 2,
        template: (rule: ACLRule) =>
          rule.target_type === "all"
            ? "All"
            : `${rule.target_type}: ${rule.target_id || ""}`,
      },
      permission: {
        title: localize("ui.panel.config.acl.rules.headers.permission"),
        sortable: true,
        filterable: true,
        template: (rule: ACLRule) =>
          localize(`ui.panel.config.acl.permissions.${rule.permission}`),
      },
      effect: {
        title: localize("ui.panel.config.acl.rules.headers.effect"),
        sortable: true,
        filterable: true,
        template: (rule: ACLRule) =>
          rule.effect === "allow"
            ? html`<span style="color: var(--success-color)"
                >${localize(
                  "ui.panel.config.acl.rules.effect_allow"
                )}</span
              >`
            : html`<span style="color: var(--error-color)"
                >${localize(
                  "ui.panel.config.acl.rules.effect_deny"
                )}</span
              >`,
      },
      conditions: {
        title: "",
        template: (rule: ACLRule) =>
          rule.conditions
            ? html`<ha-svg-icon .path=${mdiClock}></ha-svg-icon>`
            : "",
      },
    })
  );

  protected firstUpdated(_changedProperties: PropertyValues): void {
    super.firstUpdated(_changedProperties);
    this._fetchData();
  }

  protected render() {
    const groupNames = this._groupNameMap(this._groups);

    return html`
      <hass-tabs-subpage-data-table
        .hass=${this.hass}
        .narrow=${this.narrow}
        .isWide=${this.isWide}
        .route=${this.route}
        .tabs=${this.tabs}
        .columns=${this._columns(this.narrow, this.hass.localize, groupNames)}
        .data=${this._rules}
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
          @click=${this._addRule}
        >
          <ha-svg-icon slot="start" .path=${mdiPlus}></ha-svg-icon>
          ${this.hass.localize("ui.panel.config.acl.rules.add_rule")}
        </ha-button>
      </hass-tabs-subpage-data-table>
    `;
  }

  private async _fetchData(): Promise<void> {
    [this._rules, this._groups] = await Promise.all([
      fetchACLRules(this.hass),
      fetchACLGroups(this.hass),
    ]);
  }

  private _handleSearchChange(ev: CustomEvent): void {
    this._filter = ev.detail.value;
  }

  private _handleRowClick(ev: HASSDomEvent<RowClickedEvent>): void {
    const rule = this._rules.find((r) => r.id === ev.detail.id);
    if (!rule) return;

    showACLRuleDetailDialog(this, {
      rule,
      groups: this._groups,
      updateCallback: () => this._fetchData(),
    });
  }

  private _addRule(): void {
    showACLRuleDetailDialog(this, {
      groups: this._groups,
      createCallback: () => this._fetchData(),
    });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "ha-config-acl-rules": HaConfigACLRules;
  }
}
