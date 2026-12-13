import { APP_NAME } from "@leadclaw/core";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{APP_NAME}</h1>
      <p className="max-w-md text-muted-foreground">
        Foundation is in place. The dashboard has not been built yet.
      </p>
      <Button variant="outline" disabled>
        Dashboard coming soon
      </Button>
    </main>
  );
}
