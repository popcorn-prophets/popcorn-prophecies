import { ListFilterIcon, SearchIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { CHOICES, type Choice, type Filters } from "@/lib/filters";

/** Radix selects can't use an empty value. */
const ANY = "any";

const LABELS: Record<Choice, string> = {
  type: "Type",
  mode: "Format",
  place: "Location",
  status: "Status",
};
const OPTIONS: Record<Choice, Record<string, string>> = {
  type: { hackathon: "Hackathon", ctf: "CTF", contest: "Contest" },
  mode: { online: "Online", "in-person": "In-person", hybrid: "Hybrid" },
  place: {
    local: "Nearby",
    online: "Online",
    domestic: "In the country",
    abroad: "Abroad",
    unknown: "Unknown",
  },
  status: { none: "Not set" },
};
/** Shortcuts for common filters, as `choice:value`. */
const SHORTCUTS = {
  "place:local": "Nearby",
  "place:online": "Online",
  "type:hackathon": "Hackathons",
  "type:ctf": "CTFs",
  "status:interested": "Interested",
};

type Props = {
  filters: Filters;
  statuses: string[];
  onChange: (change: Partial<Filters>) => void;
};

export function EventFilters({ filters, statuses, onChange }: Props) {
  const active = Object.keys(SHORTCUTS).filter((key) => {
    const [name, value] = key.split(":") as [Choice, string];
    return filters[name] === value;
  });
  function changeShortcuts(next: string[]) {
    const added = next.find((key) => !active.includes(key));
    const removed = active.find((key) => !next.includes(key));
    const [name, value] = (added ?? removed)!.split(":") as [Choice, string];
    onChange({ [name]: added ? value : "" });
  }
  const count =
    CHOICES.filter((name) => filters[name]).length + Number(filters.excluded);
  const options = {
    ...OPTIONS,
    status: {
      ...OPTIONS.status,
      ...Object.fromEntries(statuses.map((status) => [status, status])),
    },
  };

  return (
    <>
      <div className="relative min-w-52 flex-1 max-sm:basis-full">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search events"
          placeholder="Search events"
          className="h-9 pl-9"
          value={filters.q}
          onChange={(event) => onChange({ q: event.target.value })}
        />
      </div>
      <ToggleGroup
        type="multiple"
        variant="outline"
        size="lg"
        spacing={1.5}
        aria-label="Quick filters"
        className="flex-wrap"
        value={active}
        onValueChange={changeShortcuts}
      >
        {Object.entries(SHORTCUTS).map(([key, label]) => (
          <ToggleGroupItem
            key={key}
            value={key}
            className="data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="lg">
            <ListFilterIcon />
            Filters
            {count > 0 && <Badge variant="secondary">{count}</Badge>}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          aria-label="Filters"
          align="end"
          className="grid w-80 grid-cols-2 gap-4 p-4"
        >
          {CHOICES.map((name) => (
            <div key={name} className="space-y-1.5">
              <Label htmlFor={`filter-${name}`}>{LABELS[name]}</Label>
              <Select
                value={filters[name] || ANY}
                onValueChange={(value) =>
                  onChange({ [name]: value === ANY ? "" : value })
                }
              >
                <SelectTrigger id={`filter-${name}`} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value={ANY}>Any</SelectItem>
                  {Object.entries(options[name]).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
          <Label className="col-span-2">
            <Checkbox
              checked={filters.excluded}
              onCheckedChange={(checked) =>
                onChange({ excluded: checked === true })
              }
            />
            Show events we can't join
          </Label>
        </PopoverContent>
      </Popover>
    </>
  );
}
