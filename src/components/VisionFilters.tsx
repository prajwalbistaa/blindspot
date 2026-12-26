"use client";

import { VisionFilterMode } from "@/lib/types";

export const VISION_OPTIONS: Array<{
  id: VisionFilterMode;
  label: string;
  shortDesc: string;
}> = [
  { id: "normal", label: "Normal Vision", shortDesc: "Unfiltered color perception" },
  { id: "deuteranopia", label: "Deuteranopia", shortDesc: "Red-green (green-blind, ~6% of males)" },
  { id: "protanopia", label: "Protanopia", shortDesc: "Red-green (red-blind)" },
  { id: "tritanopia", label: "Tritanopia", shortDesc: "Blue-yellow color blindness" },
  { id: "achromatopsia", label: "Achromatopsia", shortDesc: "Total color blindness (luminance only)" },
  { id: "low-vision", label: "Low-Vision Blur", shortDesc: "Simulates reduced visual acuity" },
];

export function getCssFilterForVision(mode: VisionFilterMode): string {
  switch (mode) {
    case "protanopia":
      return "url(#cvd-protanopia)";
    case "deuteranopia":
      return "url(#cvd-deuteranopia)";
    case "tritanopia":
      return "url(#cvd-tritanopia)";
    case "achromatopsia":
      return "url(#cvd-achromatopsia)";
    case "low-vision":
      return "blur(1.8px) contrast(0.92)";
    default:
      return "none";
  }
}

export function VisionFilters() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute h-0 w-0 overflow-hidden"
      focusable="false"
    >
      <defs>
        <filter id="cvd-protanopia">
          <feColorMatrix
            type="matrix"
            values="0.567 0.433 0     0 0
                    0.558 0.442 0     0 0
                    0     0.242 0.758 0 0
                    0     0     0     1 0"
          />
        </filter>
        <filter id="cvd-deuteranopia">
          <feColorMatrix
            type="matrix"
            values="0.625 0.375 0   0 0
                    0.700 0.300 0   0 0
                    0     0.300 0.7 0 0
                    0     0     0   1 0"
          />
        </filter>
        <filter id="cvd-tritanopia">
          <feColorMatrix
            type="matrix"
            values="0.95  0.05  0     0 0
                    0     0.433 0.567 0 0
                    0     0.475 0.525 0 0
                    0     0     0     1 0"
          />
        </filter>
        <filter id="cvd-achromatopsia">
          <feColorMatrix
            type="matrix"
            values="0.299 0.587 0.114 0 0
                    0.299 0.587 0.114 0 0
                    0.299 0.587 0.114 0 0
                    0     0     0     1 0"
          />
        </filter>
      </defs>
    </svg>
  );
}
