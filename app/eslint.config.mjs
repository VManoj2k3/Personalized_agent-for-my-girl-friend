import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  // User photos are blob:/uploaded files; next/image adds nothing here.
  { rules: { "@next/next/no-img-element": "off" } },
  { ignores: ["node_modules/**", ".next/**", "out/**", "build/**", "next-env.d.ts", "data/**"] },
];

export default eslintConfig;
