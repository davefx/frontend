import { mdiDelete, mdiPlus } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import "../../../components/ha-button";
import "../../../components/ha-icon-button";
import "../../../components/ha-list-item";
import "../../../components/ha-select";
import "../../../components/ha-svg-icon";
import "../../../components/ha-switch";
import "../../../components/ha-settings-row";
import "../../../components/input/ha-input";
import type { HomeAssistant } from "../../../types";
import { fireEvent } from "../../../common/dom/fire_event";
import type { LocalizeKeys } from "../../../common/translations/localize";

interface PolicyRow {
  targetType: string;
  targetId: string;
  read: boolean | null;
  control: boolean | null;
  edit: boolean | null;
  trigger: boolean | null;
  // Rows are also indexed by field/permission name in the update handlers.
  [key: string]: string | boolean | null;
}

const CATEGORIES = ["entities", "services", "automations"] as const;

const TARGET_TYPES_BY_CATEGORY: Record<string, string[]> = {
  entities: ["all", "entity_ids", "device_ids", "area_ids", "label_ids", "domains"],
  services: ["all", "service_ids", "domains"],
  automations: ["all", "entity_ids", "label_ids"],
};

const PERMISSIONS_BY_CATEGORY: Record<string, string[]> = {
  entities: ["read", "control", "edit"],
  services: ["read", "control"],
  automations: ["read", "edit", "trigger"],
};

// Global delegated-management flags stored under the policy's `admin` category.
const MANAGEMENT_FLAGS = [
  "manage_groups",
  "manage_automations",
  "manage_scripts",
  "manage_scenes",
  "escalate",
] as const;

