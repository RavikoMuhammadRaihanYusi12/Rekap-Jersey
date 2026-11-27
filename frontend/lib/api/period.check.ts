import assert from "node:assert/strict";
import { periodRange } from "./period.ts";

const now = new Date(2026, 10, 22); // 22 Nov 2026
assert.deepEqual(periodRange("bulan_ini", now), { from: "2026-11-01", to: "2026-11-22" });
assert.deepEqual(periodRange("bulan_lalu", now), { from: "2026-10-01", to: "2026-10-31" });
assert.deepEqual(periodRange("3_bulan", now), { from: "2026-09-01", to: "2026-11-22" });
assert.deepEqual(periodRange("tahun_ini", now), { from: "2026-01-01", to: "2026-11-22" });
// Januari: bulan lalu harus jatuh di Desember tahun sebelumnya
assert.deepEqual(periodRange("bulan_lalu", new Date(2026, 0, 15)), { from: "2025-12-01", to: "2025-12-31" });
console.log("period ok");
