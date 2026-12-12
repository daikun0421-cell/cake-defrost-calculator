(function (root, factory) {
  const calculator = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = calculator;
  } else {
    root.CakeCalculator = calculator;
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  const JST_OFFSET_MINUTES = 9 * 60;
  const HOUR_MS = 60 * 60 * 1000;

  function parseJstDateTime(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
    if (!match) return NaN;
    const [, year, month, day, hour, minute] = match.map(Number);
    const utc = Date.UTC(year, month - 1, day, hour, minute) - JST_OFFSET_MINUTES * 60 * 1000;
    const local = new Date(utc + JST_OFFSET_MINUTES * 60 * 1000);
    if (
      local.getUTCFullYear() !== year ||
      local.getUTCMonth() !== month - 1 ||
      local.getUTCDate() !== day ||
      local.getUTCHours() !== hour ||
      local.getUTCMinutes() !== minute
    ) return NaN;
    return utc;
  }

  function formatJstDateTime(timestamp) {
    const date = new Date(timestamp + JST_OFFSET_MINUTES * 60 * 1000);
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
  }

  function addDaysToDate(dateString, days) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
    if (!match) return "";
    const [, year, month, day] = match.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + days));
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }

  function isWeekend(dateString) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString);
    if (!match) return false;
    const [, year, month, day] = match.map(Number);
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    return weekday === 0 || weekday === 6;
  }

  function calculateBoxes(need, carryover, boxSize) {
    if (![need, carryover, boxSize].every(Number.isSafeInteger) || need < 0 || carryover < 0 || boxSize <= 0) {
      throw new RangeError("数量は0以上の整数、箱の個数は1以上の整数で指定してください。");
    }
    return Math.max(0, Math.ceil((need - carryover - 2) / boxSize));
  }

  function adjustDeadlineToBusinessHours(timestamp) {
    const jst = new Date(timestamp + JST_OFFSET_MINUTES * 60 * 1000);
    const minutes = jst.getUTCHours() * 60 + jst.getUTCMinutes();
    const seconds = jst.getUTCSeconds();
    const milliseconds = jst.getUTCMilliseconds();

    if (minutes < 6 * 60) {
      const previousDay = new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate() - 1, 23));
      return previousDay.getTime() - JST_OFFSET_MINUTES * 60 * 1000;
    }
    if (minutes > 23 * 60 || (minutes === 23 * 60 && (seconds > 0 || milliseconds > 0))) {
      const closingTime = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate(), 23);
      return closingTime - JST_OFFSET_MINUTES * 60 * 1000;
    }
    return timestamp;
  }

  function calculateProduct(product, carryover, dayType, startTimestamp) {
    const need = dayType === "weekend" ? product.weekendNeed : product.weekdayNeed;
    const boxes = calculateBoxes(need, carryover, product.boxSize);
    const thawedCount = boxes * product.boxSize;
    const totalAfterThaw = carryover + thawedCount;
    const result = {
      need,
      carryover,
      boxes,
      thawedCount,
      totalAfterThaw,
      difference: totalAfterThaw - need,
      completionTimestamp: null,
      expiryTimestamp: null
    };

    if (boxes > 0) {
      result.completionTimestamp = startTimestamp + product.thawHours * HOUR_MS;
      result.expiryTimestamp = adjustDeadlineToBusinessHours(
        result.completionTimestamp + product.usableHours * HOUR_MS
      );
    }
    return result;
  }

  function isValidProductSettings(products) {
    return Array.isArray(products) && products.every((product) =>
      typeof product.id === "string" &&
      typeof product.name === "string" && product.name.trim().length > 0 &&
      [product.boxSize, product.weekdayNeed, product.weekendNeed, product.thawHours, product.usableHours]
        .every((value) => Number.isSafeInteger(value) && value > 0)
    );
  }

  return {
    addDaysToDate,
    adjustDeadlineToBusinessHours,
    calculateBoxes,
    calculateProduct,
    formatJstDateTime,
    isValidProductSettings,
    isWeekend,
    parseJstDateTime
  };
});
