import { Eye } from "lucide-react";

export default function PasswordVisibilityButton({ visible, label, onClick }: {
  visible: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="ddp-icon-button ddp-password-toggle" aria-label={label} onClick={onClick}>
      <Eye size={18} strokeWidth={1.5} aria-hidden="true">
        <path className="ddp-eye-slash" data-visible={visible} pathLength="1" d="M3 3l18 18" />
      </Eye>
    </button>
  );
}
