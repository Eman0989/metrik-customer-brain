# Frontend handoff

The Next.js project root is the directory containing this package.json. Run `npm ci` and `npm run test` there. No credentials or backend are needed.

```ts
import { mockResponses, mockCustomerDetails, relationshipExamples } from "@/mocks";
import type { CustomersResponse } from "@/types";

const response: CustomersResponse = mockResponses["GET /api/customers"];
if (response.success) {
  const names = response.data.map(c => c.display_name ?? "Unknown");
}
```

Use the route keys in [API contract](api-contract.md). Every route also has a named mock export, for example `mockCustomers`, `mockCustomerDetail` and `mockApproveOutreach`. The detail and memory examples use cus_3. `mockCustomerDetails` contains all six customer states. `relationshipExamples` contains the two fictional connections. Keep this helper alongside the synthetic network context.

| ID | Fixture in tests/fixtures | UI state |
|---|---|---|
| cus_1 | productive.json | High consumption with accepted outputs |
| cus_2 | frustrated.json | High consumption with repeated failures |
| cus_3 | expansion.json | 20 expected users, 5 active, 700 of 1,000 credits used |
| cus_4 | cancelled.json | Fixed blocker, still cancelled |
| cus_5 | champion.json | Positive contribution and workshop volunteer |
| pros_6 | network.json | Two employee connections, authorization unknown |
| cus_7 | insufficient.json | Unknown status and missing evidence |

All examples are fictional. Display a synthetic label and never attribute these records to Viktor. Use [data conventions](data-contract.md) for units and null handling. Keep projected metrics visually distinct from observations. An approved draft is still unsent.

Use `src/mocks/index.ts`, the full `src/types/` module tree and all eight JSON files under `tests/fixtures/`, including shared `source.json`. Keep their relative layout. Mocks are validated at import and intended only for development. For future live responses, parse with the corresponding response schema and branch on success before reading data.
