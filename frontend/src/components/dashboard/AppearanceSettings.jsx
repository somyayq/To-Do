import { useState } from "react";
import usePreferences from "../../hooks/usePreferences";
import { sendSystemNotification } from "../../hooks/useReminders";
import GlassSelect from "../ui/GlassSelect";

export default function AppearanceSettings({ weather, onWeatherChange, onReplayTour, onAppearanceChange }) {
  const [settings, update] = usePreferences();
  const [message, setMessage] = useState("");
  function change(values) {
    try {
      update(values);
      onAppearanceChange(values);
      setMessage("");
    } catch {
      setMessage("Your browser could not save these settings.");
    }
  }
  async function enableNotifications() {
    if (!("Notification" in window)) {
      setMessage(
        "This browser does not support system notifications. In-app reminders still work.",
      );
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      change({ notifications: permission === "granted" });
      setMessage(
        permission === "granted"
          ? "System reminders enabled."
          : "Notifications were not enabled. You can change this in browser site settings.",
      );
    } catch {
      setMessage(
        "Notifications are unavailable here. Use HTTPS or localhost and check browser permissions.",
      );
    }
  }
  return (
    <div className="settings-content">
      <button type="button" className="secondary-button" onClick={onReplayTour}>
        Replay workspace tour
      </button>
      <label className="dashboard-weather">
        <span>Dashboard weather</span>
        <GlassSelect
          aria-label="Dashboard weather"
          value={weather}
          onValueChange={onWeatherChange}
          options={[
            { value: "auto", label: "Weather: Automatic" },
            { value: "winter", label: "Winter / Snow" },
            { value: "spring", label: "Spring / Blossoms" },
            { value: "summer", label: "Summer / Fireflies" },
            { value: "autumn", label: "Autumn / Leaves" },
          ]}
        />
      </label>
      <label className="setting-toggle">
        <span>Decorative animations</span>
        <input
          type="checkbox"
          checked={settings.animations}
          onChange={(e) => change({ animations: e.target.checked })}
        />
      </label>
      <label>
        Weather intensity{" "}
        <output>{Math.round(settings.weatherIntensity * 100)}%</output>
        <input
          aria-label="Weather intensity"
          type="range"
          min="0"
          max="1.5"
          step="0.1"
          value={settings.weatherIntensity}
          onChange={(e) => change({ weatherIntensity: Number(e.target.value) })}
        />
      </label>
      <label>
        Glass opacity{" "}
        <output>{Math.round(settings.glassOpacity * 100)}%</output>
        <input
          aria-label="Glass opacity"
          type="range"
          min="0.1"
          max="0.85"
          step="0.01"
          value={settings.glassOpacity}
          onChange={(e) => change({ glassOpacity: Number(e.target.value) })}
        />
      </label>
      <label>
        Glass blur <output>{settings.glassBlur}px</output>
        <input
          aria-label="Glass blur"
          type="range"
          min="0"
          max="20"
          step="1"
          value={settings.glassBlur}
          onChange={(e) => change({ glassBlur: Number(e.target.value) })}
        />
      </label>
      <div className="settings-section">
        <h3>Reminders</h3>
        <p>
          In-app reminders work while this app is open. Enable system
          notifications to receive desktop alerts too. Closed-app push
          notifications are not configured.
        </p>
        <button
          className="secondary-button"
          onClick={
            settings.notifications
              ? () => change({ notifications: false })
              : enableNotifications
          }
        >
          {settings.notifications
            ? "Disable system reminders"
            : "Enable system reminders"}
        </button>
        {settings.notifications && (
          <button
            className="text-button"
            onClick={() =>
              sendSystemNotification(
                "Task OS",
                "Your reminders are ready.",
                "test-reminder",
              ).catch(() =>
                setMessage("Could not deliver the test notification."),
              )
            }
          >
            Send a test notification
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="field-hint">
          {message}
        </p>
      )}
    </div>
  );
}
