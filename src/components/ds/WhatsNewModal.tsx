import { Sparkles } from "lucide-react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { APP_RELEASE } from "@/lib/releaseNotes";

export function WhatsNewModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={APP_RELEASE.title}
      subtitle={APP_RELEASE.subtitle}
      size="lg"
      footer={
        <Button type="button" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="rounded-xl bg-container-inset border border-border-subdued p-1.5">
        <div className="bg-container rounded-lg border border-border-subdued divide-y divide-divider">
          {APP_RELEASE.highlights.map((highlight) => (
            <div key={highlight.title} className="flex items-start gap-3 px-3.5 py-3">
              <span className="w-7 h-7 rounded-full bg-success/10 text-success flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <div className="text-bodySm font-medium text-primary">{highlight.title}</div>
                <div className="text-xs text-secondary mt-0.5 leading-relaxed">
                  {highlight.description}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="text-micro text-subdued">Version {APP_RELEASE.version}</p>
    </Modal>
  );
}
