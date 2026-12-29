import {
  Item,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import type { YearlyEvent } from "@/lib/view";

const monthName = (month: number) =>
  new Date(Date.UTC(2000, month - 1)).toLocaleDateString("en-US", {
    month: "long",
    timeZone: "UTC",
  });

export function YearlyEvents({
  events,
  editUrl,
}: {
  events: YearlyEvent[];
  editUrl: string;
}) {
  return (
    <section aria-labelledby="yearly">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="yearly" className="text-lg font-semibold">
          Back every year
        </h2>
        <a
          href={editUrl}
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Edit list
        </a>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {events.map(({ name, url, opens, note }) => (
          <Item key={name} asChild variant="outline" className="items-start">
            <li>
              <ItemContent>
                <ItemTitle className="line-clamp-none">
                  <h3>
                    {url ? (
                      <a
                        href={url}
                        className="underline-offset-4 hover:underline"
                      >
                        {name}
                      </a>
                    ) : (
                      name
                    )}
                  </h3>
                </ItemTitle>
                <ItemDescription className="line-clamp-none">
                  {opens.length
                    ? `Usually opens in ${opens.map(monthName).join(" or ")}`
                    : "Registration month unknown"}
                </ItemDescription>
                {note && (
                  <ItemDescription className="line-clamp-none">
                    {note}
                  </ItemDescription>
                )}
              </ItemContent>
            </li>
          </Item>
        ))}
      </ul>
    </section>
  );
}
