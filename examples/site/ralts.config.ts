import type { Config } from "ralts/build";

export default {
  base: "/",
  budgets: { initial: 3072, deferred: 2048 },
} satisfies Config;
