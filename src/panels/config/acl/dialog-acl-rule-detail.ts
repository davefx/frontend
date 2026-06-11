import { mdiDelete } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import "../../../components/ha-button";
import "../../../components/ha-dialog";
import "../../../components/ha-icon-button";
import "../../../components/ha-alert";
import "../../../components/ha-list-item";
import "../../../components/ha-select";
import "../../../components/input/ha-input";
import type { HomeAssistant } from "../../../types";
import { createACLRule, updateACLRule, deleteACLRule } from "../../../data/acl";
import type {
  ACLCategory,
  ACLTargetType,
  ACLPermission,
  ACLEffect,
} from "../../../data/acl";
import { showConfirmationDialog } from "../../../dialogs/generic/show-dialog-box";
import type { ACLRuleDetailDialogParams } from "./show-dialog-acl-rule-detail";

const TARGET_TYPES_BY_CATEGORY: Record<string, ACLTargetType[]> = {
  entities: [
    "all",
    "entity_ids",
    "device_ids",
    "area_ids",
    "label_ids",
    "domains",
  ],
  services: ["all", "service_ids", "domains"],
  automations: ["all", "entity_ids", "label_ids"],
};

const PERMISSIONS_BY_CATEGORY: Record<string, ACLPermission[]> = {
  entities: ["read", "control", "edit"],
  services: ["read", "control"],
  automations: ["read", "edit", "trigger"],
};

