import { withPath } from "@/server/catalog/core";
import { conversions } from "@/server/catalog/config";
export const PUT = withPath("itemId", conversions);
