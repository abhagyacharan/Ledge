"use client";

import { useId, useState, type ReactNode } from "react";
import { trimTime } from "@/lib/dates";
import { PlanSelect } from "@/modules/planner/components/review/plan-select";
import {
  DeviceReminders,
  type ReminderDevice,
} from "@/modules/reminders/components/device-reminders";
import { updateReminderSettingsAction } from "@/modules/reminders/notification-actions";
import { REMINDER_DEFAULT_OPTIONS } from "@/modules/reminders/push-support";
import { SavedMark } from "./saved-mark";
import { ErrorLine, GroupLabel, settingsCard, Sub, Switch } from "./ui";
import { useSave } from "./use-save";

type Values = {
  reminderDefault: string;
  morning: string;
  evening: string;
  dayNudgesOn: boolean;
  billRemindersOn: boolean;
  quietStart: string | null;
  quietEnd: string | null;
};

const QUIET_START = "23:00";
const QUIET_END = "07:00";

const timeInput =
  "h-11 rounded-xl bg-dash-well px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9 md:text-sm";

type Saver = ReturnType<typeof useSave>;

/** A group heading with its "Saved" mark. */
function Group({ id, label, saver }: { id: string; label: string; saver: Saver }) {
  return (
    <div className="flex items-center">
      <GroupLabel id={id}>{label}</GroupLabel>
      <SavedMark at={saver.savedAt} />
    </div>
  );
}

/** A card row with a title, a hint and a switch. */
function SwitchRow({
  id,
  title,
  hint,
  on,
  onChange,
}: {
  id: string;
  title: string;
  hint: ReactNode;
  on: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start gap-3 p-4">
      <span className="min-w-0 flex-1">
        <span id={`${id}-label`} className="block text-[15px] font-semibold">
          {title}
        </span>
        <Sub className="mt-0.5">
          <span id={`${id}-hint`}>{hint}</span>
        </Sub>
      </span>
      <Switch on={on} labelledBy={`${id}-label`} describedBy={`${id}-hint`} onChange={onChange} />
    </div>
  );
}

/**
 * Settings › Notifications: reminders on this device, the devices that have them, a test, then the
 * default for timed tasks, the morning and evening times, the day nudges, bill reminders and quiet
 * hours (docs/specs/reminders.md §5, §6, §14, §15). Each setting saves on its own with "Saved"; a
 * failure puts the old value back with "Couldn't save".
 */