@customElement("dialog-acl-rule-detail")
class DialogACLRuleDetail extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _open = false;

  @state() private _params?: ACLRuleDetailDialogParams;

  @state() private _roleId = "";

  @state() private _category: ACLCategory = "entities";

  @state() private _targetType: ACLTargetType = "all";

  @state() private _targetId = "";

  @state() private _permission: ACLPermission = "read";

  @state() private _effect: ACLEffect = "allow";

  @state() private _priority = 0;

  @state() private _error?: string;

  @state() private _submitting = false;

  public showDialog(params: ACLRuleDetailDialogParams): void {
    this._params = params;
    this._open = true;
    this._error = undefined;
    if (params.rule) {
      this._roleId = params.rule.role_id;
      this._category = params.rule.category;
      this._targetType = params.rule.target_type;
      this._targetId = params.rule.target_id || "";
      this._permission = params.rule.permission;
      this._effect = params.rule.effect;
      this._priority = params.rule.priority;
    } else {
      this._roleId =
        params.groups.filter((g) => !g.system_generated)[0]?.id || "";
      this._category = "entities";
      this._targetType = "all";
      this._targetId = "";
      this._permission = "read";
      this._effect = "allow";
      this._priority = 0;
    }
  }

  public closeDialog(): void {
    this._open = false;
    this._params = undefined;
  }

  private get _isEditing(): boolean {
    return !!this._params?.rule;
  }

  protected render() {
    if (!this._params) {
      return nothing;
    }

    const customGroups = this._params.groups.filter((g) => !g.system_generated);
    const targetTypes = TARGET_TYPES_BY_CATEGORY[this._category] || [];
    const permissions = PERMISSIONS_BY_CATEGORY[this._category] || [];

    return html`
      <ha-dialog
        .open=${this._open}
        @closed=${this.closeDialog}
        .heading=${this._isEditing
          ? "Edit rule"
          : this.hass.localize("ui.panel.config.acl.rules.add_rule")}
      >
        ${this._error
          ? html`<ha-alert alert-type="error">${this._error}</ha-alert>`
          : nothing}

        <div class="form">
          <ha-select
            .value=${this._roleId}
            label="Role"
            @selected=${this._roleChanged}
          >
            ${customGroups.map(
              (g) => html`
                <ha-list-item .value=${g.id}>${g.name}</ha-list-item>
              `
            )}
          </ha-select>

          <ha-select
            .value=${this._category}
            label="Category"
            @selected=${this._categoryChanged}
          >
            <ha-list-item value="entities">
              ${this.hass.localize("ui.panel.config.acl.categories.entities")}
            </ha-list-item>
            <ha-list-item value="services">
              ${this.hass.localize("ui.panel.config.acl.categories.services")}
            </ha-list-item>
            <ha-list-item value="automations">
              ${this.hass.localize(
                "ui.panel.config.acl.categories.automations"
              )}
            </ha-list-item>
          </ha-select>

          <ha-select
            .value=${this._targetType}
            label="Target type"
            @selected=${this._targetTypeChanged}
          >
            ${targetTypes.map(
              (tt) => html` <ha-list-item .value=${tt}>${tt}</ha-list-item> `
            )}
          </ha-select>

          ${this._targetType !== "all"
            ? html`
                <ha-input
                  .value=${this._targetId}
                  label="Target ID"
                  @input=${this._targetIdChanged}
                ></ha-input>
              `
            : nothing}

          <ha-select
            .value=${this._permission}
            label="Permission"
            @selected=${this._permissionChanged}
          >
            ${permissions.map(
              (p) => html`
                <ha-list-item .value=${p}>
                  ${this.hass.localize(`ui.panel.config.acl.permissions.${p}`)}
                </ha-list-item>
              `
            )}
          </ha-select>

          <ha-select
            .value=${this._effect}
            label="Effect"
            @selected=${this._effectChanged}
          >
            <ha-list-item value="allow">
              ${this.hass.localize("ui.panel.config.acl.rules.effect_allow")}
            </ha-list-item>
            <ha-list-item value="deny">
              ${this.hass.localize("ui.panel.config.acl.rules.effect_deny")}
            </ha-list-item>
          </ha-select>

          <ha-input
            .value=${String(this._priority)}
            label="Priority (lower = higher)"
            type="number"
            @input=${this._priorityChanged}
          ></ha-input>
        </div>

        <div slot="primaryAction">
          <ha-button
            @click=${this._save}
            .disabled=${this._submitting || !this._roleId}
          >
            ${this._isEditing ? "Save" : "Create"}
          </ha-button>
        </div>
        <div slot="secondaryAction">
          <ha-button appearance="plain" @click=${this.closeDialog}>
            Cancel
          </ha-button>
          ${this._isEditing
            ? html`
                <ha-icon-button
                  .path=${mdiDelete}
                  @click=${this._delete}
                ></ha-icon-button>
              `
            : nothing}
        </div>
      </ha-dialog>
    `;
  }

  private _roleChanged(ev: Event): void {
    this._roleId = (ev.target as any).value;
  }

  private _categoryChanged(ev: Event): void {
    this._category = (ev.target as any).value as ACLCategory;
    // Reset dependent fields to valid defaults for the new category.
    this._targetType = "all";
    this._permission = PERMISSIONS_BY_CATEGORY[this._category][0];
  }

  private _targetTypeChanged(ev: Event): void {
    this._targetType = (ev.target as any).value as ACLTargetType;
    if (this._targetType === "all") {
      this._targetId = "";
    }
  }

  private _targetIdChanged(ev: Event): void {
    this._targetId = (ev.target as any).value;
  }

  private _permissionChanged(ev: Event): void {
    this._permission = (ev.target as any).value as ACLPermission;
  }

  private _effectChanged(ev: Event): void {
    this._effect = (ev.target as any).value as ACLEffect;
  }

  private _priorityChanged(ev: Event): void {
    this._priority = parseInt((ev.target as any).value, 10) || 0;
  }

  private async _save(): Promise<void> {
    this._error = undefined;
    this._submitting = true;
    try {
      if (this._isEditing) {
        const result = await updateACLRule(this.hass, this._params!.rule!.id, {
          category: this._category,
          target_type: this._targetType,
          target_id: this._targetId || undefined,
          permission: this._permission,
          effect: this._effect,
          priority: this._priority,
        });
        this._params!.updateCallback?.(result.rule);
      } else {
        const result = await createACLRule(this.hass, {
          role_id: this._roleId,
          category: this._category,
          target_type: this._targetType,
          target_id: this._targetId || undefined,
          permission: this._permission,
          effect: this._effect,
          priority: this._priority,
        });
        this._params!.createCallback?.(result.rule);
      }
      this.closeDialog();
    } catch (err: any) {
      this._error = err.message || "Unknown error";
    } finally {
      this._submitting = false;
    }
  }

  private async _delete(): Promise<void> {
    const confirmed = await showConfirmationDialog(this, {
      title: "Delete rule",
      text: "Are you sure you want to delete this rule?",
      confirmText: "Delete",
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await deleteACLRule(this.hass, this._params!.rule!.id);
      this.closeDialog();
    } catch (err: any) {
      this._error = err.message || "Unknown error";
    }
  }

  static styles = css`
    .form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    ha-select,
    ha-input {
      display: block;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "dialog-acl-rule-detail": DialogACLRuleDetail;
  }
}
