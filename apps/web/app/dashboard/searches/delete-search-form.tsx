"use client";

import { Button } from "@/components/ui/button";
import { deleteSearch } from "./actions";

/** Deletes a search after the member confirms. Deleting cannot be undone, so the browser asks first. */
export function DeleteSearchForm({ id, name }: { readonly id: string; readonly name: string }) {
  return (
    <form
      action={deleteSearch.bind(null, id)}
      onSubmit={(event) => {
        if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) event.preventDefault();
      }}
    >
      <Button type="submit" variant="ghost" size="sm">
        Delete
      </Button>
    </form>
  );
}
