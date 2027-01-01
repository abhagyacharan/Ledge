import { describe, expect, it } from "vitest";
import { subtaskLookup } from "./subtasks";

const task = (id: string, parentId: string | null = null) => ({ id, parentId });

describe("subtaskLookup", () => {
  it("gives each parent its own subtasks, in the order they came", () => {
    const of = subtaskLookup([
      task("a"),
      task("b2", "b"),
      task("a1", "a"),
      task("b"),
      task("b1", "b"),
    ]);
    expect(of("a").map((t) => t.id)).toEqual(["a1"]);
    expect(of("b").map((t) => t.id)).toEqual(["b2", "b1"]);
  });

  it("is empty for a task without subtasks, or one that is not there", () => {
    const of = subtaskLookup([task("a")]);
    expect(of("a")).toEqual([]);
    expect(of("gone")).toEqual([]);
  });
});
