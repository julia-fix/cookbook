import { vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getMessages: async () => ({}),
}));

import RootLayout, { metadata } from "@/app/layout";

describe("Root layout", () => {
  it("exports cookbook metadata", () => {
    expect(metadata.title).toBe("Cookbook App");
    expect(metadata.description).toBe("Social network for cooking lovers");
  });

  it("renders wrapped content", async () => {
    const tree = await RootLayout({
      children: <div>Layout child</div>,
    });
    const html = renderToStaticMarkup(tree);

    expect(html).toContain("lang=\"en\"");
    expect(html).toContain("Layout child");
  });
});
