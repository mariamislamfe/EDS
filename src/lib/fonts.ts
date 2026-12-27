import { Instrument_Sans, Readex_Pro } from "next/font/google";

export const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

/** Fallback for Arabic product names that have no English translation yet. */
export const readex = Readex_Pro({
  subsets: ["arabic"],
  variable: "--font-readex",
  display: "swap",
  preload: false, // only fetched when an Arabic glyph is actually on the page
  weight: ["400", "500", "600"],
});

export const fontVariables = `${instrument.variable} ${readex.variable}`;
