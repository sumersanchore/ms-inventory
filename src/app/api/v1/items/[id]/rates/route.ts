import { withPath } from "@/server/catalog/core";
import { rates } from "@/server/catalog/config";
export const PUT = withPath("itemId", rates);
