"use client";

import { useState } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLookups } from "@/components/providers/lookups-provider";
import { cn } from "@/lib/utils";

export type CompanyChoice = { company_id: string; new_company_name: string };

/** Pick an existing company or type a new name to create it inline. */
export function CompanyCombobox({
  id,
  value,
  onChange,
  invalid,
}: {
  id: string;
  value: CompanyChoice;
  onChange: (v: CompanyChoice) => void;
  invalid?: boolean;
}) {
  const { companies } = useLookups();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = companies.find((c) => c.id === value.company_id);
  const label = selected?.name ?? (value.new_company_name ? `${value.new_company_name} (new)` : "");
  const term = search.trim();
  const exact = companies.some((c) => c.name.toLowerCase() === term.toLowerCase());

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          className={cn("w-full justify-between font-normal", !label && "text-muted-foreground")}
        >
          <span className="truncate">{label || "Select or create a company…"}</span>
          <ChevronsUpDown className="size-4 opacity-50" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command>
          <CommandInput
            placeholder="Search or type a new name…"
            value={search}
            onValueChange={setSearch}
          />
          <CommandList>
            <CommandEmpty>{term ? "No match." : "No companies yet. Type a name."}</CommandEmpty>
            {term && !exact ? (
              <CommandGroup>
                <CommandItem
                  value={`__create__${term}`}
                  onSelect={() => {
                    onChange({ company_id: "", new_company_name: term });
                    setOpen(false);
                  }}
                >
                  <Plus className="size-4" aria-hidden /> Create “{term}”
                </CommandItem>
              </CommandGroup>
            ) : null}
            <CommandGroup heading="Companies">
              {companies.map((c) => (
                <CommandItem
                  key={c.id}
                  value={c.name}
                  onSelect={() => {
                    onChange({ company_id: c.id, new_company_name: "" });
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "size-4",
                      c.id === value.company_id ? "opacity-100" : "opacity-0",
                    )}
                    aria-hidden
                  />
                  {c.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
