"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/form/select-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ApplicationFormDialog } from "@/components/applications/application-form-dialog";
import { deleteApplications, updateApplicationStatus } from "@/lib/actions/applications";
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from "@/lib/constants";
import type { Tables } from "@/lib/database.types";

export function ApplicationActions({ application }: { application: Tables<"applications"> }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<ApplicationStatus>(application.status);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-44">
        <SelectField
          id="detail-status"
          value={status}
          onChange={async (v) => {
            const prev = status;
            setStatus(v as ApplicationStatus);
            const res = await updateApplicationStatus({ id: application.id, status: v });
            if (!res.ok) {
              setStatus(prev);
              toast.error(res.error);
            } else toast.success(`Moved to ${STATUS_LABELS[v as ApplicationStatus]}`);
          }}
          options={APPLICATION_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
        />
      </div>
      <Button variant="outline" onClick={() => setEditing(true)}>
        <Pencil className="size-4" aria-hidden /> Edit
      </Button>
      <ConfirmDialog
        title="Delete this application?"
        description="Its interview rounds, linked contacts and status history are deleted too."
        onConfirm={async () => {
          const res = await deleteApplications({ ids: [application.id] });
          if (!res.ok) {
            toast.error(res.error);
            return false;
          }
          toast.success("Application deleted");
          router.push("/app/applications");
        }}
        trigger={
          <Button variant="outline" aria-label="Delete application">
            <Trash2 className="size-4" aria-hidden />
          </Button>
        }
      />
      <ApplicationFormDialog application={application} open={editing} onOpenChange={setEditing} />
    </div>
  );
}
