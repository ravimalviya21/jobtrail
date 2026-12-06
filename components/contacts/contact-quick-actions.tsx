"use client";

import { useState } from "react";
import {
  CalendarCheck,
  Copy,
  ExternalLink,
  Mail,
  MoreHorizontal,
  Pencil,
  Phone,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ContactFormDialog, type ContactFormData } from "@/components/contacts/contact-form-dialog";
import { deleteContact, markContacted } from "@/lib/actions/contacts";
import { todayISO } from "@/lib/format";

/** Email / LinkedIn / call shortcuts plus a menu with mark-contacted, edit and delete. */
export function ContactQuickActions({
  contact,
  extraMenu,
}: {
  contact: ContactFormData;
  extraMenu?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const icon = (label: string, href: string, Icon: typeof Mail, external = false) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild variant="ghost" size="icon" className="size-8">
          <a
            href={href}
            aria-label={label}
            {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
          >
            <Icon className="size-4" />
          </a>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className="flex items-center">
      {contact.email ? icon(`Email ${contact.name}`, `mailto:${contact.email}`, Mail) : null}
      {contact.linkedin_url
        ? icon("Open LinkedIn profile", contact.linkedin_url, ExternalLink, true)
        : null}
      {contact.phone
        ? icon(`Call ${contact.name}`, `tel:${contact.phone.replace(/[^\d+]/g, "")}`, Phone)
        : null}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={`More actions for ${contact.name}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={async () => {
              const res = await markContacted({ id: contact.id, on: todayISO() });
              if (res.ok) toast.success(`Marked ${contact.name} as contacted today`);
              else toast.error(res.error);
            }}
          >
            <CalendarCheck className="size-4" aria-hidden /> Mark contacted today
          </DropdownMenuItem>
          {contact.email ? (
            <DropdownMenuItem
              onSelect={async () => {
                await navigator.clipboard.writeText(contact.email!);
                toast.success("Email copied");
              }}
            >
              <Copy className="size-4" aria-hidden /> Copy email
            </DropdownMenuItem>
          ) : null}
          {extraMenu}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setEditing(true)}>
            <Pencil className="size-4" aria-hidden /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ContactFormDialog contact={contact} open={editing} onOpenChange={setEditing} />
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${contact.name}?`}
        description="They're also unlinked from any applications."
        onConfirm={async () => {
          const res = await deleteContact({ id: contact.id });
          if (!res.ok) {
            toast.error(res.error);
            return false;
          }
          toast.success("Contact deleted");
        }}
      />
    </div>
  );
}
