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
      viewBox="0 0 44 12"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(
        'h-2.5 w-10 shrink-0 text-[#9CA3AF] dark:text-[#6B7280] opacity-70',
        direction === 'left' && 'rotate-180'
      )}
    >
      <path
        d="M5 2L9 6L5 10M15 2L19 6L15 10M25 2L29 6L25 10M35 2L39 6L35 10"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Custom rectangular slide-track power switch matching the reference Smart Home dashboard:
 * - OFF: Deep forest teal (#1A4D43) rounded-md power button on the left + single-line `>>>>` chevrons.
 * - ON:  Crisp crimson red (#C81E1E) rounded-md power button on the right + single-line `<<<<` chevrons.
 * - LOCK (MVP Read-only): Deep teal lock icon on the left; strictly non-interactive for SYS-FR-017.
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
        className="flex h-8 w-full items-center justify-between rounded-[8px] bg-[#EEF1F3] p-1 dark:bg-[#22353D]"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[#1A4D43] text-white shadow-sm">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="flex flex-1 items-center justify-center">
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
        'group flex h-8 w-full items-center justify-between rounded-[8px] bg-[#EEF1F3] p-1 transition-all duration-200 ease-out hover:bg-[#E4E9EC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A4D43] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#22353D] dark:hover:bg-[#2A404A] dark:focus-visible:ring-[#2D8A78]',
        isOn ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      <span
        className={cn(
          'flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-white shadow-sm transition-all duration-200 ease-out',
          isOn ? 'bg-[#C81E1E]' : 'bg-[#1A4D43] dark:bg-[#2D8A78]'
        )}
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Power className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </span>
      <span className="flex flex-1 items-center justify-center">
        <ChevronTrackSvg direction={isOn ? 'left' : 'right'} />
      </span>
    </button>
  );
}
