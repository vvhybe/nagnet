import { expect, it } from "vitest";
import { ordersTo, READY } from "./orders";

it("keeps orders, in order, until the worker listens, then passes them straight on", () => {
  const got: unknown[] = [];
  const told: ((e: { data: unknown }) => void)[] = [];
  const worker = {
    postMessage: (o: unknown) => void got.push(o),
    addEventListener: (_: string, f: unknown) => void told.push(f as (e: { data: unknown }) => void),
  };
  const order = ordersTo<number>(worker as never);
  order(1);
  order(2);
  told.forEach((f) => f({ data: "something else" }));
  expect(got).toEqual([]);
  told.forEach((f) => f({ data: READY }));
  order(3);
  told.forEach((f) => f({ data: READY }));
  expect(got).toEqual([1, 2, 3]);
});
