import { useId, useRef, useState } from "react";
import { dashboardSections, focusDurations, homeViews, workspaceGoals } from "../../lib/profilePreferences";
import GlassSelect from "../ui/GlassSelect";
import Modal from "../ui/Modal";

const goalOptions = [
  { value: "General", label: "A bit of everything" },
  ...Object.keys(workspaceGoals)
    .filter((goal) => goal !== "General")
    .map((goal) => ({ value: goal, label: goal })),
];
const homeOptions = homeViews.map((view) => ({ value: view, label: view }));
const focusOptions = focusDurations.map((minutes) => ({ value: String(minutes), label: `${minutes} minutes` }));
const syncMessages = {
  synced: "Preferences synced across devices.",
  syncing: "Syncing preferences…",
  local: "Sign in again to sync preferences across devices.",
  "sign-in": "Your sync session expired. Sign in again to reconnect.",
  offline: "Preferences are saved here and will retry when sync is available.",
};

export default function ProfileSettings({
  profile,
  handle,
  setup,
  onSave,
  onClose,
  onAppearance,
  syncStatus,
  savedLocally,
}) {
  const nameId = useId();
  const [draft, setDraft] = useState(profile);
  const changed = useRef(new Set());
  function change(field, value) {
    changed.current.add(field);
    setDraft((current) => ({ ...current, [field]: value }));
  }

  return (
    <Modal title={setup ? "Make Task OS yours" : "Profile & preferences"} onClose={onClose}>
      <form
        className="profile-form"
        onSubmit={(event) => {
          event.preventDefault();
          const next = setup ? { ...draft } : {
            ...profile,
            ...Object.fromEntries([...changed.current].map((name) => [name, draft[name]])),
          };
          onSave({ ...next, displayName: next.displayName.trim() });
        }}
      >
        {setup && <p>Pick a few preferences before you try the Guide. You can change them from your avatar anytime.</p>}
        <div className="profile-field">
          <label htmlFor={nameId}>What should we call you?</label>
          <input
            id={nameId}
            autoComplete="nickname"
            maxLength={32}
            placeholder={handle}
            value={draft.displayName}
            onChange={(event) => change("displayName", event.target.value)}
          />
          <span className="muted">Optional. Your sign-in handle stays the same.</span>
        </div>
        <div className="profile-field">
          <span>What are you organizing?</span>
          <GlassSelect
            aria-label="What are you organizing?"
            value={draft.goal}
            onValueChange={(value) => change("goal", value)}
            options={goalOptions}
          />
        </div>
        <div className="profile-field">
          <span>What should open first?</span>
          <GlassSelect
            aria-label="What should open first?"
            value={draft.homeView}
            onValueChange={(value) => change("homeView", value)}
            options={homeOptions}
          />
        </div>
        {!setup && (
          <>
            <fieldset className="profile-option-group">
              <legend>Dashboard sections</legend>
              {Object.entries(dashboardSections).map(([section, label]) => (
                <label key={section}>
                  <input
                    type="checkbox"
                    checked={draft.pinnedSections.includes(section)}
                    onChange={(event) => change("pinnedSections", event.target.checked
                      ? [...draft.pinnedSections, section]
                      : draft.pinnedSections.filter((pin) => pin !== section))}
                  />
                  Pin {label}
                </label>
              ))}
              <label>
                <input type="checkbox" checked={draft.showQuote} onChange={(event) => change("showQuote", event.target.checked)} />
                Show the daily quote
              </label>
            </fieldset>
            <fieldset className="profile-option-group">
              <legend>Focus preferences</legend>
              <div className="profile-field">
                <span>Default session length</span>
                <GlassSelect
                  aria-label="Default session length"
                  value={String(draft.focusMinutes)}
                  options={focusOptions}
                  onValueChange={(value) => change("focusMinutes", Number(value))}
                />
              </div>
              <p className="muted">A notification appears when the timer ends.</p>
            </fieldset>
            <p className="muted" role="status">
              {savedLocally || syncStatus === "synced"
                ? syncMessages[syncStatus]
                : "This browser could not save your changes locally."}
            </p>
          </>
        )}
        <div className="profile-actions">
          <button
            type="button"
            className="text-button"
            onClick={setup ? onClose : onAppearance}
          >
            {setup ? "Skip setup" : "Appearance and reminders"}
          </button>
          <button type="submit" className="primary-button">
            {setup ? "Save & start Guide" : "Save preferences"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
