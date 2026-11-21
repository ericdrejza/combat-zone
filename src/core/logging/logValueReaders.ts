import type { JsonValue } from "@core/history/types";

export function stringValue(value: JsonValue | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function stringValues(value: JsonValue | undefined): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function numberValue(value: JsonValue | undefined): number | undefined {
  return typeof value === "number" ? value : undefined;
}

export function objectStringValue(
  value: JsonValue | undefined,
  key: string
): string | undefined {
  return value && !Array.isArray(value) && typeof value === "object"
    ? stringValue(value[key])
    : undefined;
}

export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "Unknown";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}