export function NotificationsSection({
  publicKey,
  devices,
  settings,
}: {
  publicKey: string;
  devices: ReminderDevice[];
  settings: {
    reminderDefault: string;
    reminderMorningTime: string;
    reminderEveningTime: string;
    dayNudgesOn: boolean;
    billRemindersOn: boolean;
    quietStart: string | null;
    quietEnd: string | null;
  };
}) {
  const ids = useId();
  const [values, setValues] = useState<Values>({
    reminderDefault: settings.reminderDefault,
    morning: trimTime(settings.reminderMorningTime),
    evening: trimTime(settings.reminderEveningTime),
    dayNudgesOn: settings.dayNudgesOn,
    billRemindersOn: settings.billRemindersOn,
    quietStart: settings.quietStart ? trimTime(settings.quietStart) : null,
    quietEnd: settings.quietEnd ? trimTime(settings.quietEnd) : null,
  });
  const defaultSave = useSave();
  const timesSave = useSave();
  const nudgeSave = useSave();
  const billSave = useSave();
  const quietSave = useSave();
  const [morningDraft, setMorningDraft] = useState(values.morning);
  const [eveningDraft, setEveningDraft] = useState(values.evening);
  const [startDraft, setStartDraft] = useState(values.quietStart ?? QUIET_START);
  const [endDraft, setEndDraft] = useState(values.quietEnd ?? QUIET_END);

  const quietOn = values.quietStart !== null && values.quietEnd !== null;

  function persist(saver: Saver, next: Values) {
    const before = values;
    saver.save(
      () =>
        updateReminderSettingsAction({
          reminderDefault: next.reminderDefault,
          reminderMorningTime: next.morning,
          reminderEveningTime: next.evening,
          dayNudgesOn: next.dayNudgesOn,
          billRemindersOn: next.billRemindersOn,
          quietStart: next.quietStart,
          quietEnd: next.quietEnd,
        }),
      {
        apply: () => setValues(next),
        undo: () => {
          setValues(before);
          setMorningDraft(before.morning);
          setEveningDraft(before.evening);
          setStartDraft(before.quietStart ?? QUIET_START);
          setEndDraft(before.quietEnd ?? QUIET_END);
        },
      },
    );
  }

  function saveTime(which: "morning" | "evening", draft: string) {
    if (!draft) {
      if (which === "morning") setMorningDraft(values.morning);
      else setEveningDraft(values.evening);
      return;
    }
    if (draft === values[which]) return;
    persist(timesSave, { ...values, [which]: draft });
  }

  function saveQuietTime(which: "start" | "end", value: string) {
    if (!quietOn || !value) return;
    const next =
      which === "start" ? { ...values, quietStart: value } : { ...values, quietEnd: value };
    if (next.quietStart === values.quietStart && next.quietEnd === values.quietEnd) return;
    persist(quietSave, next);
  }

  return (
    <>
      <DeviceReminders publicKey={publicKey} devices={devices} />

      <Group id={`${ids}-default`} label="Tasks with a time" saver={defaultSave} />
      <div className={`${settingsCard} flex flex-col gap-2 p-4`}>
        <PlanSelect
          variant="field"
          label="Default reminder for tasks with a time"
          value={values.reminderDefault}
          options={REMINDER_DEFAULT_OPTIONS}
          onChange={(value) => {
            if (value === values.reminderDefault) return;
            persist(defaultSave, { ...values, reminderDefault: value });
          }}
        />
        {defaultSave.retry ? (
          <ErrorLine onRetry={defaultSave.retry}>Couldn&apos;t save.</ErrorLine>
        ) : (
          <Sub>
            Every task with a date and a time, old ones too. A task can still pick its own, or none.
          </Sub>
        )}
      </div>

      <Group id={`${ids}-today`} label="Tasks due today" saver={nudgeSave} />
      <div className={settingsCard}>
        <SwitchRow
          id={`${ids}-nudges`}
          title="Remind me about tasks due today"
          hint="One notification in the morning and one in the evening, listing today's tasks that have no time."
          on={values.dayNudgesOn}
          onChange={(next) => persist(nudgeSave, { ...values, dayNudgesOn: next })}
        />
        {nudgeSave.retry ? (
          <div className="px-4 pb-3">
            <ErrorLine onRetry={nudgeSave.retry}>Couldn&apos;t save.</ErrorLine>
          </div>
        ) : null}
      </div>

      <Group id={`${ids}-bills`} label="Money" saver={billSave} />
      <div className={settingsCard}>
        <SwitchRow
          id={`${ids}-bill`}
          title="Bill and EMI reminders"
          hint="On the morning an EMI or a repeating payment is due, with Paid and Snooze."
          on={values.billRemindersOn}
          onChange={(next) => persist(billSave, { ...values, billRemindersOn: next })}
        />
        {billSave.retry ? (
          <div className="px-4 pb-3">
            <ErrorLine onRetry={billSave.retry}>Couldn&apos;t save.</ErrorLine>
          </div>
        ) : null}
      </div>

      <Group id={`${ids}-times`} label="Times" saver={timesSave} />
      <div className={settingsCard}>
        <div className="flex flex-col gap-2 p-4">
          <div className="flex items-center gap-3">
            <label htmlFor={`${ids}-morning-time`} className="flex-1 text-[15px] font-medium">
              Morning
            </label>
            <input
              id={`${ids}-morning-time`}
              type="time"
              value={morningDraft}
              aria-describedby={`${ids}-morning-hint`}
              onChange={(e) => setMorningDraft(e.target.value)}
              onBlur={() => saveTime("morning", morningDraft)}
              className={timeInput}
            />
          </div>
          <span id={`${ids}-morning-hint`}>
            <Sub>
              The morning list, bills, and reminders on tasks with a date but no time come at this
              time.
            </Sub>
          </span>
        </div>
        <div className="flex flex-col gap-2 border-t border-dash-edge p-4">
          <div className="flex items-center gap-3">
            <label htmlFor={`${ids}-evening-time`} className="flex-1 text-[15px] font-medium">
              Evening
            </label>
            <input
              id={`${ids}-evening-time`}
              type="time"
              value={eveningDraft}
              aria-describedby={`${ids}-evening-hint`}
              onChange={(e) => setEveningDraft(e.target.value)}
              onBlur={() => saveTime("evening", eveningDraft)}
              className={timeInput}
            />
          </div>
          <span id={`${ids}-evening-hint`}>
            <Sub>The evening list of what is still open today.</Sub>
          </span>
        </div>
        {timesSave.retry ? (
          <div className="px-4 pb-3">
            <ErrorLine onRetry={timesSave.retry}>Couldn&apos;t save.</ErrorLine>
          </div>
        ) : null}
      </div>

      <Group id={`${ids}-quiet`} label="Quiet hours" saver={quietSave} />
      <div className={settingsCard}>
        <SwitchRow
          id={`${ids}-quiet-switch`}
          title="Hold reminders overnight"
          hint="A reminder that falls in this window waits and arrives when it ends."
          on={quietOn}
          onChange={(next) =>
            persist(
              quietSave,
              next
                ? {
                    ...values,
                    quietStart: startDraft || QUIET_START,
                    quietEnd: endDraft || QUIET_END,
                  }
                : { ...values, quietStart: null, quietEnd: null },
            )
          }
        />
        {quietOn ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-dash-edge px-4 py-3">
            <label className="flex items-center gap-3 text-[15px] font-medium">
              From
              <input
                type="time"
                value={startDraft}
                onChange={(e) => setStartDraft(e.target.value)}
                onBlur={() => saveQuietTime("start", startDraft)}
                className={timeInput}
              />
            </label>
            <label className="flex items-center gap-3 text-[15px] font-medium">
              Until
              <input
                type="time"
                value={endDraft}
                onChange={(e) => setEndDraft(e.target.value)}
                onBlur={() => saveQuietTime("end", endDraft)}
                className={timeInput}
              />
            </label>
          </div>
        ) : null}
        {quietSave.retry ? (
          <div className="px-4 pb-3">
            <ErrorLine onRetry={quietSave.retry}>Couldn&apos;t save.</ErrorLine>
          </div>
        ) : null}
      </div>
    </>
  );
}
