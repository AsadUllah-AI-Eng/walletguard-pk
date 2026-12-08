import { animate, useReducedMotionConfig } from "framer-motion";
import { useEffect, useRef, useState } from "react";

interface TweenNumberProps {
  value: number;
  format: (value: number) => string;
  durationSeconds?: number;
}

/**
 * Like CountUp, but animates from the value currently shown, so a counter that keeps changing
 * (the replay) glides between values instead of restarting at 0. The screen-reader copy always
 * holds the exact value.
 */
export function TweenNumber({ value, format, durationSeconds = 0.18 }: TweenNumberProps) {
  const reduceMotion = useReducedMotionConfig();
  const [display, setDisplay] = useState(value);
  const shown = useRef(value);

  useEffect(() => {
    if (reduceMotion) return;
    const controls = animate(shown.current, value, {
      duration: durationSeconds,
      ease: "easeOut",
      onUpdate: (latest) => {
        shown.current = latest;
        setDisplay(latest);
      },
    });
    return () => controls.stop();
  }, [value, durationSeconds, reduceMotion]);

  return (
    <>
      <span aria-hidden="true" data-testid="tween-visual">
        {format(reduceMotion ? value : display)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}
