import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowDownWideNarrow,
  Box,
  CalendarDays,
  Check,
  CheckCheck,
  Circle,
  CircleHelp,
  LayoutList,
  Loader2,
  Menu,
  Pencil,
  Plus,
  Power,
  Quote,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
  Settings2,
  Files,
  Timer,
  GripVertical,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { DayPicker } from "react-day-picker";
import Modal from "../components/ui/Modal";
import GlassSelect from "../components/ui/GlassSelect";
import SeasonalBackground from "../components/login/SeasonalBackground";
import useGlassReflection from "../components/ui/useGlassReflection";
import {
  dateKey,
  isComplete,
  matchesCategory,
  selectTasks,
} from "../lib/tasks";
import { api } from "../lib/api";
import useWorkspace from "../hooks/useWorkspace";
import usePreferences from "../hooks/usePreferences";
import useReminders from "../hooks/useReminders";
import { newTaskId, completeTask, moveTask } from "../lib/taskFeatures";
import { defaultProfile, dashboardSections, workspaceGoals } from "../lib/profilePreferences";
import { appearanceKeys, preferenceTokenKey } from "../lib/accountPreferenceStore";
import { preferenceStore } from "../lib/preferences";
import useAccountPreferences from "../hooks/useAccountPreferences";
import AppearanceSettings from "../components/dashboard/AppearanceSettings";
import FocusMode from "../components/dashboard/FocusMode";
import TaskForm from "../components/dashboard/TaskForm";
import ProfileAvatar from "../components/dashboard/ProfileAvatar";
import ProfileSettings from "../components/dashboard/ProfileSettings";
import TaskTemplates from "../components/dashboard/TaskTemplates";
import WorkspaceTour from "../components/dashboard/WorkspaceTour";

const categories = [
  {
    label: "My Day",
    icon: CalendarDays,
    description: "A little focus. A lot of progress.",
  },
  {
    label: "All Tasks",
    icon: LayoutList,
    description: "Everything on your radar, in one place.",
  },
  {
    label: "Important",
    icon: Star,
    description: "Make room for what matters most.",
  },
  {
    label: "Archived",
    icon: Archive,
    description: "A record of everything you’ve accomplished.",
  },
];
const guideSteps = ["task", "details", "views", "focus"];

