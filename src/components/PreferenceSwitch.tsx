"use client";

export default function PreferenceSwitch({ label, checked, onChange, disabled }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <input className="ddp-switch" type="checkbox" role="switch" aria-label={label}
      checked={checked} disabled={disabled} onChange={event => onChange(event.currentTarget.checked)} />
  );
}
