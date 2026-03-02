import { describe, expect, it } from "vitest";
import { routing } from "@/i18n/routing";

describe("i18n routing", () => {
  it("defines supported locales and default locale", () => {
    expect(routing.locales).toEqual(["en", "ru"]);
    expect(routing.defaultLocale).toBe("en");
  });
});
