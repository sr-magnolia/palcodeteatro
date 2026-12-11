import assert from "node:assert/strict";
import test from "node:test";
import { HttpError } from "@/lib/api";
import {
  buildExportCsv,
  csvCell,
  dynamicProgress,
  validateDynamic,
  weekStart,
  type ExportData,
} from "@/lib/producer-dashboard-logic";

const valid = {
  type: "group_checkin",
  title: " Noche grupal ",
  conditions: { target: 20 },
  starts_at: "2025-03-01",
  ends_at: "2025-03-31",
};

test("validateDynamic accepts a valid body and trims the title", () => {
  const r = validateDynamic({ ...valid });
  assert.equal(r.title, "Noche grupal");
  assert.deepEqual(r.conditions, { target: 20 });
  assert.equal(r.description, null);
});

test("validateDynamic rejects bad type, dates, conditions and unknown keys", () => {
  for (const body of [
    { ...valid, type: "other" },
    { ...valid, ends_at: "2025-02-01" },
    { ...valid, starts_at: undefined },
    { ...valid, conditions: { target: 0 } },
    { ...valid, conditions: { target: 5, x: 1 } },
    { ...valid, conditions: "x" },
    { ...valid, status: "active" },
  ]) {
    assert.throws(() => validateDynamic(body as Record<string, unknown>), HttpError);
  }
});

test("dynamicProgress is capped at 100 and safe for bad conditions", () => {
  assert.equal(dynamicProgress(5, { target: 20 }), 25);
  assert.equal(dynamicProgress(50, { target: 20 }), 100);
  assert.equal(dynamicProgress(5, null), 0);
  assert.equal(dynamicProgress(5, { target: 0 }), 0);
});

test("weekStart returns the Monday of the week", () => {
  assert.equal(weekStart(new Date("2025-03-05T12:00:00Z")), "2025-03-03");
  assert.equal(weekStart(new Date("2025-03-09T23:59:00Z")), "2025-03-03");
  assert.equal(weekStart(new Date("2025-03-10T00:00:00Z")), "2025-03-10");
});

test("csvCell quotes fields and neutralises formulas", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell(null), "");
});

test("buildExportCsv holds only aggregates and folds small cities", () => {
  const data: ExportData = {
    production_id: 7,
    registered_spectators: 12,
    average_rating: 4.2,
    rated_reviews: 5,
    reviews_per_week: [{ week: "2025-03-03", reviews: 4 }],
    cities: [
      { city: "CDMX", spectators: 9 },
      { city: "Puebla", spectators: 2 },
      { city: "Oaxaca", spectators: 1 },
    ],
    dynamics: [{ id: 1, type: "group_checkin", status: "pending", completions: 0, target: 20 }],
  };
  const csv = buildExportCsv(data);
  assert.ok(csv.startsWith("section,label,value\r\n"));
  assert.ok(csv.includes("city_interest,CDMX,9"));
  assert.ok(csv.includes("city_interest,other,3"));
  assert.ok(!csv.includes("Puebla") && !csv.includes("Oaxaca"));
  assert.ok(!/@|email|user_sub|user_id/i.test(csv));
});
