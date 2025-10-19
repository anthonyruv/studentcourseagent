"use client";

import { cn } from "@/lib/utils";
import { ExternalLink } from "lucide-react";

export interface Source {
  title: string;
  url: string;
  snippet?: string;
}

interface SourcesProps {
  sources: Source[];
  className?: string;
}

export function Sources({ sources, className }: SourcesProps) {
  if (!sources || sources.length === 0) return null;

  return (
    <div className={cn("space-y-2", className)}>
      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Sources
      </div>
      <div className="space-y-1.5">
        {sources.map((source, index) => (
          <a
            key={index}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "flex items-start gap-2 rounded-md border border-border/50 bg-muted/30 p-2.5 text-sm transition-all hover:border-border hover:bg-muted/50 hover:shadow-sm"
            )}
          >
            <ExternalLink className="h-3.5 w-3.5 flex-shrink-0 mt-0.5 text-muted-foreground" />
            <div className="flex-1 space-y-1">
              <div className="font-medium text-foreground line-clamp-1">
                {source.title}
              </div>
              {source.snippet && (
                <div className="text-xs text-muted-foreground line-clamp-2">
                  {source.snippet}
                </div>
              )}
              <div className="text-xs text-muted-foreground/70 truncate">
                {source.url}
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
