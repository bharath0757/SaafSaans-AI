import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** Delay before the entrance starts, to stagger neighbouring sections. */
  delayMs?: number;
  className?: string;
};

/**
 * Fades and lifts its content into place once. Ends in the normal state when the
 * visitor prefers reduced motion. Use for client-rendered sections only: the delay is
 * applied as an inline style, which the production CSP allows from client code.
 */
export function Reveal({ children, delayMs = 0, className = "" }: Props) {
  return (
    <div className={`animate-rise ${className}`} style={{ animationDelay: `${delayMs}ms` }}>
      {children}
    </div>
  );
}
