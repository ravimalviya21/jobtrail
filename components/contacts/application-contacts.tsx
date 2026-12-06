"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Handshake, Link2, Unlink, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ContactFormDialog } from "@/components/contacts/contact-form-dialog";
import { ContactQuickActions } from "@/components/contacts/contact-quick-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { useLookups } from "@/components/providers/lookups-provider";
import { linkContact, unlinkContact } from "@/lib/actions/contacts";
import { CONTACT_ROLE_LABELS, type ContactRole } from "@/lib/constants";
import { formatDateOnly } from "@/lib/format";
import { cn } from "@/lib/utils";

export type LinkedContact = {
  id: string;
  name: string;
  role: ContactRole;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  notes: string | null;
  last_contacted_on: string | null;
  company_id: string | null;
  company: { id: string; name: string } | null;
  is_referrer: boolean;
};

export function ApplicationContacts({
  applicationId,
  companyId,
  contacts,
}: {
  applicationId: string;
  companyId: string;
  contacts: LinkedContact[];
}) {
  const [linking, setLinking] = useState(false);
  const [creating, setCreating] = useState(false);

  const setReferrer = async (c: LinkedContact, is_referrer: boolean) => {
    const res = await linkContact({ application_id: applicationId, contact_id: c.id, is_referrer });
    if (res.ok)
      toast.success(
        is_referrer ? `${c.name} marked as referrer` : `${c.name} is no longer the referrer`,
      );
    else toast.error(res.error);
  };
  const unlink = async (c: LinkedContact) => {
    const res = await unlinkContact({ application_id: applicationId, contact_id: c.id });
    if (res.ok) toast.success(`Unlinked ${c.name}`);
    else toast.error(res.error);
  };

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => setLinking(true)}>
          <Link2 className="size-4" aria-hidden /> Link existing
        </Button>
        <Button size="sm" onClick={() => setCreating(true)}>
          <UserPlus className="size-4" aria-hidden /> New contact
        </Button>
      </div>
      {contacts.length === 0 ? (
        <EmptyState
          title="No contacts linked"
          description="Link the recruiter, referrer or hiring manager for this application."
        />
      ) : (
        <ul className="divide-y rounded-lg border">
          {contacts.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {c.name}
                  <Badge variant="outline">{CONTACT_ROLE_LABELS[c.role]}</Badge>
                  {c.is_referrer ? (
                    <Badge className="gap-1">
                      <Handshake className="size-3" aria-hidden /> Referred me
                    </Badge>
                  ) : null}
                </p>
                <p className="text-sm text-muted-foreground">
                  {[
                    c.company?.name,
                    c.email,
                    c.last_contacted_on && `last contacted ${formatDateOnly(c.last_contacted_on)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "No details"}
                </p>
              </div>
              <ContactQuickActions
                contact={c}
                extraMenu={
                  <>
                    <DropdownMenuItem onSelect={() => void setReferrer(c, !c.is_referrer)}>
                      <Handshake className="size-4" aria-hidden />{" "}
                      {c.is_referrer ? "Unmark referrer" : "Mark as referrer"}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => void unlink(c)}>
                      <Unlink className="size-4" aria-hidden /> Unlink from application
                    </DropdownMenuItem>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      <LinkContactDialog
        open={linking}
        onOpenChange={setLinking}
        applicationId={applicationId}
        companyId={companyId}
        linkedIds={contacts.map((c) => c.id)}
      />
      <ContactFormDialog
        open={creating}
        onOpenChange={setCreating}
        defaultCompanyId={companyId}
        onSaved={async (row) => {
          const res = await linkContact({
            application_id: applicationId,
            contact_id: row.id,
            is_referrer: false,
          });
          if (!res.ok) toast.error(res.error);
        }}
      />
    </div>
  );
}

function LinkContactDialog({
  open,
  onOpenChange,
  applicationId,
  companyId,
  linkedIds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  companyId: string;
  linkedIds: string[];
}) {
  const { contacts, companies } = useLookups();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [contactId, setContactId] = useState("");
  const [referrer, setReferrer] = useState(false);
  const [busy, setBusy] = useState(false);
  const companyName = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const available = contacts.filter((c) => !linkedIds.includes(c.id));
  const sameCompany = available.filter((c) => c.company_id === companyId);
  const others = available.filter((c) => c.company_id !== companyId);
  const selected = contacts.find((c) => c.id === contactId);

  const submit = async () => {
    if (!contactId) return;
    setBusy(true);
    const res = await linkContact({
      application_id: applicationId,
      contact_id: contactId,
      is_referrer: referrer,
    });
    setBusy(false);
    if (!res.ok) return toast.error(res.error);
    toast.success(`Linked ${selected?.name ?? "contact"}`);
    setContactId("");
    setReferrer(false);
    onOpenChange(false);
  };

  const item = (c: (typeof contacts)[number]) => (
    <CommandItem
      key={c.id}
      value={`${c.name} ${c.id}`}
      onSelect={() => {
        setContactId(c.id);
        if (c.role === "referrer") setReferrer(true);
        setPickerOpen(false);
      }}
    >
      <Check
        className={cn("size-4", contactId === c.id ? "opacity-100" : "opacity-0")}
        aria-hidden
      />
      <span className="truncate">{c.name}</span>
      <span className="ml-auto truncate text-xs text-muted-foreground">
        {CONTACT_ROLE_LABELS[c.role]}
        {c.company_id ? ` · ${companyName.get(c.company_id) ?? ""}` : ""}
      </span>
    </CommandItem>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Link a contact</DialogTitle>
          <DialogDescription>Contacts at this company are listed first.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="link-contact">Contact</Label>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  id="link-contact"
                  variant="outline"
                  role="combobox"
                  aria-expanded={pickerOpen}
                  className={cn(
                    "w-full justify-between font-normal",
                    !selected && "text-muted-foreground",
                  )}
                >
                  <span className="truncate">{selected?.name ?? "Choose a contact…"}</span>
                  <ChevronsUpDown className="size-4 opacity-50" aria-hidden />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search contacts…" />
                  <CommandList>
                    <CommandEmpty>No contacts found. Create one instead.</CommandEmpty>
                    {sameCompany.length ? (
                      <CommandGroup heading="This company">{sameCompany.map(item)}</CommandGroup>
                    ) : null}
                    {others.length ? (
                      <CommandGroup heading="Everyone else">{others.map(item)}</CommandGroup>
                    ) : null}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="link-referrer"
              checked={referrer}
              onCheckedChange={(v) => setReferrer(v === true)}
            />
            <Label htmlFor="link-referrer">They referred me for this role</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!contactId || busy}>
            {busy ? "Linking…" : "Link contact"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
