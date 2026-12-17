import { Trash2 } from "lucide-react";

import { usePersistence } from "@ui/persistence/PersistenceProvider";

type PropertiesDeleteButtonProps = {
  entity: "actor" | "zone";
  onDelete: () => void;
};

export function PropertiesDeleteButton({ entity, onDelete }: PropertiesDeleteButtonProps) {
  const { readOnly } = usePersistence();

  return (
    <button
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-700 enabled:hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-800 dark:bg-red-950 dark:text-red-500 dark:enabled:hover:bg-red-900 dark:focus-visible:ring-red-500"
      disabled={readOnly}
      onClick={onDelete}
      type="button"
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" />
      Delete {entity}
    </button>
  );
}
