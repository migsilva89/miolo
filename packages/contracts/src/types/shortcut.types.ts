import { z } from 'zod';

const shortcutModifier = String.raw`(?:command|cmd|control|ctrl|option|alt|shift|super|meta|commandorcontrol|cmdorctrl)`;

const shortcutKey = String.raw`(?:[a-z0-9]|f(?:[1-9]|1[0-9]|2[0-4])|space|return|enter|escape|esc|tab|backspace|delete|up|down|left|right|home|end|pageup|pagedown|plus|minus)`;

export const shortcutKeys = z
  .string()
  .max(64)
  .regex(new RegExp(`^(?:${shortcutModifier}\\+)+${shortcutKey}$`, 'iu'), 'One or more of Command, Control, Option, Alt or Shift, then a key, joined by +.');
