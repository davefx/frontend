import type { HomeAssistant } from "../types";

// --- Group / Role types ---

export interface ACLGroup {
  id: string;
  name: string;
  policy: Record<string, unknown>;
  system_generated: boolean;
}

// --- ACL Rule types ---

export type ACLCategory = "entities" | "services" | "automations";

export type ACLTargetType =
  | "entity_ids"
  | "device_ids"
  | "area_ids"
  | "label_ids"
  | "domains"
  | "service_ids"
  | "all";

export type ACLPermission =
  | "read"
  | "control"
  | "edit"
  | "trigger"
  | "manage";

export type ACLEffect = "allow" | "deny";

export interface ACLRule {
  id: string;
  role_id: string;
  category: ACLCategory;
  target_type: ACLTargetType;
  target_id: string | null;
  permission: ACLPermission;
  effect: ACLEffect;
  priority: number;
  conditions: Record<string, unknown> | null;
  created_at: string;
  modified_at: string;
}

// --- Audit types ---

export interface ACLAuditEntry {
  id: string;
  timestamp: string;
  action: string;
  user_id: string | null;
  category: string | null;
  target: string | null;
  permission: string | null;
  result: string | null;
  context: Record<string, unknown> | null;
}

// --- Group / Role API ---

export const fetchACLGroups = (hass: HomeAssistant) =>
  hass.callWS<ACLGroup[]>({ type: "config/auth/group/list" });

export const createACLGroup = (
  hass: HomeAssistant,
  name: string,
  policy: Record<string, unknown>
) =>
  hass.callWS<{ group: ACLGroup }>({
    type: "config/auth/group/create",
    name,
    policy,
  });

export const updateACLGroup = (
  hass: HomeAssistant,
  groupId: string,
  params: { name?: string; policy?: Record<string, unknown> }
) =>
  hass.callWS<{ group: ACLGroup }>({
    ...params,
    type: "config/auth/group/update",
    group_id: groupId,
  });

export const deleteACLGroup = (hass: HomeAssistant, groupId: string) =>
  hass.callWS<undefined>({
    type: "config/auth/group/delete",
    group_id: groupId,
  });

// --- ACL Rule API ---

export const fetchACLRules = (hass: HomeAssistant, roleId?: string) =>
  hass.callWS<ACLRule[]>({
    type: "config/acl/rules/list",
    ...(roleId ? { role_id: roleId } : {}),
  });

export const createACLRule = (
  hass: HomeAssistant,
  params: {
    role_id: string;
    category: ACLCategory;
    target_type: ACLTargetType;
    target_id?: string;
    permission: ACLPermission;
    effect: ACLEffect;
    priority?: number;
    conditions?: Record<string, unknown>;
  }
) =>
  hass.callWS<{ rule: ACLRule }>({
    type: "config/acl/rules/create",
    ...params,
  });

export const updateACLRule = (
  hass: HomeAssistant,
  ruleId: string,
  params: Partial<{
    category: ACLCategory;
    target_type: ACLTargetType;
    target_id: string;
    permission: ACLPermission;
    effect: ACLEffect;
    priority: number;
    conditions: Record<string, unknown>;
  }>
) =>
  hass.callWS<{ rule: ACLRule }>({
    type: "config/acl/rules/update",
    rule_id: ruleId,
    ...params,
  });

export const deleteACLRule = (hass: HomeAssistant, ruleId: string) =>
  hass.callWS<undefined>({
    type: "config/acl/rules/delete",
    rule_id: ruleId,
  });

// --- Effective permissions (debugging) ---

export const fetchEffectivePermissions = (
  hass: HomeAssistant,
  userId: string
) =>
  hass.callWS<Record<string, unknown>>({
    type: "config/acl/effective_permissions",
    user_id: userId,
  });

// --- Audit log API ---

export const fetchACLAuditLog = (
  hass: HomeAssistant,
  params?: { user_id?: string; action?: string; limit?: number }
) =>
  hass.callWS<ACLAuditEntry[]>({
    type: "config/acl/audit/list",
    ...params,
  });

export const clearACLAuditLog = (hass: HomeAssistant) =>
  hass.callWS<undefined>({ type: "config/acl/audit/clear" });
