import { animate, useReducedMotionConfig } from "framer-motion";
import { useEffect, useState } from "react";

interface CountUpProps {
  value: number;
  format: (value: number) => string;
  durationSeconds?: number;
}

/**
 * Animates from 0 to `value`. The animated text is hidden from assistive technology and a
 * screen-reader copy always holds the final value, so nobody hears intermediate numbers.
 */
export function CountUp({ value, format, durationSeconds = 1.2 }: CountUpProps) {
  const reduceMotion = useReducedMotionConfig();
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const controls = animate(0, value, {
      duration: durationSeconds,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: setDisplay,
    });
    return () => controls.stop();
  }, [value, durationSeconds, reduceMotion]);

  return (
    <>
      <span aria-hidden="true" data-testid="count-up-visual">
        {format(reduceMotion ? value : display)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