export default function Dashboard() {
  const agentId = localStorage.getItem("agent_id");
  const agentHandle = localStorage.getItem("agent_handle") || "CORE_ADMIN";
  const workspace = useWorkspace(agentId);
  const tasks = workspace.tasks.filter((task) => !task.deleted_at);
  const loading = !workspace.loaded;
  const loadError = workspace.error;
  const fetchTasks = workspace.refresh;
  const [preferences] = usePreferences();
  const account = useAccountPreferences(agentId);
  const accountValues = account.values;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const tourKey = `task-os.workspace-tour.${agentId}`;
  const profile = { ...defaultProfile, ...accountValues };
  const [profileMode, setProfileMode] = useState(() => {
    return agentId && !accountValues.guideSeen ? "setup" : null;
  });
  const showProfile = profileMode === "edit" ||
    (profileMode === "setup" && account.loaded && !accountValues.guideSeen);
  const [guideIndex, setGuideIndex] = useState(null);
  const guideStep = guideSteps[guideIndex];
  const [focusOpen, setFocusOpen] = useState(false);
  const [focusTaskId, setFocusTaskId] = useState(null);
  const [taskCategory, setTaskCategory] = useState("all");
  const [selectedView, setCategory] = useState(null);
  const category = selectedView ?? profile.homeView;
  const [initialWeather] = useState(() => {
    const requested = import.meta.env.DEV
      ? new URLSearchParams(window.location.search).get("season")
      : null;
    return ["winter", "spring", "summer", "autumn"].includes(requested)
      ? requested
      : "auto";
  });
  const weather = accountValues.weather ?? initialWeather;
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [drawer, setDrawer] = useState(null);
  const [editing, setEditing] = useState(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const [selectedDay, setSelectedDay] = useState(new Date());
  const [quote, setQuote] = useState({
    text: "Efficiency is the bridge between goals and accomplishment.",
    author: "Daily inspiration",
  });
  const [quoteLoading, setQuoteLoading] = useState(false);
  const composer = useRef(null);
  const templatesRef = useRef(null);
  const dashboardRef = useRef(null);
  useGlassReflection(
    dashboardRef,
    ".topbar, .sidebar, .calendar-sidebar, .progress-strip, .task-row, .composer, .quote-card, .modal, button:not(.rdp-day_button), .rdp-day_button",
  );

  useEffect(() => {
    if (!agentId) window.location.replace("/");
  }, [agentId]);

  useEffect(() => {
    const current = preferenceStore.getSnapshot();
    const change = Object.fromEntries(appearanceKeys
      .filter((name) => Object.hasOwn(accountValues, name) && accountValues[name] !== current[name])
      .map((name) => [name, accountValues[name]]));
    if (!Object.keys(change).length) return;
    try {
      preferenceStore.update(change);
    } catch {
      // Preferences can still sync even when local storage is unavailable.
    }
  }, [accountValues]);

  useEffect(() => {
    if (!notice || notice.type === "error") return;
    const timer = setTimeout(() => setNotice(null), notice.undo ? 10000 : 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const onReminder = useCallback(
    (task) =>
      setNotice({ type: "success", text: "Reminder: " + task.directive }),
    [],
  );
  useReminders(workspace.tasks, agentId, preferences.notifications, onReminder);

  function saveProfile(next) {
    if (next.homeView !== profile.homeView) {
      setCategory(null);
      setSearch("");
      setTaskCategory("all");
    }
    const patch = Object.fromEntries(Object.keys(defaultProfile)
      .filter((name) => profileMode === "setup" || next[name] !== profile[name])
      .map((name) => [name, next[name]]));
    if (profileMode === "setup") patch.guideSeen = true;
    if (Object.keys(patch).length) account.update(patch);
    setProfileMode(null);
    if (profileMode === "setup") openTour(true);
  }

  function saveTourStatus(status) {
    try {
      localStorage.setItem(tourKey, status);
    } catch {
      // The guide can still be used during the current visit.
    }
  }

  function openTour(restart = false) {
    setSettingsOpen(false);
    setDrawer(null);
    let index = 0;
    if (!restart) {
      try {
        const saved = localStorage.getItem(tourKey);
        const match = /^(?:active|paused):(\d+)$/.exec(saved);
        const previous = match ? Number(match[1]) : 0;
        if (previous === 4) index = 3;
        else if (guideSteps[previous]) index = previous;
      } catch {
        // Start at the first step if saved progress is unavailable.
      }
    }
    setGuideIndex(index);
    saveTourStatus(`active:${index}`);
  }

  function dismissTour() {
    setGuideIndex(null);
    saveTourStatus("seen");
  }

  function advanceTour(expectedStep) {
    if (!guideStep || guideStep !== expectedStep) return;
    const next = guideIndex + 1;
    if (next === guideSteps.length) {
      dismissTour();
    } else {
      setGuideIndex(next);
      saveTourStatus(`active:${next}`);
    }
  }

  function openFocus(taskId = null) {
    setFocusTaskId(taskId);
    setFocusOpen(true);
  }

  function applyTemplate(template) {
    templatesRef.current?.applyTemplate(template);
    setTemplatesOpen(false);
    requestAnimationFrame(() => composer.current?.focus());
  }

  function signOut() {
    const tokenKey = preferenceTokenKey(agentId);
    const token = localStorage.getItem(tokenKey);
    if (token) {
      const endpoint = new URL(`${api.defaults.baseURL}/preferences/session`, location.href);
      void fetch(endpoint, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
        keepalive: true,
      }).catch(() => {});
    }
    [tokenKey, "agent_id", "agent_handle", "node_id"].forEach((key) => localStorage.removeItem(key));
    window.location.assign("/");
  }

  function selectView(view) {
    setCategory(view);
    setDrawer(null);
    if (view === "All Tasks") advanceTour("views");
  }

  function mutate(id, action) {
    const task = tasks.find((item) => item._id === id);
    if (!task) return;
    try {
      let next;
      if (action === "delete")
        next = { ...task, deleted_at: new Date().toISOString() };
      else if (action === "star")
        next = {
          ...task,
          threat_level:
            task.threat_level === "CRITICAL" ? "LOW_THREAT" : "CRITICAL",
        };
      else next = completeTask(task);
      workspace.write([next]);
      setNotice({
        type: "success",
        text:
          action === "delete"
            ? "Task deleted."
            : task.recurrence &&
                task.recurrence !== "none" &&
                action === "toggle"
              ? "Completed. Next occurrence scheduled."
              : "Task updated.",
        ...(action === "delete" ? { undo: task } : {}),
      });
    } catch {
      setNotice({
        type: "error",
        text: "Your browser could not save this change. Free some storage and try again.",
      });
    }
  }

  async function saveTask(values) {
    try {
      const task = editing
        ? { ...editing, ...values }
        : {
            ...values,
            _id: newTaskId(),
            agent_id: agentId,
            execution_status: "INITIALIZED",
            initialized_at: new Date().toISOString(),
            revision: 0,
            sort_order:
              Math.min(0, ...tasks.map((item) => item.sort_order || 0)) - 1,
          };
      workspace.write([task]);
      if (editing) setEditing(null);
      else {
        if (!matchesCategory(task, category)) setCategory("All Tasks");
        setSearch("");
        setTaskCategory("all");
        advanceTour("task");
      }
      setNotice({
        type: "success",
        text: editing ? "Changes saved on this device." : "Task added.",
      });
      return true;
    } catch {
      setNotice({
        type: "error",
        text: "Could not save to this device. Your draft is still here.",
      });
      return false;
    }
  }

  function reorder(id, targetId) {
    try {
      const ordered = selectTasks(tasks, {
        category: "All Tasks",
        sort: "manual",
      });
      const moved = moveTask(ordered, id, targetId);
      workspace.write(
        moved.filter(
          (task) =>
            task.sort_order !==
            ordered.find((item) => item._id === task._id)?.sort_order,
        ),
      );
      setSort("manual");
    } catch {
      setNotice({ type: "error", text: "Could not save the task order." });
    }
  }

  function toggleSubtask(task, id) {
    try {
      workspace.write([
        {
          ...task,
          subtasks: task.subtasks.map((item) =>
            item.id === id ? { ...item, completed: !item.completed } : item,
          ),
        },
      ]);
    } catch {
      setNotice({ type: "error", text: "Could not save the subtask." });
    }
  }

  async function refreshQuote() {
    setQuoteLoading(true);
    try {
      const { data } = await api.get("/quote");
      if (!data?.[0]?.quote) throw new Error("Missing quote");
      setQuote({ text: data[0].quote, author: data[0].author || "Unknown" });
    } catch {
      setNotice({
        type: "error",
        text: "Inspiration is offline. Try refreshing the quote later.",
      });
    } finally {
      setQuoteLoading(false);
    }
  }

  const visible = selectTasks(tasks, { category, search, sort, taskCategory });
  const focusTasks = tasks.filter((task) => !isComplete(task));
  const guideInFocus = focusOpen && guideStep === "focus";
  const guide = guideStep && (
    <WorkspaceTour
      step={guideStep}
      number={guideIndex + 1}
      total={guideSteps.length}
      inFocus={guideInFocus}
      canFocus={focusTasks.length > 0}
      taskExample={workspaceGoals[profile.goal]}
      displayName={profile.displayName}
      onOpenTemplates={() => setTemplatesOpen(true)}
      onOpenProfile={() => setProfileMode("edit")}
      onSkip={() => advanceTour(guideStep)}
      onDismiss={dismissTour}
    />
  );
  const current = categories.find((item) => item.label === category);
  const completed = tasks.filter(isComplete).length;
  const today = dateKey(new Date());
  const todayCount = tasks.filter((task) => matchesCategory(task, "My Day")).length;
  const upcomingTasks = focusTasks
    .filter((task) => task.termination_date && dateKey(new Date(task.termination_date)) > today)
    .sort((a, b) => new Date(a.termination_date) - new Date(b.termination_date));
  const pinnedActions = {
    today: { icon: CheckCheck, count: todayCount, open: () => {
      setSearch("");
      setTaskCategory("all");
      selectView("My Day");
    } },
    upcoming: { icon: CalendarDays, count: upcomingTasks.length, open: () => setDrawer("upcoming") },
    focus: { icon: Timer, open: () => openFocus() },
  };
  const taskCategories = [
    ...new Set(tasks.map((task) => task.category || "General")),
  ].sort();
  const dayTasks = tasks.filter(
    (task) =>
      task.termination_date &&
      dateKey(new Date(task.termination_date)) === dateKey(selectedDay),
  );
  const taskNavigation = (className) => (
    <nav aria-label="Workspace navigation" className={className}>
      {categories.map((item) => (
        <button
          key={item.label}
          type="button"
          className={`nav-item ${category === item.label ? "active" : ""}`}
          aria-current={category === item.label ? "page" : undefined}
          data-guide-target={guideStep === "views" && item.label === "All Tasks" ? "" : undefined}
          onClick={() => selectView(item.label)}
        >
          <item.icon size={18} aria-hidden="true" />
          <span>{item.label}</span>
          <span className="count" aria-hidden="true">
            {tasks.filter((task) => matchesCategory(task, item.label)).length}
          </span>
        </button>
      ))}
      <button
        type="button"
        className="nav-item guide-link"
        aria-label="Workspace guide"
        aria-pressed={Boolean(guideStep)}
        onClick={guideStep ? dismissTour : () => openTour()}
      >
        <CircleHelp size={18} aria-hidden="true" />
        <span>Guide</span>
      </button>
    </nav>
  );
  const navigation = (
    <>
      <div className="sidebar-label">WORKSPACE / PERSONAL</div>
      {taskNavigation("view-nav")}
      <div className="sidebar-bottom">
        <div className="sync-card">
          <span className={`status-dot ${loadError ? "offline" : ""}`} />
          <div>
            <strong>
              {loadError
                ? "Connection interrupted"
                : loading
                  ? "Syncing tasks…"
                  : Object.keys(workspace.pending).length
                    ? `${Object.keys(workspace.pending).length} changes pending`
                    : workspace.online
                      ? "Workspace synced"
                      : "Offline workspace"}
            </strong>
            <p>{tasks.length} tasks in your workspace</p>
          </div>
        </div>
        <button
          className="logout"
          onClick={signOut}
        >
          <Power size={16} /> Sign out
        </button>
      </div>
    </>
  );
  const calendar = (
    <>
      <div className="section-label">
        <CalendarDays size={16} /> YOUR SCHEDULE
      </div>
      <DayPicker
        mode="single"
        selected={selectedDay}
        onSelect={(day) => day && setSelectedDay(day)}
        modifiers={{
          scheduled: tasks
            .filter((task) => task.termination_date && !isComplete(task))
            .map((task) => new Date(task.termination_date)),
        }}
        modifiersClassNames={{ scheduled: "scheduled-day" }}
      />
      <div className="schedule-list">
        <h3>
          {selectedDay.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}{" "}
          <span>/ {dayTasks.length} tasks</span>
        </h3>
        {dayTasks.length ? (
          dayTasks.map((task) => (
            <button
              key={task._id}
              className="schedule-task"
              onClick={() => {
                setDrawer(null);
                setEditing(task);
              }}
            >
              <span
                className={`status-dot ${isComplete(task) ? "done" : ""}`}
              />
              <span className={isComplete(task) ? "completed-text" : ""}>
                {task.directive}
              </span>
            </button>
          ))
        ) : (
          <p className="muted">Nothing scheduled. A little breathing room.</p>
        )}
      </div>
      {profile.showQuote && <div className="quote-card">
        <Quote size={22} />
        <blockquote>“{quote.text}”</blockquote>
        <div>
          <span>{quote.author}</span>
          <button
            className="icon-button"
            aria-label="Refresh inspirational quote"
            onClick={refreshQuote}
            disabled={quoteLoading}
          >
            <RefreshCw size={16} className={quoteLoading ? "spin" : ""} />
          </button>
        </div>
      </div>}
    </>
  );

  return (
    <div className="app-shell" ref={dashboardRef}>
      <div className="dashboard-atmosphere" aria-hidden="true" />
      <SeasonalBackground variant="dashboard" seasonOverride={weather} />
      <a className="skip-link" href="#task-main">
        Skip to tasks
      </a>
      <header className="topbar">
        <div className="brand-group">
          <button
            className="icon-button mobile-menu"
            aria-label="Open navigation"
            onClick={() => setDrawer("navigation")}
          >
            <Menu size={21} />
          </button>
          <Box className="brand-icon" size={27} />
          <span className="brand">
            TASK_OS<span className="brand-version"> / 01</span>
          </span>
        </div>
        <div className="topbar-right">
          <button
            className="icon-button"
            aria-label="Open focus mode"
            data-guide-target={guideStep === "focus" ? "" : undefined}
            onClick={() => openFocus()}
          >
            <Timer size={18} />
          </button>
          <button
            className="icon-button"
            aria-label="Appearance and reminders"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 size={18} />
          </button>
          <span className="connection">
            <span className={`status-dot ${loadError ? "offline" : ""}`} />
            {!workspace.online
              ? "OFFLINE"
              : workspace.syncing
                ? "SYNCING"
                : Object.keys(workspace.pending).length
                  ? "PENDING"
                  : "CONNECTED"}
          </span>
          <span className="user-handle">{profile.displayName || agentHandle}</span>
          <button
            type="button"
            className="profile-trigger"
            aria-label="Profile and preferences"
            aria-haspopup="dialog"
            onClick={() => setProfileMode("edit")}
          >
            <ProfileAvatar key={agentHandle} handle={agentHandle} />
          </button>
        </div>
      </header>
      {taskNavigation("compact-nav")}
      <div className="workspace">
        <aside className="sidebar">{navigation}</aside>
        <main id="task-main" className="task-main">
          <div className="workspace-heading">
            <div className="page-heading">
              <div>
                <div className="eyebrow">
                  {profile.displayName ? `Welcome, ${profile.displayName}` : "YOUR PERSONAL COMMAND CENTER"}
                </div>
                <h1>{category}</h1>
                <p>{current.description}</p>
              </div>
              <div className="heading-actions">
                <button
                  className="icon-button"
                  aria-label="Refresh tasks"
                  onClick={() => fetchTasks()}
                  disabled={loading}
                >
                  <RefreshCw size={18} className={loading ? "spin" : ""} />
                </button>
                <button
                  className="icon-button calendar-toggle"
                  aria-label="Open schedule"
                  onClick={() => setDrawer("calendar")}
                >
                  <CalendarDays size={19} />
                </button>
              </div>
            </div>
            {guide && !guideInFocus ? guide : (
              <div className="progress-strip">
                <CheckCheck size={19} />
                <span>
                  <strong>{completed}</strong> of {tasks.length} tasks complete
                </span>
                <progress
                  aria-label="Workspace completion"
                  value={completed}
                  max={tasks.length || 1}
                />
                <span>
                  {tasks.length ? Math.round((completed / tasks.length) * 100) : 0}%
                </span>
              </div>
            )}
          </div>
          <div className="task-toolbar">
            <div className="search-field">
              <Search size={18} />
              <input
                aria-label="Search tasks"
                placeholder="Search tasks…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && (
                <button
                  className="icon-button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <label className="sort-field">
              <ArrowDownWideNarrow size={17} />
              <span className="sr-only">Sort tasks</span>
              <GlassSelect
                aria-label="Sort tasks"
                value={sort}
                onValueChange={setSort}
                options={[
                  { value: "manual", label: "My order / Drag tasks" },
                  { value: "newest", label: "Newest first" },
                  { value: "due", label: "Due date" },
                  { value: "priority", label: "Priority" },
                  { value: "title", label: "Alphabetical" },
                ]}
              />
            </label>
          </div>
          <div className="category-filter">
            <label>
              Category{" "}
              <GlassSelect
                aria-label="Filter by category"
                value={taskCategory}
                onValueChange={setTaskCategory}
                options={[
                  { value: "all", label: "All categories" },
                  ...taskCategories.map((label) => ({ value: label, label })),
                ]}
              />
            </label>
            <button type="button" className="text-button workspace-template-button" onClick={() => setTemplatesOpen(true)}>
              <Files size={14} aria-hidden="true" /> Templates
            </button>
            {sort === "manual" && (
              <span>Drag tasks or use their move buttons to reorder.</span>
            )}
          </div>
          <div className="task-feed custom-scrollbar">
            {profile.pinnedSections.length > 0 && (
              <nav className="workspace-pins" aria-label="Pinned dashboard sections">
                {profile.pinnedSections.map((section) => {
                  const action = pinnedActions[section];
                  return (
                    <button type="button" className="secondary-button" key={section} onClick={action.open}>
                      <action.icon size={15} aria-hidden="true" />
                      {dashboardSections[section]}
                      {action.count !== undefined && <span className="count">{action.count}</span>}
                    </button>
                  );
                })}
              </nav>
            )}
            {Object.entries(workspace.conflicts).map(([id, remote]) => (
              <div className="error-panel" key={id}>
                <p>
                  A task changed elsewhere: {remote.directive}. Your local edit
                  is kept until you choose.
                </p>
                <button
                  className="secondary-button"
                  onClick={() => workspace.resolve(id, true)}
                >
                  Keep my edit
                </button>
                <button
                  className="secondary-button"
                  onClick={() => workspace.resolve(id, false)}
                >
                  Use server version
                </button>
              </div>
            ))}
            <div className="list-caption">
              <span>{search ? "SEARCH RESULTS" : "TASK QUEUE"}</span>
              <span>
                {visible.length} {visible.length === 1 ? "task" : "tasks"}
              </span>
            </div>
            {loadError && (
              <div className="error-panel" role="alert">
                <p>{loadError}</p>
                <button className="text-button" onClick={() => fetchTasks()}>
                  Retry connection
                </button>
              </div>
            )}
            <section
              className="task-list"
              aria-label={`${category} tasks`}
              aria-busy={loading}
            >
              {loading && tasks.length === 0 ? (
                <div role="status">
                  <span className="sr-only">Loading tasks</span>
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="task-skeleton" aria-hidden="true">
                      <div />
                      <div />
                    </div>
                  ))}
                </div>
              ) : !loadError && visible.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    {category === "Archived" ? (
                      <Archive size={28} />
                    ) : (
                      <CheckCheck size={28} />
                    )}
                  </div>
                  <h2>
                    {search
                      ? "No matching tasks"
                      : category === "Archived"
                        ? "Your wins will live here"
                        : category === "Important"
                          ? "A clear priority list"
                          : category === "My Day"
                            ? "A fresh start for today"
                            : "Your next idea starts here"}
                  </h2>
                  <p>
                    {search
                      ? "Try a different search or clear your filters."
                      : category === "My Day"
                        ? "Tasks due today appear here. Add one below, or explore all your tasks."
                        : category === "Important"
                          ? "Star a task to keep it in focus."
                          : category === "Archived"
                            ? "Complete a task and it will appear in your archive."
                            : "Turn something on your mind into something you can do."}
                  </p>
                  {search ? (
                    <button
                      className="text-button"
                      onClick={() => setSearch("")}
                    >
                      Clear search
                    </button>
                  ) : (
                    <button
                      className="text-button"
                      onClick={() =>
                        category === "My Day" || category === "Important"
                          ? selectView("All Tasks")
                          : composer.current?.focus()
                      }
                    >
                      {category === "My Day" || category === "Important"
                        ? "View all tasks"
                        : "Add your first task"}
                    </button>
                  )}
                </div>
              ) : (
                visible.map((task, index) => (
                  <TaskRow
                    key={task._id}
                    task={task}
                    disabled={false}
                    busy={false}
                    manual={sort === "manual" && category !== "Archived"}
                    onReorder={reorder}
                    onMoveUp={
                      index > 0
                        ? () => reorder(task._id, visible[index - 1]._id)
                        : null
                    }
                    onMoveDown={
                      index < visible.length - 1
                        ? () => reorder(task._id, visible[index + 1]._id)
                        : null
                    }
                    onSubtask={(id) => toggleSubtask(task, id)}
                    onFocus={() => openFocus(task._id)}
                    onToggle={() => mutate(task._id, "toggle")}
                    onStar={() => mutate(task._id, "star")}
                    onDelete={() => mutate(task._id, "delete")}
                    onEdit={() => setEditing(task)}
                  />
                ))
              )}
            </section>
          </div>
          <TaskForm
            onSave={saveTask}
            defaultToday={category === "My Day"}
            inputRef={composer}
            templatesRef={templatesRef}
            categories={taskCategories}
            suggestedCategory={profile.goal}
            guideStep={guideStep}
            onOpenDetails={() => advanceTour("details")}
          />
          <footer className="workspace-footer">
            <span>SMALL STEPS. REAL PROGRESS.</span>
            <span>TASK_OS / PERSONAL</span>
          </footer>
        </main>
        <aside className="calendar-sidebar">{calendar}</aside>
      </div>
      {showProfile && (
        <ProfileSettings
          profile={profile}
          handle={agentHandle}
          setup={profileMode === "setup"}
          onSave={saveProfile}
          syncStatus={account.status}
          savedLocally={account.savedLocally}
          onClose={() => profileMode === "setup" ? saveProfile(defaultProfile) : setProfileMode(null)}
          onAppearance={() => {
            setProfileMode(null);
            setSettingsOpen(true);
          }}
        />
      )}
      {settingsOpen && (
        <Modal
          title="Appearance and reminders"
          onClose={() => setSettingsOpen(false)}
        >
          <AppearanceSettings
            weather={weather}
            onWeatherChange={(value) => account.update({ weather: value })}
            onAppearanceChange={(values) => {
              const patch = Object.fromEntries(Object.entries(values)
                .filter(([name]) => appearanceKeys.includes(name)));
              if (Object.keys(patch).length) account.update(patch);
            }}
            onReplayTour={() => openTour(true)}
          />
        </Modal>
      )}
      <FocusMode
        tasks={focusTasks}
        agentId={agentId}
        requestedTaskId={focusTaskId}
        defaultMinutes={profile.focusMinutes}
        systemNotifications={preferences.notifications}
        open={focusOpen}
        onClose={() => setFocusOpen(false)}
        onOpen={() => openFocus(focusTaskId)}
        onComplete={(id) => mutate(id, "toggle")}
        guide={guideInFocus ? guide : null}
        onStart={() => advanceTour("focus")}
      />
      {drawer === "upcoming" && (
        <Modal title="Upcoming tasks" onClose={() => setDrawer(null)}>
          {upcomingTasks.length ? (
            <div className="upcoming-tasks">
              {upcomingTasks.map((task) => (
                <button
                  type="button"
                  className="secondary-button"
                  key={task._id}
                  onClick={() => {
                    setDrawer(null);
                    setEditing(task);
                  }}
                >
                  <span>{task.directive}</span>
                  <time dateTime={dateKey(new Date(task.termination_date))}>
                    {new Date(task.termination_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </time>
                </button>
              ))}
            </div>
          ) : <p>No upcoming tasks. Add a future due date to see it here.</p>}
        </Modal>
      )}
      {drawer && drawer !== "upcoming" && (
        <Modal
          title={
            drawer === "calendar" ? "Your schedule" : "Workspace navigation"
          }
          onClose={() => setDrawer(null)}
          className="drawer"
        >
          <div
            className={drawer === "calendar" ? "drawer-calendar" : "drawer-nav"}
          >
            {drawer === "calendar" ? calendar : navigation}
          </div>
        </Modal>
      )}
      {templatesOpen && (
        <TaskTemplates
          goal={profile.goal}
          templates={accountValues.templates ?? []}
          onSave={(templates) => account.update({ templates })}
          onApply={applyTemplate}
          onClose={() => setTemplatesOpen(false)}
        />
      )}
      {editing && (
        <Modal title="Edit task" onClose={() => setEditing(null)}>
          <TaskForm
            initial={editing}
            categories={taskCategories}
            onSave={saveTask}
            onCancel={() => setEditing(null)}
          />
        </Modal>
      )}
      {notice && (
        <div
          className={`toast ${notice.type}`}
          role={notice.type === "error" ? "alert" : "status"}
        >
          <span>
            {notice.type === "success" && <Check size={18} />}
            {notice.text}
          </span>
          {notice.undo && (
            <button
              className="secondary-button"
              onClick={() => {
                try {
                  workspace.write([
                    {
                      ...notice.undo,
                      revision:
                        workspace.tasks.find(
                          (task) => task._id === notice.undo._id,
                        )?.revision ?? 0,
                      deleted_at: null,
                    },
                  ]);
                  setNotice({ type: "success", text: "Task restored." });
                } catch {
                  setNotice({
                    type: "error",
                    text: "Could not restore this task.",
                  });
                }
              }}
            >
              Undo
            </button>
          )}
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
          >
            <X size={17} />
          </button>
        </div>
      )}
    </div>
  );
}

function TaskRow({
  task,
  disabled,
  busy,
  onToggle,
  onStar,
  onDelete,
  onEdit,
  manual,
  onReorder,
  onMoveUp,
  onMoveDown,
  onSubtask,
  onFocus,
}) {
  const complete = isComplete(task);
  const overdue =
    task.termination_date &&
    dateKey(new Date(task.termination_date)) < dateKey(new Date()) &&
    !complete;
  return (
    <article
      className={`task-row ${complete ? "is-complete" : ""}`}
      aria-busy={busy}
      draggable={manual && !complete}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/task-id", task._id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(event) => {
        if (manual) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
        }
      }}
      onDrop={(event) => {
        if (manual) {
          event.preventDefault();
          const id = event.dataTransfer.getData("text/task-id");
          if (id) onReorder(id, task._id);
        }
      }}
    >
      {manual && (
        <GripVertical size={14} className="drag-grip" aria-hidden="true" />
      )}
      <button
        className="icon-button completion-button"
        aria-label={`${complete ? "Mark incomplete" : "Complete task"}: ${task.directive}`}
        aria-pressed={complete}
        disabled={disabled}
        onClick={onToggle}
      >
        {busy ? (
          <Loader2 size={21} className="spin" />
        ) : complete ? (
          <CheckCheck size={22} />
        ) : (
          <Circle size={22} />
        )}
      </button>
      <div className="task-content">
        <button
          className="task-title task-title-button"
          onClick={onEdit}
          aria-label={"Open task details: " + task.directive}
        >
          {task.directive}
        </button>
        {task.notes && <p className="task-notes-preview">{task.notes}</p>}
        <div className="task-meta">
          <span>{task.category || "General"}</span>
          {task.recurrence && task.recurrence !== "none" && (
            <span>Repeats {task.recurrence}</span>
          )}
          {task.subtasks?.length > 0 && (
            <span>
              {task.subtasks.filter((item) => item.completed).length}/
              {task.subtasks.length} subtasks
            </span>
          )}
          {task.termination_date && (
            <span className={overdue ? "overdue" : ""}>
              <CalendarDays size={13} />
              {overdue && "Overdue · "}
              {new Date(task.termination_date).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          )}
          {task.reminder_time && <span>Reminder {task.reminder_time}</span>}
          {task.threat_level !== "LOW_THREAT" && (
            <span className="priority-label">
              {task.threat_level === "CRITICAL"
                ? "Important"
                : task.threat_level === "HIGH_THREAT"
                  ? "High priority"
                  : "Medium priority"}
            </span>
          )}
        </div>
      </div>
      {task.subtasks?.length > 0 && (
        <div className="row-subtasks">
          {task.subtasks.slice(0, 3).map((item) => (
            <label key={item.id}>
              <input
                type="checkbox"
                checked={item.completed}
                onChange={() => onSubtask(item.id)}
              />
              <span className={item.completed ? "completed-text" : ""}>
                {item.title}
              </span>
            </label>
          ))}
        </div>
      )}
      <div className="task-actions">
        {manual && (
          <>
            <button
              className="icon-button"
              aria-label={"Move up: " + task.directive}
              disabled={!onMoveUp}
              onClick={onMoveUp}
            >
              <ArrowUp size={16} />
            </button>
            <button
              className="icon-button"
              aria-label={"Move down: " + task.directive}
              disabled={!onMoveDown}
              onClick={onMoveDown}
            >
              <ArrowDown size={16} />
            </button>
          </>
        )}
        {!complete && (
          <button
            className="icon-button"
            aria-label={"Focus on: " + task.directive}
            onClick={onFocus}
          >
            <Timer size={16} />
          </button>
        )}
        <button
          className="icon-button"
          aria-label={`Edit task: ${task.directive}`}
          disabled={disabled}
          onClick={onEdit}
        >
          <Pencil size={16} />
        </button>
        <button
          className={`icon-button ${task.threat_level === "CRITICAL" ? "starred" : ""}`}
          aria-label={`Toggle importance: ${task.directive}`}
          aria-pressed={task.threat_level === "CRITICAL"}
          disabled={disabled}
          onClick={onStar}
        >
          <Star
            size={17}
            fill={task.threat_level === "CRITICAL" ? "currentColor" : "none"}
          />
        </button>
        <button
          className="icon-button danger"
          aria-label={`Delete task: ${task.directive}`}
          disabled={disabled}
          onClick={onDelete}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  );
}
