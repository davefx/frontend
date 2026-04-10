import { mdiDelete } from "@mdi/js";
import { css, html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import "../../../components/ha-button";
import "../../../components/ha-dialog";
import "../../../components/ha-icon-button";
import "../../../components/ha-alert";
import type { HomeAssistant } from "../../../types";
import {
  createACLGroup,
  updateACLGroup,
  deleteACLGroup,
} from "../../../data/acl";
import type { ACLGroup } from "../../../data/acl";
import { showConfirmationDialog } from "../../../dialogs/generic/show-dialog-box";
import type { ACLRoleDetailDialogParams } from "./show-dialog-acl-role-detail";
import "./acl-policy-editor";

@customElement("dialog-acl-role-detail")
class DialogACLRoleDetail extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _open = false;

  @state() private _params?: ACLRoleDetailDialogParams;

  @state() private _name = "";

  @state() private _policy: Record<string, unknown> = {};

  @state() private _error?: string;

  @state() private _submitting = false;

  public showDialog(params: ACLRoleDetailDialogParams): void {
    this._params = params;
    this._open = true;
    this._error = undefined;
    if (params.group) {
      this._name = params.group.name || "";
      this._policy = { ...params.group.policy };
    } else {
      this._name = "";
      this._policy = {};
    }
  }

  public closeDialog(): void {
    this._open = false;
    this._params = undefined;
  }

  private get _isEditing(): boolean {
    return !!this._params?.group;
  }

  protected render() {
    if (!this._params) {
      return nothing;
    }

    const isSystem = this._params.group?.system_generated ?? false;

    return html`
      <ha-dialog
        .open=${this._open}
        @closed=${this.closeDialog}
        .heading=${this._isEditing
          ? this._params.group!.name
          : this.hass.localize("ui.panel.config.acl.roles.add_role")}
      >
        ${this._error
          ? html`<ha-alert alert-type="error">${this._error}</ha-alert>`
          : nothing}

        <div class="form">
          <ha-textfield
            .value=${this._name}
            .label=${"Name"}
            required
            .disabled=${isSystem}
            @input=${this._nameChanged}
          ></ha-textfield>

          ${isSystem
            ? html`
                <ha-alert alert-type="info">
                  System roles cannot be modified.
                </ha-alert>
              `
            : html`
                <h3>Policy</h3>
                <acl-policy-editor
                  .hass=${this.hass}
                  .policy=${this._policy}
                  @policy-changed=${this._policyChanged}
                ></acl-policy-editor>
              `}
        </div>

        <div slot="primaryAction">
          ${!isSystem
            ? html`
                <ha-button
                  @click=${this._save}
                  .disabled=${this._submitting || !this._name}
                >
                  ${this._isEditing ? "Save" : "Create"}
                </ha-button>
              `
            : nothing}
        </div>
        <div slot="secondaryAction">
          <ha-button appearance="plain" @click=${this.closeDialog}>
            ${isSystem ? "Close" : "Cancel"}
          </ha-button>
          ${this._isEditing && !isSystem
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

  private _nameChanged(ev: Event): void {
    this._name = (ev.target as HTMLInputElement).value;
  }

  private _policyChanged(ev: CustomEvent): void {
    this._policy = ev.detail.policy;
  }

  private async _save(): Promise<void> {
    this._error = undefined;
    this._submitting = true;
    try {
      if (this._isEditing) {
        const result = await updateACLGroup(
          this.hass,
          this._params!.group!.id,
          { name: this._name, policy: this._policy }
        );
        this._params!.updateCallback?.(result.group);
      } else {
        const result = await createACLGroup(
          this.hass,
          this._name,
          this._policy
        );
        this._params!.createCallback?.(result.group);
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
      title: "Delete role",
      text: this.hass.localize("ui.panel.config.acl.roles.delete_confirm", {
        name: this._params!.group!.name,
      }),
      confirmText: "Delete",
      destructive: true,
    });
    if (!confirmed) {
      return;
    }
    try {
      await deleteACLGroup(this.hass, this._params!.group!.id);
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
    h3 {
      margin: 8px 0 0;
      font-size: 16px;
      font-weight: 500;
    }
    ha-textfield {
      display: block;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "dialog-acl-role-detail": DialogACLRoleDetail;
  }
}
