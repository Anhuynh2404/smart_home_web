import { Loader2, Lock, Power } from 'lucide-react';
import { cn } from '@/shared/utilities/format';

interface SlidePowerSwitchProps {
  isOn: boolean;
  disabled?: boolean;
  loading?: boolean;
  readOnlyLock?: boolean;
  ariaLabel: string;
  onToggle?: () => void;
}

function ChevronTrackSvg({ direction }: { direction: 'right' | 'left' }) {
  return (
    <svg
      viewBox="0 0 56 14"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(
        'h-3 w-12 shrink-0 select-none text-gray-400/70 dark:text-gray-400/50',
        direction === 'left' && 'rotate-180'
      )}
    >
      <path
        d="M6 2.5L10.5 7L6 11.5M19 2.5L23.5 7L19 11.5M32 2.5L36.5 7L32 11.5M45 2.5L49.5 7L45 11.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Tactile chunky slide-track power switch (h-11 / max-w-[168px]):
 * - OFF: Deep forest teal (#1A4D43) 36x36 rounded-lg button on left + centered `>>>>` chevrons.
 * - ON:  Crisp crimson red (#C81E1E) 36x36 rounded-lg button on right + centered `<<<<` chevrons.
 * - LOCK (MVP Read-only): Deep teal 36x36 lock button on left; non-interactive per SYS-FR-017.
 */
export function SlidePowerSwitch({
  isOn,
  disabled,
  loading,
  readOnlyLock,
  ariaLabel,
  onToggle,
}: SlidePowerSwitchProps) {
  if (readOnlyLock) {
    return (
      <div
        aria-label={ariaLabel}
        className="flex h-11 w-full max-w-[168px] items-center justify-between rounded-xl bg-[#ECEFF2] p-1 dark:bg-[#22353D]"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1A4D43] text-white shadow-sm">
          <Lock className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </span>
        <span className="flex flex-1 select-none items-center justify-center">
          <ChevronTrackSvg direction="right" />
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-busy={loading || undefined}
      aria-label={ariaLabel}
      data-power={isOn ? 'ON' : 'OFF'}
      data-pending={loading ? 'true' : undefined}
      disabled={disabled || loading}
      onClick={onToggle}
      className={cn(
        'group flex h-11 w-full max-w-[168px] items-center justify-between rounded-xl bg-[#ECEFF2] p-1 transition-all duration-200 ease-out hover:bg-[#E3E7EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A4D43] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#22353D] dark:hover:bg-[#2A404A] dark:focus-visible:ring-[#2D8A78]',
        isOn ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      <span
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white shadow-sm transition-transform duration-200 ease-out',
          isOn ? 'bg-[#C81E1E]' : 'bg-[#1A4D43] dark:bg-[#2D8A78]'
        )}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
        ) : (
          <Power className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        )}
      </span>
      <span className="flex flex-1 select-none items-center justify-center">
        <ChevronTrackSvg direction={isOn ? 'left' : 'right'} />
      </span>
    </button>
  );
}
