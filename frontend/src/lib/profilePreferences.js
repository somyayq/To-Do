export const homeViews = ["My Day", "All Tasks", "Important"];

export const workspaceGoals = {
  General: "Plan tomorrow’s tasks",
  Study: "Review class notes",
  Work: "Send the project update",
  Personal: "Plan meals for the week",
};

export const defaultProfile = {
  displayName: "",
  goal: "General",
  homeView: "My Day",
  pinnedSections: [],
  showQuote: true,
  focusMinutes: 25,
};

export const focusDurations = [5, 15, 25, 50];
export const dashboardSections = {
  today: "Today’s tasks",
  upcoming: "Upcoming",
  focus: "Focus",
};

export function readProfile(key, storage = localStorage) {
  try {
    const saved = JSON.parse(storage.getItem(key));
    if (!saved) return null;
    return {
      displayName:
        typeof saved.displayName === "string"
          ? saved.displayName.trim().slice(0, 32)
          : defaultProfile.displayName,
      goal: Object.hasOwn(workspaceGoals, saved.goal) ? saved.goal : defaultProfile.goal,
      homeView: homeViews.includes(saved.homeView) ? saved.homeView : defaultProfile.homeView,
    };
  } catch {
    return null;
  }
}
