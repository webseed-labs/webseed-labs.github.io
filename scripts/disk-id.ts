// Prints the disk's input id (seed-<12 hex>), for CI. Usage: node scripts/disk-id.ts
import { diskId } from "../disk/id.ts";

console.log(diskId());
