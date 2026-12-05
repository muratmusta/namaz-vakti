import * as SwitchPrimitive from '@radix-ui/react-switch';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel: string;
}

/**
 * Radix UI tabanlı erişilebilir ve pürüzsüz anahtar (Switch) bileşeni.
 */
export function Switch({ checked, onCheckedChange, disabled = false, ariaLabel }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-45"
      style={{
        backgroundColor: checked ? 'var(--accent)' : 'var(--surface-subtle)',
        borderColor: checked ? 'var(--accent-ring)' : 'var(--border-strong)',
      }}
    >
      <SwitchPrimitive.Thumb
        className="pointer-events-none block h-4.5 w-4.5 rounded-full shadow-sm transition-transform duration-200"
        style={{
          backgroundColor: checked ? 'var(--accent-fg)' : 'var(--text-2)',
          transform: checked ? 'translateX(22px)' : 'translateX(3px)',
        }}
      />
    </SwitchPrimitive.Root>
  );
}
