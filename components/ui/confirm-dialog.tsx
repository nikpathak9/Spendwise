"use client";
import Modal from "./modal";
type ConfirmDialogProps = {
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};
export default function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  busy = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Modal title={title} onClose={busy ? () => {} : onClose}>
      <p className="modal-description">{children}</p>
      <div className="modal-actions">
        <button className="button secondary" onClick={onClose} disabled={busy}>
          {" "}
          {cancelLabel}{" "}
        </button>
        <button className="button danger" disabled={busy} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
