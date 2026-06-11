import { fireEvent } from "../../../common/dom/fire_event";

export interface AutomationOwnerDialogParams {
  automationId: string;
  automationName: string;
  // Called after the owner is changed, so the caller can refresh.
  ownerChangedCallback?: () => void;
}

export const showAutomationOwnerDialog = (
  element: HTMLElement,
  params: AutomationOwnerDialogParams
): void => {
  fireEvent(element, "show-dialog", {
    dialogTag: "dialog-automation-owner",
    dialogImport: () => import("./dialog-automation-owner"),
    dialogParams: params,
  });
};
