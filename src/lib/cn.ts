import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Our type scale (see tailwind.config.js fontSize) uses word names, which
// tailwind-merge can't recognise on its own: it would classify `text-micro` as
// a *color* and drop it whenever a real color class follows (e.g. in
// cn("text-micro", "text-subdued")). Declare the scale explicitly so size and
// color compose instead of cancelling each other.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["micro", "mini", "caption", "bodySm", "figure", "display"] },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
