import { fireEvent } from "../../../common/dom/fire_event";
import type { ACLGroup } from "../../../data/acl";

export interface ACLRoleDetailDialogParams {
  group?: ACLGroup;
  createCallback?: (group: ACLGroup) => void;
  updateCallback?: (group: ACLGroup) => void;
}

export const showACLRoleDetailDialog = (
  element: HTMLElement,
  params: ACLRoleDetailDialogParams
): void => {
  fireEvent(element, "show-dialog", {
    dialogTag: "dialog-acl-role-detail",
    dialogImport: () => import("./dialog-acl-role-detail"),
    dialogParams: params,
  });
};
