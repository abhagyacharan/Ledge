/**
 * A phone's status bar (time, signal, battery) drawn over the top of an app picture, whose top is
 * the app's own blank safe area. Sized from the screen's width, so it fits every phone frame.
 */
export function StatusBar() {
  return (
    <div className="sbar" aria-hidden="true">
      <span>9:41</span>
      <span className="sbar-ic">
        <svg viewBox="0 0 18 12" width="1.35em" height="0.9em" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="0.8" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="0.8" />
          <rect x="10" y="3" width="3" height="9" rx="0.8" />
          <rect x="15" y="0" width="3" height="12" rx="0.8" />
        </svg>
        <svg viewBox="0 0 27 13" width="2em" height="0.96em" fill="none">
          <rect
            x="0.5"
            y="0.5"
            width="23"
            height="12"
            rx="3.5"
            stroke="currentColor"
            opacity="0.4"
          />
          <rect x="2.5" y="2.5" width="19" height="8" rx="2" fill="currentColor" />
          <path d="M25 4.5v4a2 2 0 0 0 0-4z" fill="currentColor" opacity="0.45" />
        </svg>
      </span>
    </div>
  );
}
