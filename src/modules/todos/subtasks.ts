/**
 * A lookup of each task's subtasks, in the order given. Goes through the tasks once, where a
 * `filter` per row goes through all of them for every row: with 2,000 tasks, 4 million steps.
 */
export function subtaskLookup<T extends { parentId: string | null }>(
  tasks: readonly T[],
): (parentId: string) => T[] {
  const byParent = new Map<string, T[]>();
  for (const task of tasks) {
    if (task.parentId === null) continue;
    const siblings = byParent.get(task.parentId);
    if (siblings) siblings.push(task);
    else byParent.set(task.parentId, [task]);
  }
  return (parentId) => byParent.get(parentId) ?? [];
}
