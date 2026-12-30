import { config } from "@/lib/config";

try {
  config();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
