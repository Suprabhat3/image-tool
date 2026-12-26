import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { choiceLabel } from "@/components/site/catalog";
import { allIntents, getIntent } from "@/lib/intents";
import { allTools, getTool } from "@/lib/tools-config";

describe("tools", () => {
  it.each(allTools.map((t) => [t.href, t] as const))("%s has a page, a drop label and working related links", (href, tool) => {
    expect(existsSync(`app${href}/page.tsx`)).toBe(true);
    expect(choiceLabel(tool)).not.toBe(tool.title);
    for (const other of tool.related) expect(getTool(other), other).toBeDefined();
  });
});

describe("landing pages", () => {
  it.each(allIntents.map((i) => [i.slug, i] as const))("%s fits its rules", (slug, intent) => {
    expect(existsSync(`app/${slug}`)).toBe(false);
    expect(allIntents.filter((i) => i.slug === slug)).toHaveLength(1);
    expect(getTool(intent.tool.href)).toBeDefined();
    expect(intent.description.length).toBeLessThanOrEqual(155);
    for (const other of intent.related) expect(getIntent(other), other).toBeDefined();
  });
});
