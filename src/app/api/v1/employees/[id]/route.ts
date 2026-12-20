import { withPath } from "@/server/catalog/core";
import { employees } from "@/server/catalog/masters";
export const PUT = withPath("id", employees);
