import { expect, test } from "vitest";
import { appName } from "@/config/app";

test("loads application configuration through the source alias", () => {
  expect(appName).toBe("METRIK");
});
