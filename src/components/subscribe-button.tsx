import { useState } from "react";
import { CalendarPlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

/** Subscribes to the feed at `url`, which must be absolute. */
export function SubscribeButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const webcal = url.replace(/^https?:/, "webcal:");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      prompt("Copy the feed link:", url);
    }
  };
  return (
    <Popover onOpenChange={() => setCopied(false)}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="lg">
          <CalendarPlusIcon /> Subscribe
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Subscribe to the calendar">
        <PopoverHeader>
          <PopoverTitle>Subscribe to the calendar</PopoverTitle>
          <PopoverDescription>
            Top picks and events we follow, kept up to date.
          </PopoverDescription>
        </PopoverHeader>
        <Button asChild variant="outline" size="lg">
          <a
            href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`}
            target="_blank"
            rel="noreferrer"
          >
            Google Calendar
          </a>
        </Button>
        <Button asChild variant="outline" size="lg">
          <a href={webcal}>Apple Calendar or Outlook</a>
        </Button>
        <Button variant="outline" size="lg" onClick={copy}>
          <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
        </Button>
      </PopoverContent>
    </Popover>
  );
}
