import { Suspense } from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardDescription, CardTitle } from "@/components/ui/card";
import { loadSearchQueries, type StoredSearch } from "@/lib/data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteSearch, setSearchEnabled } from "./actions";
import { SearchForm } from "./search-form";

export default function SearchesPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Search settings"
        title="Searches"
        description="A search names what to look for: the phrases a post must match, what to leave out, how recent it must be, and the lowest score worth your time."
      />
      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-muted" aria-busy="true" aria-label="Loading searches" />}>
          <SearchList />
        </Suspense>
        <SearchForm />
      </div>
    </div>
  );
}

async function SearchList() {
  const supabase = await createSupabaseServerClient();
  const searches = await loadSearchQueries(supabase);

  if (searches.length === 0) {
    return (
      <Card>
        <CardTitle>No searches yet</CardTitle>
        <CardDescription className="mt-2">
          Create your first search. LeadClaw only looks for the searches that are running.
        </CardDescription>
      </Card>
    );
  }

  return (
    <ul className="space-y-4">
      {searches.map((search) => (
        <li key={search.id}>
          <SearchItem search={search} />
        </li>
      ))}
    </ul>
  );
}

function SearchItem({ search }: { readonly search: StoredSearch }) {
  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="truncate font-semibold">{search.name}</h2>
          <p className="text-sm text-muted-foreground">Looks for {search.phrases.join("; ")}</p>
          {search.excludePhrases.length > 0 ? (
            <p className="text-sm text-muted-foreground">Leaves out {search.excludePhrases.join("; ")}</p>
          ) : null}
        </div>
        {search.enabled ? <Badge tone="positive">Running</Badge> : <Badge>Paused</Badge>}
      </div>

      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Newest post</dt>
          <dd>{search.maxAgeHours} hours</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Minimum score</dt>
          <dd>{search.minScore}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Language</dt>
          <dd>{search.language}</dd>
        </div>
      </dl>

      <div className="flex items-center justify-end gap-2">
        <form action={setSearchEnabled.bind(null, search.id, !search.enabled)}>
          <Button type="submit" variant="outline" size="sm">
            {search.enabled ? "Pause" : "Resume"}
          </Button>
        </form>
        <form action={deleteSearch.bind(null, search.id)}>
          <Button type="submit" variant="ghost" size="sm">
            Delete
          </Button>
        </form>
      </div>
    </Card>
  );
}
