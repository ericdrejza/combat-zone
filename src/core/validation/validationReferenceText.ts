import type { ValidationMessage } from "./types";

type ReferenceName = { id: string; name: string; kind: "actor" | "zone" };

/** Keep offset metadata attached to the entity interpolation that produced it. */
export function validationReferenceText(strings: TemplateStringsArray, ...values: Array<string | ReferenceName>): Pick<ValidationMessage, "message" | "references"> {
  let message = strings[0];
  const references: NonNullable<ValidationMessage["references"]> = [];
  values.forEach((value, index) => {
    if (typeof value === "string") message += value;
    else {
      const start = message.length;
      message += value.name;
      references.push({ entityId: value.id, kind: value.kind, start, end: message.length });
    }
    message += strings[index + 1];
  });
  return { message, references };
}