@customElement("acl-policy-editor")
class ACLPolicyEditor extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @property({ attribute: false }) public policy: Record<string, unknown> = {};

  @state() private _activeCategory: (typeof CATEGORIES)[number] = "entities";

  protected render() {
    const rows = this._policyToRows(this._activeCategory);
    const permissions = PERMISSIONS_BY_CATEGORY[this._activeCategory];

    return html`
      <div class="category-tabs">
        ${CATEGORIES.map(
          (cat) => html`
            <ha-button
              .appearance=${cat === this._activeCategory ? "filled" : "plain"}
              .category=${cat}
              @click=${this._selectCategory}
            >
              ${this.hass.localize(`ui.panel.config.acl.categories.${cat}`)}
            </ha-button>
          `
        )}
      </div>

      <div class="rules">
        ${rows.length === 0
          ? html`<p class="empty">No permissions configured for this category.</p>`
          : nothing}

        ${rows.map(
          (row, index) => html`
            <div class="rule-row">
              <div class="target">
                <ha-select
                  .value=${row.targetType}
                  label="Target type"
                  .rowIndex=${index}
                  @selected=${this._targetTypeChanged}
                >
                  ${TARGET_TYPES_BY_CATEGORY[this._activeCategory].map(
                    (tt) => html`
                      <ha-list-item .value=${tt}>${tt}</ha-list-item>
                    `
                  )}
                </ha-select>
                ${row.targetType !== "all"
                  ? html`
                      <ha-input
                        .value=${row.targetId}
                        label="Target ID"
                        .rowIndex=${index}
                        @input=${this._targetIdChanged}
                      ></ha-input>
                    `
                  : nothing}
              </div>
              <div class="permissions">
                ${permissions.map(
                  (perm) => html`
                    <div class="perm-toggle">
                      <label>${perm}</label>
                      <ha-select
                        .value=${this._permValue(row, perm)}
                        .rowIndex=${index}
                        .permName=${perm}
                        @selected=${this._permChanged}
                      >
                        <ha-list-item value="none">—</ha-list-item>
                        <ha-list-item value="allow">Allow</ha-list-item>
                        <ha-list-item value="deny">Deny</ha-list-item>
                      </ha-select>
                    </div>
                  `
                )}
              </div>
              <ha-icon-button
                .path=${mdiDelete}
                .rowIndex=${index}
                @click=${this._removeRow}
              ></ha-icon-button>
            </div>
          `
        )}
      </div>

      <ha-button @click=${this._addRow}>
        <ha-svg-icon slot="icon" .path=${mdiPlus}></ha-svg-icon>
        Add permission
      </ha-button>

      <h4 class="management-title">
        ${this.hass.localize("ui.panel.config.acl.management.title")}
      </h4>
      ${MANAGEMENT_FLAGS.map(
        (flag) => html`
          <ha-settings-row>
            <span slot="heading">
              ${this.hass.localize(
                `ui.panel.config.acl.management.${flag}` as LocalizeKeys
              )}
            </span>
            <span slot="description">
              ${this.hass.localize(
                `ui.panel.config.acl.management.${flag}_description` as LocalizeKeys
              )}
            </span>
            <ha-switch
              .checked=${this._managementFlag(flag)}
              .flag=${flag}
              @change=${this._managementFlagChanged}
            ></ha-switch>
          </ha-settings-row>
        `
      )}
    `;
  }

  private _managementFlag(flag: string): boolean {
    const admin = this.policy.admin;
    return (
      typeof admin === "object" &&
      admin !== null &&
      (admin as Record<string, unknown>)[flag] === true
    );
  }

  private _managementFlagChanged(ev: Event): void {
    const el = ev.currentTarget as any;
    const flag = el.flag as string;
    const checked = el.checked as boolean;
    const admin: Record<string, unknown> = {
      ...(typeof this.policy.admin === "object" && this.policy.admin !== null
        ? (this.policy.admin as Record<string, unknown>)
        : {}),
    };
    if (checked) {
      admin[flag] = true;
    } else {
      delete admin[flag];
    }
    const newPolicy = { ...this.policy };
    if (Object.keys(admin).length > 0) {
      newPolicy.admin = admin;
    } else {
      delete newPolicy.admin;
    }
    fireEvent(this, "policy-changed", { policy: newPolicy });
  }

  private _permValue(row: PolicyRow, perm: string): string {
    const val = row[perm];
    if (val === true) return "allow";
    if (val === false) return "deny";
    return "none";
  }

  private _policyToRows(category: string): PolicyRow[] {
    const catPolicy = this.policy[category];
    if (!catPolicy || typeof catPolicy !== "object") return [];

    const rows: PolicyRow[] = [];
    const catObj = catPolicy as Record<string, unknown>;

    for (const [targetType, targets] of Object.entries(catObj)) {
      if (targetType === "all") {
        const row: PolicyRow = {
          targetType: "all",
          targetId: "",
          read: null,
          control: null,
          edit: null,
          trigger: null,
        };
        if (targets === true) {
          row.read = true;
          row.control = true;
          row.edit = true;
          row.trigger = true;
        } else if (targets === false) {
          row.read = false;
          row.control = false;
          row.edit = false;
          row.trigger = false;
        } else if (typeof targets === "object" && targets) {
          const t = targets as Record<string, boolean>;
          row.read = t.read ?? null;
          row.control = t.control ?? null;
          row.edit = t.edit ?? null;
          row.trigger = t.trigger ?? null;
        }
        rows.push(row);
      } else if (typeof targets === "object" && targets) {
        for (const [targetId, perms] of Object.entries(
          targets as Record<string, unknown>
        )) {
          const row: PolicyRow = {
            targetType,
            targetId,
            read: null,
            control: null,
            edit: null,
            trigger: null,
          };
          if (perms === true) {
            row.read = true;
            row.control = true;
            row.edit = true;
            row.trigger = true;
          } else if (perms === false) {
            row.read = false;
            row.control = false;
            row.edit = false;
            row.trigger = false;
          } else if (typeof perms === "object" && perms) {
            const p = perms as Record<string, boolean>;
            row.read = p.read ?? null;
            row.control = p.control ?? null;
            row.edit = p.edit ?? null;
            row.trigger = p.trigger ?? null;
          }
          rows.push(row);
        }
      }
    }
    return rows;
  }

  private _rowsToPolicy(rows: PolicyRow[]): Record<string, unknown> {
    const catPolicy: Record<string, unknown> = {};

    for (const row of rows) {
      const perms: Record<string, boolean> = {};
      if (row.read !== null) perms.read = row.read;
      if (row.control !== null) perms.control = row.control;
      if (row.edit !== null) perms.edit = row.edit;
      if (row.trigger !== null) perms.trigger = row.trigger;

      if (row.targetType === "all") {
        catPolicy.all = Object.keys(perms).length > 0 ? perms : undefined;
      } else {
        if (!catPolicy[row.targetType]) {
          catPolicy[row.targetType] = {};
        }
        if (row.targetId) {
          (catPolicy[row.targetType] as Record<string, unknown>)[row.targetId] =
            Object.keys(perms).length > 0 ? perms : undefined;
        }
      }
    }
    return catPolicy;
  }

  private _fireChange(rows: PolicyRow[]): void {
    const newPolicy = { ...this.policy };
    const compiled = this._rowsToPolicy(rows);
    if (Object.keys(compiled).length > 0) {
      newPolicy[this._activeCategory] = compiled;
    } else {
      delete newPolicy[this._activeCategory];
    }
    fireEvent(this, "policy-changed", { policy: newPolicy });
  }

  private _selectCategory(ev: Event): void {
    this._activeCategory = (ev.currentTarget as any).category;
  }

  private _addRow(): void {
    const rows = this._policyToRows(this._activeCategory);
    rows.push({
      targetType: "all",
      targetId: "",
      read: null,
      control: null,
      edit: null,
      trigger: null,
    });
    this._fireChange(rows);
  }

  private _removeRow(ev: Event): void {
    const index = (ev.currentTarget as any).rowIndex as number;
    const rows = this._policyToRows(this._activeCategory);
    rows.splice(index, 1);
    this._fireChange(rows);
  }

  private _targetTypeChanged(ev: Event): void {
    const el = ev.currentTarget as any;
    this._updateRow(el.rowIndex, "targetType", el.value);
  }

  private _targetIdChanged(ev: Event): void {
    const el = ev.currentTarget as any;
    this._updateRow(el.rowIndex, "targetId", el.value);
  }

  private _permChanged(ev: Event): void {
    const el = ev.currentTarget as any;
    this._updateRowPerm(el.rowIndex, el.permName, el.value);
  }

  private _updateRow(index: number, field: string, value: string): void {
    const rows = this._policyToRows(this._activeCategory);
    rows[index][field] = value;
    this._fireChange(rows);
  }

  private _updateRowPerm(index: number, perm: string, value: string): void {
    const rows = this._policyToRows(this._activeCategory);
    rows[index][perm] =
      value === "allow" ? true : value === "deny" ? false : null;
    this._fireChange(rows);
  }

  static styles = css`
    :host {
      display: block;
    }
    .category-tabs {
      display: flex;
      gap: 8px;
      margin-bottom: 16px;
    }
    .management-title {
      margin: 24px 0 0;
      font-size: 16px;
      font-weight: 500;
    }
    .rules {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 16px;
    }
    .rule-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 12px;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      background: var(--card-background-color);
    }
    .target {
      display: flex;
      flex-direction: column;
      gap: 8px;
      flex: 1;
      min-width: 150px;
    }
    .permissions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .perm-toggle {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .perm-toggle label {
      font-size: 12px;
      color: var(--secondary-text-color);
      text-transform: capitalize;
    }
    .perm-toggle ha-select {
      min-width: 80px;
    }
    .empty {
      color: var(--secondary-text-color);
      font-style: italic;
      margin: 8px 0;
    }
    ha-select {
      --ha-select-min-width: 80px;
    }
    ha-input {
      display: block;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "acl-policy-editor": ACLPolicyEditor;
  }
  interface HASSDomEvents {
    "policy-changed": { policy: Record<string, unknown> };
  }
}
