import { fireEvent } from "../../../common/dom/fire_event";
import type { ACLRule, ACLGroup } from "../../../data/acl";

export interface ACLRuleDetailDialogParams {
  rule?: ACLRule;
  groups: ACLGroup[];
  createCallback?: (rule: ACLRule) => void;
  updateCallback?: (rule: ACLRule) => void;
}

export const showACLRuleDetailDialog = (
  element: HTMLElement,
  params: ACLRuleDetailDialogParams
): void => {
  fireEvent(element, "show-dialog", {
    dialogTag: "dialog-acl-rule-detail",
    dialogImport: () => import("./dialog-acl-rule-detail"),
    dialogParams: params,
  });
};
