import type { ReactNode } from "react";
import { cn } from "cn";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";

/** Uma seção da página: título, uma linha de ajuda e o conteúdo. */
export function Section({
  id,
  title,
  help,
  children,
}: {
  id: string;
  title: string;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card aria-labelledby={id} role="region" className="gap-5 py-6">
      <CardHeader className="px-5 md:px-6">
        <CardTitle id={id} className="text-xl font-bold">
          {title}
        </CardTitle>
        {help && <CardDescription>{help}</CardDescription>}
      </CardHeader>
      <CardContent className="px-5 md:px-6">{children}</CardContent>
    </Card>
  );
}

/** Mensagem calma para quando não há dados ou algo não carregou. */
export function Notice({
  children,
  tone = "empty",
}: {
  children: ReactNode;
  tone?: "empty" | "warning";
}) {
  return (
    <p
      className={cn(
        "rounded-lg px-4 py-3 text-sm",
        tone === "empty" ? "bg-muted text-muted-foreground" : "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </p>
  );
}

/** Barra horizontal simples (0 a 100%). */
export function Bar({ percent, className }: { percent: number; className?: string }) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div className="bg-muted h-3 w-full overflow-hidden rounded-full" aria-hidden="true">
      <div
        className={cn("bg-primary h-full rounded-full", className)}
        style={{ width: `${width}%`, minWidth: width > 0 ? "0.5rem" : 0 }}
      />
    </div>
  );
}

/** "1 pessoa" / "3 pessoas" */
export function plural(count: number, one: string, many: string) {
  return `${count.toLocaleString("pt-BR")} ${count === 1 ? one : many}`;
}
