const test = require("node:test");
const assert = require("node:assert/strict");
const Calculator = require("../calculator.js");

const product = {
  id: "test",
  name: "テスト",
  boxSize: 8,
  weekdayNeed: 14,
  weekendNeed: 18,
  thawHours: 8,
  usableHours: 48
};

test("箱数計算は2個までの不足を許容し、次の個数で箱を追加する", () => {
  assert.equal(Calculator.calculateBoxes(14, 0, 8), 2);
  assert.equal(Calculator.calculateBoxes(18, 0, 8), 2);
  assert.equal(Calculator.calculateBoxes(19, 0, 8), 3);
  assert.equal(Calculator.calculateBoxes(10, 12, 8), 0);
});

test("負数と小数の個数を拒否する", () => {
  assert.throws(() => Calculator.calculateBoxes(2.5, 0, 8), RangeError);
  assert.throws(() => Calculator.calculateBoxes(8, -1, 8), RangeError);
});

test("期限が月をまたぐ場合も正しく計算する", () => {
  const start = Calculator.parseJstDateTime("2025-01-30T15:00");
  const result = Calculator.calculateProduct({ ...product, weekdayNeed: 8, usableHours: 72 }, 0, "weekday", start);
  assert.equal(Calculator.formatJstDateTime(result.expiryTimestamp), "2025-02-02 23:00");
});

test("営業時間の6時・23時境界と閉店中の期限を処理する", () => {
  const cases = [
    ["2025-05-10T03:00", "2025-05-09 23:00"],
    ["2025-05-10T06:00", "2025-05-10 06:00"],
    ["2025-05-10T23:00", "2025-05-10 23:00"],
    ["2025-05-10T23:30", "2025-05-10 23:00"]
  ];
  for (const [input, expected] of cases) {
    const timestamp = Calculator.parseJstDateTime(input);
    assert.equal(Calculator.formatJstDateTime(Calculator.adjustDeadlineToBusinessHours(timestamp)), expected);
  }
});

test("日本時間の日時を端末のタイムゾーンによらず扱う", () => {
  const timestamp = Calculator.parseJstDateTime("2025-12-31T23:45");
  assert.equal(Calculator.formatJstDateTime(timestamp), "2025-12-31 23:45");
});
