import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      // This app fetches its own data in client components with
      // useEffect + setState, and gates React portals behind a `mounted` flag so
      // createPortal is not called during SSR. Both are the documented patterns
      // for this architecture, and this rule flags both.
      //
      // Kept as a warning rather than off: a genuine cascading-render bug would
      // still surface in `next lint` output. Turning it back into an error is
      // the right move if the app ever adopts a data-fetching library (React
      // Query, SWR, or Server Components) that removes the need for the pattern.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);

export default eslintConfig;
