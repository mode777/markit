# Feature: Settings
Confirm and manage what MarkIt can access on this device.

## Requirements

- `SETTINGS-CONNECTION` — Show and manage the device connection.
  While a connection exists, MarkIt shall show the vdir name, token role, and a disconnect action in Settings.
  Rationale: The user needs a place to confirm what the app can access and to remove the token.
  Fit: Settings shows the verified vdir and role; disconnecting clears the token and returns to connect.

- `SETTINGS-TYPE-SIZE` — Adjust reading text size.
  MarkIt shall let the reader set reading text size from 17 to 23 px in one-pixel steps, apply it live, and show the current value.
  Rationale: Reading comfort changes with eyes, light, and device.
  Fit: Plus/minus controls change the rendered reading size and the displayed value at the bounds.

- `SETTINGS-TYPE-LEADING` — Choose line height.
  MarkIt shall offer Compact, Comfortable, and Airy line heights and apply the selection live.
  Rationale: Line spacing is as important as size for long-form reading.
  Fit: Selecting each option changes the computed reading line height.

- `SETTINGS-TYPE-PERSIST` — Keep reading preferences.
  MarkIt shall persist text size and line height on the device and restore them on launch.
  Rationale: Re-setting type on every visit defeats the purpose of a reader.
  Fit: Reloading the app restores both values and applies them before the reader is used.

- `SETTINGS-TYPE-BOUNDS` — Keep the largest size phone-safe.
  MarkIt shall avoid page-level horizontal overflow at 320 px with the maximum text size.
  Rationale: Larger type must reflow, not clip.
  Fit: A 320 px viewport at 23 px shows no horizontal page scroll.
