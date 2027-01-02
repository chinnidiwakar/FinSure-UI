import { useState } from "react";
import { Plus, Tag, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { finosApi } from "@/api/client";
import type { TagRead } from "@/api/types";
import { Button } from "@/components/ds/Button";
import { Card } from "@/components/ds/Card";
import { Input, Label } from "@/components/ds/Field";
import { useToast } from "@/components/ds/Toast";
import { TagChip } from "@/components/ds/TagChip";
import { cn } from "@/lib/cn";
import { TAG_COLOR_OPTIONS } from "@/lib/tagColor";

function ColorPalette({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (hex: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        title="No colour"
        onClick={() => onChange(null)}
        className={cn(
          "w-5 h-5 rounded-full border border-divider bg-container-inset",
          !value && "ring-2 ring-primary/50 ring-offset-1 ring-offset-container"
        )}
      />
      {TAG_COLOR_OPTIONS.map((c) => (
        <button
          key={c.hex}
          type="button"
          title={c.name}
          onClick={() => onChange(c.hex)}
          className={cn(
            "w-5 h-5 rounded-full border border-transparent",
            value?.toLowerCase() === c.hex || value?.toLowerCase() === c.name
              ? "ring-2 ring-primary/60 ring-offset-1 ring-offset-container"
              : "hover:border-divider"
          )}
          style={{ backgroundColor: c.hex }}
        />
      ))}
    </div>
  );
}

function TagRow({ tag }: { tag: TagRead }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState<string | null>(tag.color);

  const updateMut = useMutation({
    mutationFn: () => finosApi.updateTag(tag.id, { name: name.trim(), color }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tags"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      setEditing(false);
      toast("Tag updated", "success");
    },
    onError: (err: Error) => toast(err.message || "Could not update tag", "error"),
  });
  const deleteMut = useMutation({
    mutationFn: () => finosApi.deleteTag(tag.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tags"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
      toast(`Deleted #${tag.name}`, "success");
    },
    onError: (err: Error) => toast(err.message || "Could not delete tag", "error"),
  });

  return (
    <div className="py-2.5 first:pt-0 last:pb-0">
      {editing ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) updateMut.mutate();
          }}
        >
          <div className="flex gap-2 items-center">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tag name"
              className="max-w-[220px]"
            />
            <TagChip name={name.trim() || tag.name} color={color} />
          </div>
          <ColorPalette value={color} onChange={setColor} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={!name.trim() || updateMut.isPending}>
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setName(tag.name);
                setColor(tag.color);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <TagChip name={tag.name} color={tag.color} />
            <span className="text-mini text-secondary">
              {tag.txn_count} transaction{tag.txn_count === 1 ? "" : "s"}
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="text-mini text-secondary hover:text-primary px-2 py-1 rounded-lg hover:bg-container-hover"
            >
              Edit
            </button>
            <button
              type="button"
              aria-label={`Delete ${tag.name}`}
              onClick={() => {
                if (window.confirm(`Delete tag #${tag.name}? It will be removed from all transactions.`)) {
                  deleteMut.mutate();
                }
              }}
              className="p-1.5 rounded-lg text-secondary hover:text-destructive hover:bg-destructive/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TagsCard() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: tags = [] } = useQuery({ queryKey: ["tags"], queryFn: finosApi.tags });
  const [name, setName] = useState("");
  const [color, setColor] = useState<string | null>(TAG_COLOR_OPTIONS[0].hex);

  const createMut = useMutation({
    mutationFn: () => finosApi.createTag({ name: name.trim(), color }),
    onSuccess: (created) => {
      setName("");
      qc.invalidateQueries({ queryKey: ["tags"] });
      toast(`Added #${created.name}`, "success");
    },
    onError: (err: Error) => toast(err.message || "Could not create tag", "error"),
  });

  return (
    <Card className="p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Tag className="w-4 h-4 text-secondary" />
        <h2 className="text-sm font-medium">Tags</h2>
      </div>
      <p className="text-xs text-secondary -mt-1">
        Coloured labels for transactions. Rename, recolour or delete them here; assign them per
        transaction in the transaction detail.
      </p>
      {tags.length > 0 && (
        <div className="divide-y divide-divider">
          {tags.map((t) => (
            <TagRow key={t.id} tag={t} />
          ))}
        </div>
      )}
      <form
        className="space-y-2 pt-1 border-t border-divider"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) createMut.mutate();
        }}
      >
        <Label>New tag</Label>
        <div className="flex gap-2 items-center">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. trip, reimbursable"
            className="max-w-[240px]"
            maxLength={60}
          />
          <TagChip name={name.trim() || "preview"} color={color} />
          <Button type="submit" size="sm" variant="secondary" disabled={!name.trim() || createMut.isPending}>
            <Plus className="w-3 h-3 mr-1" />
            Add tag
          </Button>
        </div>
        <ColorPalette value={color} onChange={setColor} />
      </form>
    </Card>
  );
}
