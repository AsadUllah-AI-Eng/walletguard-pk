import { useEffect, useMemo, useReducer } from "react";

export const SPEEDS = [1, 4, 16] as const;
export type Speed = (typeof SPEEDS)[number];

/** One tick every 200 ms; each tick advances `speed` hours, so 1x replays 5 test hours a second. */
export const TICK_MS = 200;

interface PlayerState {
  hour: number;
  playing: boolean;
  speed: Speed;
}

type PlayerAction =
  | { type: "tick" }
  | { type: "play" }
  | { type: "pause" }
  | { type: "restart" }
  | { type: "seek"; hour: number }
  | { type: "speed"; speed: Speed };

/** Hours run 0..totalHours; 0 is the registry as seeded, before the first test hour. */
export function playerReducer(totalHours: number) {
  return (state: PlayerState, action: PlayerAction): PlayerState => {
    switch (action.type) {
      case "tick": {
        if (!state.playing) return state;
        const hour = Math.min(state.hour + state.speed, totalHours);
        // Stops by itself on the last hour, so the summary stays on screen.
        return { ...state, hour, playing: hour < totalHours };
      }
      case "play":
        if (totalHours === 0) return state;
        // Play at the end starts again from the beginning, like a media player.
        return { ...state, playing: true, hour: state.hour >= totalHours ? 0 : state.hour };
      case "pause":
        return { ...state, playing: false };
      case "restart":
        return { ...state, hour: 0, playing: totalHours > 0 };
      case "seek": {
        const hour = Math.min(Math.max(Math.round(action.hour), 0), totalHours);
        return { ...state, hour, playing: state.playing && hour < totalHours };
      }
      case "speed":
        return { ...state, speed: action.speed };
    }
  };
}

export interface ReplayPlayer extends PlayerState {
  atEnd: boolean;
  play: () => void;
  pause: () => void;
  restart: () => void;
  seek: (hour: number) => void;
  setSpeed: (speed: Speed) => void;
}

export function useReplayPlayer(totalHours: number): ReplayPlayer {
  const reducer = useMemo(() => playerReducer(totalHours), [totalHours]);
  const [state, dispatch] = useReducer(reducer, { hour: 0, playing: false, speed: 1 });

  useEffect(() => {
    if (!state.playing) return;
    const timer = window.setInterval(() => dispatch({ type: "tick" }), TICK_MS);
    return () => window.clearInterval(timer);
  }, [state.playing]);

  return useMemo(
    () => ({
      ...state,
      atEnd: state.hour >= totalHours,
      play: () => dispatch({ type: "play" }),
      pause: () => dispatch({ type: "pause" }),
      restart: () => dispatch({ type: "restart" }),
      seek: (hour: number) => dispatch({ type: "seek", hour }),
      setSpeed: (speed: Speed) => dispatch({ type: "speed", speed }),
    }),
    [state, totalHours],
  );
}
