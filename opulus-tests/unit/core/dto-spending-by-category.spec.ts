import { expect, test } from "@playwright/test";
import { Prisma, toSpendingByCategoryDTO } from "@opulus/core";

type Rows = Parameters<typeof toSpendingByCategoryDTO>[0];

const spend = (
  category: string | null,
  spent: number,
  count = 1,
): Rows[number] => ({
  currency: "USD",
  category,
  date: "2026-10-05",
  spent: new Prisma.Decimal(spent),
  count,
});

const options = { baseCurrency: "USD", rateOn: () => 1 };

test.describe("toSpendingByCategoryDTO comparison", () => {
  test("has no previous or change unless previous rows are given", () => {
    const dto = toSpendingByCategoryDTO([spend("Food", 100)], options);
    expect(dto.categories[0]).toMatchObject({ previous: null, change: null });
  });

  test("gives each category what it spent before and the change", () => {
    const dto = toSpendingByCategoryDTO(
      [spend("Food", 300), spend("Rent", 1000)],
      {
        ...options,
        previousRows: [spend("Food", 200), spend("Rent", 1200)],
      },
    );
    expect(dto.categories).toMatchObject([
      { category: "Rent", spent: 1000, previous: 1200, change: -200 },
      { category: "Food", spent: 300, previous: 200, change: 100 },
    ]);
  });

  test("a category with nothing before changes by all of it", () => {
    const dto = toSpendingByCategoryDTO([spend("Travel", 80)], {
      ...options,
      previousRows: [],
    });
    expect(dto.categories[0]).toMatchObject({ previous: 0, change: 80 });
  });

  test("hides a change under $10 but keeps previous", () => {
    const dto = toSpendingByCategoryDTO(
      [spend("Food", 105), spend("Fun", 50)],
      {
        ...options,
        previousRows: [spend("Food", 100), spend("Fun", 40)],
      },
    );
    expect(dto.categories.find((c) => c.category === "Food")).toMatchObject({
      previous: 100,
      change: null,
    });
    expect(dto.categories.find((c) => c.category === "Fun")).toMatchObject({
      previous: 40,
      change: 10,
    });
  });

  test("other compares the left-out categories with their own previous spending", () => {
    const dto = toSpendingByCategoryDTO(
      [spend("A", 500), spend("B", 100), spend("C", 60)],
      {
        ...options,
        top: 1,
        previousRows: [
          spend("A", 500),
          spend("B", 50),
          spend("C", 40),
          spend("D", 900),
        ],
      },
    );
    expect(dto.other).toMatchObject({
      categories: 2,
      spent: 160,
      previous: 90,
      change: 70,
    });
  });

  test("gives each category's share against the largest", () => {
    const dto = toSpendingByCategoryDTO(
      [spend("A", 200), spend("B", 50), spend("C", 30)],
      { ...options, top: 2 },
    );
    expect(dto.categories.map((c) => c.shareOfLargest)).toEqual([1, 0.25]);
    expect(dto.other?.shareOfLargest).toBe(0.15);
  });
});
