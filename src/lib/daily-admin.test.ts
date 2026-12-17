import assert from "node:assert/strict";
import { test } from "node:test";
import { HttpError } from "./api";
import {
  isQuestionAuthor,
  parseQuestionPagination,
  toAdminQuestionDto,
  validateDailyQuestionEdit,
  validateNewDailyQuestion,
} from "./daily-admin";

const lbl = (label: string, key?: string | null) => ({ label, ...(key !== undefined && { key }) });

const valid = {
  language: "es",
  question: " ¿Cuál es la obra más larga? ",
  options: [lbl("Una"), lbl(" Dos "), lbl("Tres")],
  correct_index: 1,
};

test("validateNewDailyQuestion builds keys, trims text and resolves the correct key", () => {
  const r = validateNewDailyQuestion({ ...valid });
  assert.equal(r.language, "es");
  assert.equal(r.question, "¿Cuál es la obra más larga?");
  assert.deepEqual(r.options, [
    { key: "a", label: "Una" },
    { key: "b", label: "Dos" },
    { key: "c", label: "Tres" },
  ]);
  assert.equal(r.correct_answer, "b");
});

test("validateNewDailyQuestion allows opinion questions without a correct answer", () => {
  assert.equal(validateNewDailyQuestion({ ...valid, correct_index: undefined }).correct_answer, null);
  assert.equal(validateNewDailyQuestion({ ...valid, correct_index: null }).correct_answer, null);
});

test("validateNewDailyQuestion rejects invalid input", () => {
  const bad = (patch: Record<string, unknown>) =>
    assert.throws(() => validateNewDailyQuestion({ ...valid, ...patch }), HttpError);
  bad({ language: "fr" });
  bad({ question: "  " });
  bad({ options: [lbl("solo una")] });
  bad({ options: "abc" });
  bad({ options: ["a", "b"] });
  bad({ options: Array.from({ length: 7 }, (_, i) => lbl(`o${i}`)) });
  bad({ options: [lbl("igual"), lbl("IGUAL")] });
  bad({ options: [lbl("ok"), lbl("")] });
  bad({ options: [lbl("ok", "x"), lbl("ok2")] }); // keys are not allowed on create
  bad({ correct_index: 3 });
  bad({ correct_index: -1 });
  bad({ correct_index: 1.5 });
  bad({ extra: true });
  bad({ play_date: "2030-05-01" });
});

test("validateDailyQuestionEdit keeps existing keys and never reuses a removed key", () => {
  // Existing options: a, b, c. The admin removes "a" and adds a new option.
  const existing = new Set(["a", "b", "c"]);
  const r = validateDailyQuestionEdit(
    {
      question: "Nueva",
      options: [lbl("Dos", "b"), lbl("Tres", "c"), lbl("Cuatro")],
      correct_index: 2,
    },
    existing
  );
  assert.deepEqual(r.options, [
    { key: "b", label: "Dos" },
    { key: "c", label: "Tres" },
    { key: "d", label: "Cuatro" },
  ]);
  assert.equal(r.correct_answer, "d");
});

test("validateDailyQuestionEdit rejects foreign or duplicate keys and a language change", () => {
  const existing = new Set(["a", "b"]);
  const edit = (body: Record<string, unknown>) =>
    assert.throws(() => validateDailyQuestionEdit(body, existing), HttpError);
  edit({ question: "q", options: [lbl("x", "zzz"), lbl("y", "a")] });
  edit({ question: "q", options: [lbl("x", "a"), lbl("y", "a")] });
  edit({ question: "q", options: [lbl("x", "a"), lbl("y", "b")], language: "en" });
});

test("only the user who uploaded a question can edit it", () => {
  assert.equal(isQuestionAuthor({ created_by: 7 }, 7), true);
  assert.equal(isQuestionAuthor({ created_by: 7 }, 8), false);
  // Questions with no recorded author (seed data) are not editable by anyone.
  assert.equal(isQuestionAuthor({ created_by: null }, 7), false);
});

test("toAdminQuestionDto exposes date_creation and can_edit for the viewer", () => {
  const row = {
    id: 1,
    language: "es",
    question: "¿?",
    options: [{ key: "a", label: "A" }, { key: "b", label: "B" }],
    correct_answer: null,
    date_creation: new Date(Date.UTC(2026, 0, 6)),
    created_by: 7,
    _count: { answers: 3 },
  };
  const mine = toAdminQuestionDto(row, 7);
  assert.equal(mine.date_creation, "2026-01-06");
  assert.equal(mine.can_edit, true);
  assert.equal(toAdminQuestionDto(row, 8).can_edit, false);
});
test("parseQuestionPagination defaults to page 1 with 10 items", () => {
  assert.deepEqual(parseQuestionPagination(new URLSearchParams()), { page: 1, pageSize: 10 });
  assert.deepEqual(parseQuestionPagination(new URLSearchParams("page=3&pageSize=20")), {
    page: 3,
    pageSize: 20,
  });
});

test("parseQuestionPagination rejects bad values", () => {
  for (const qs of ["page=0", "page=x", "pageSize=15", "pageSize=500"]) {
    assert.throws(() => parseQuestionPagination(new URLSearchParams(qs)), HttpError, qs);
  }
});
