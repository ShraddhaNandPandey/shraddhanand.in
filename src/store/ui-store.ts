"use client";

import { create } from "zustand";

export type LearningTierFilter = "all" | "free" | "subscriber" | "bookmarked";

/**
 * Cross-island UI state (AD-10): command palette and
 * Daily Learning focused navbar search / topic / tier filter / OTP auth modal state.
 * localStorage is NOT used here — these are ephemeral UI states.
 */
type UiState = {
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  learningQuery: string;
  setLearningQuery: (query: string) => void;
  learningTopic: string | null;
  setLearningTopic: (topic: string | null) => void;
  learningTierFilter: LearningTierFilter;
  setLearningTierFilter: (filter: LearningTierFilter) => void;
  learningAuthOpen: boolean;
  setLearningAuthOpen: (open: boolean) => void;
  droneAirborne: boolean;
  setDroneAirborne: (airborne: boolean) => void;
};

export const useUiStore = create<UiState>((set) => ({
  paletteOpen: false,
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  learningQuery: "",
  setLearningQuery: (query) => set({ learningQuery: query }),
  learningTopic: null,
  setLearningTopic: (topic) => set({ learningTopic: topic }),
  learningTierFilter: "all",
  setLearningTierFilter: (filter) => set({ learningTierFilter: filter }),
  learningAuthOpen: false,
  setLearningAuthOpen: (open) => set({ learningAuthOpen: open }),
  droneAirborne: false,
  setDroneAirborne: (airborne) => set({ droneAirborne: airborne }),
}));
