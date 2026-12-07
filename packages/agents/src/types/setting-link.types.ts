import { BOT_SETTING_PAGES } from '@miolo/contracts';
import { Type } from 'typebox';
import { z } from 'zod';

const settingLinkInput = z.object({ setting: z.enum(BOT_SETTING_PAGES) }).strict();

export const settingLinkParameters = Type.Unsafe<z.infer<typeof settingLinkInput>>(z.toJSONSchema(settingLinkInput));
