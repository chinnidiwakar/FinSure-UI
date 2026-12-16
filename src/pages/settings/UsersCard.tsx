import { ShieldCheck, Users } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Card } from "@/components/ds/Card";
import { Badge } from "@/components/ds/Badge";
import { useToast } from "@/components/ds/Toast";

export function UsersCard() {
  const { user } = useApp();
  const qc = useQueryClient();
  const { toast } = useToast();

  const isAdmin = user?.role === "admin";

  const { data: persons = [] } = useQuery({
    queryKey: ["persons"],
    queryFn: finosApi.persons,
    enabled: isAdmin,
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      finosApi.setPersonActive(id, active),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["persons"] });
      toast("User updated", "success");
    },
    onError: (err: Error) => toast(err.message || "Failed", "error"),
  });

  const purgeMut = useMutation({
    mutationFn: (id: string) => finosApi.deletePersonData(id),
    onSuccess: (res) => {
      qc.invalidateQueries();
      toast(`Cleared ${res.deleted} records for ${res.person_name}`, "success");
    },
    onError: (err: Error) => toast(err.message || "Failed to clear data", "error"),
  });

  if (!isAdmin) return null;

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Users className="w-4 h-4 text-secondary" />
        <h2 className="text-sm font-medium">Users</h2>
        <Badge variant="neutral" className="ml-auto">Admin</Badge>
      </div>
      <div className="divide-y divide-divider">
        {persons.map((p) => (
          <div key={p.id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-medium truncate">{p.name}</span>
                {p.role === "admin" && <ShieldCheck className="w-3.5 h-3.5 text-primary shrink-0" />}
                {!p.is_active && <Badge variant="destructive" className="text-[10px] py-0">Disabled</Badge>}
              </div>
              <p className="text-[11px] text-secondary truncate">{p.email ?? "no email"}</p>
            </div>
            {p.id !== user?.id && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={toggleMut.isPending}
                  onClick={() => toggleMut.mutate({ id: p.id, active: !p.is_active })}
                  className="px-3 py-1 rounded-lg text-[11px] font-medium bg-container-inset hover:bg-container-inset-hover disabled:opacity-50"
                >
                  {p.is_active ? "Disable" : "Enable"}
                </button>
                <button
                  type="button"
                  disabled={purgeMut.isPending}
                  onClick={() => {
                    if (confirm(`Delete ALL financial data for ${p.name}? This cannot be undone.`)) {
                      purgeMut.mutate(p.id);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  Clear data
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
