export function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function toDateValue(value) {
  return value ? dateKey(new Date(value)) : "";
}

export const isComplete = (task) => task.execution_status === "TERMINATED";

export function matchesCategory(task, category, today = new Date()) {
  if (category === "Archived") return isComplete(task);
  if (isComplete(task)) return false;
  if (category === "Important") return task.threat_level === "CRITICAL";
  if (category === "My Day")
    return (
      Boolean(task.termination_date) &&
      dateKey(new Date(task.termination_date)) === dateKey(today)
    );
  return true;
}

export function selectTasks(
  tasks,
  { category, search = "", sort = "newest", today, taskCategory = "all" },
) {
  const ranks = {
    CRITICAL: 4,
    HIGH_THREAT: 3,
    MEDIUM_THREAT: 2,
    LOW_THREAT: 1,
  };
  return tasks
    .filter(
      (task) =>
        matchesCategory(task, category, today) &&
        (taskCategory === "all" ||
          (task.category || "General") === taskCategory) &&
        `${task.directive} ${task.notes || ""}`
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => {
      if (sort === "manual")
        return (
          (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
          a.directive.localeCompare(b.directive)
        );
      if (sort === "due")
        return (
          (a.termination_date
            ? new Date(a.termination_date).getTime()
            : Infinity) -
            (b.termination_date
              ? new Date(b.termination_date).getTime()
              : Infinity) || a.directive.localeCompare(b.directive)
        );
      if (sort === "priority")
        return (
          (ranks[b.threat_level] || 0) - (ranks[a.threat_level] || 0) ||
          a.directive.localeCompare(b.directive)
        );
      if (sort === "title") return a.directive.localeCompare(b.directive);
      return (
        new Date(b.initialized_at || 0).getTime() -
        new Date(a.initialized_at || 0).getTime()
      );
    });
}
