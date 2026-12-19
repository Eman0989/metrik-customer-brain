import { preflight } from "./preflight.mjs";
export default async function setup() {
  await preflight();
}
