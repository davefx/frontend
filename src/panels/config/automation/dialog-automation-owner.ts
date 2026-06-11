import { html, LitElement, nothing } from "lit";
import { customElement, property, state } from "lit/decorators";
import { fireEvent } from "../../../common/dom/fire_event";
import "../../../components/ha-alert";
import "../../../components/ha-button";
import "../../../components/ha-dialog";
import "../../../components/ha-dialog-footer";
import "../../../components/ha-spinner";
import "../../../components/user/ha-user-picker";
import {
  fetchAutomationOwner,
  setAutomationOwner,
} from "../../../data/automation";
import { haStyleDialog } from "../../../resources/styles";
import type { HomeAssistant } from "../../../types";
import type { AutomationOwnerDialogParams } from "./show-dialog-automation-owner";

@customElement("dialog-automation-owner")
class DialogAutomationOwner extends LitElement {
  @property({ attribute: false }) public hass!: HomeAssistant;

  @state() private _open = false;

  @state() private _params?: AutomationOwnerDialogParams;

  @state() private _ownerId = "";

  @state() private _loading = false;

  @state() private _submitting = false;

  @state() private _error?: string;

  public async showDialog(params: AutomationOwnerDialogParams): Promise<void> {
    this._params = params;
    this._open = true;
    this._error = undefined;
    this._ownerId = "";
    this._loading = true;
    try {
      const { owner_id } = await fetchAutomationOwner(
        this.hass,
        params.automationId
      );
      this._ownerId = owner_id ?? "";
    } catch (err: any) {
      this._error = err.message || "Unknown error";
    } finally {
      this._loading = false;
    }
  }

  public closeDialog(): boolean {
    this._open = false;
    this._params = undefined;
    fireEvent(this, "dialog-closed", { dialog: this.localName });
    return true;
  }

  protected render() {
    if (!this._params) {
      return nothing;
    }

    return html`
      <ha-dialog
        .open=${this._open}
        @closed=${this.closeDialog}
        width="medium"
        .heading=${this.hass.localize(
          "ui.panel.config.automation.picker.owner.title"
        )}
      >
        ${this._error
          ? html`<ha-alert alert-type="error">${this._error}</ha-alert>`
          : nothing}
        <p>
          ${this.hass.localize(
            "ui.panel.config.automation.picker.owner.description",
            { name: this._params.automationName }
          )}
        </p>
        ${this._loading
          ? html`<ha-spinner></ha-spinner>`
          : html`
              <ha-user-picker
                .hass=${this.hass}
                .label=${this.hass.localize(
                  "ui.panel.config.automation.picker.owner.run_as"
                )}
                .value=${this._ownerId}
                @value-changed=${this._ownerChanged}
              ></ha-user-picker>
            `}
        <ha-dialog-footer slot="footer">
          <ha-button
            slot="secondaryAction"
            appearance="plain"
            @click=${this.closeDialog}
          >
            ${this.hass.localize("ui.common.cancel")}
          </ha-button>
          <ha-button
            slot="primaryAction"
            @click=${this._save}
            .disabled=${this._loading || this._submitting || !this._ownerId}
          >
            ${this.hass.localize(
              "ui.panel.config.automation.picker.owner.transfer"
            )}
          </ha-button>
        </ha-dialog-footer>
      </ha-dialog>
    `;
  }

  private _ownerChanged(ev: CustomEvent): void {
    this._ownerId = ev.detail.value;
  }

  private async _save(): Promise<void> {
    this._error = undefined;
    this._submitting = true;
    try {
      await setAutomationOwner(
        this.hass,
        this._params!.automationId,
        this._ownerId
      );
      this._params!.ownerChangedCallback?.();
      this.closeDialog();
    } catch (err: any) {
      this._error = err.message || "Unknown error";
    } finally {
      this._submitting = false;
    }
  }

  static styles = haStyleDialog;
}

declare global {
  interface HTMLElementTagNameMap {
    "dialog-automation-owner": DialogAutomationOwner;
  }
}
