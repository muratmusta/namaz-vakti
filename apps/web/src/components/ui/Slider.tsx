import * as SliderPrimitive from '@radix-ui/react-slider';

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  ariaLabel: string;
  onValueChange: (value: number) => void;
}

/**
 * Radix UI tabanlı hassas kaydırıcı (Slider) bileşeni.
 */
export function Slider({
  value,
  min,
  max,
  step = 1,
  disabled = false,
  ariaLabel,
  onValueChange,
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      value={[value]}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      aria-label={ariaLabel}
      onValueChange={(values) => {
        const next = values[0];
        if (typeof next === 'number') {
          onValueChange(next);
        }
      }}
      className="relative flex h-5 w-full touch-none select-none items-center disabled:opacity-40"
    >
      <SliderPrimitive.Track
        className="relative h-1.5 w-full grow overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--surface-subtle)' }}
      >
        <SliderPrimitive.Range
          className="absolute h-full rounded-full"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        className="block h-4 w-4 cursor-pointer rounded-full border-2 shadow-md transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2"
        style={{
          backgroundColor: 'var(--text-1)',
          borderColor: 'var(--accent)',
        }}
      />
    </SliderPrimitive.Root>
  );
}
