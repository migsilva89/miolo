import { Errors } from '@miolo/errors';
import { renderSVG } from 'uqr';
import { PHONE_PAIR_MS, PHONE_PAIR_PATH } from './phone.constants';
import { phoneAddress, phoneSecret } from './phone.utils';
import type { PhoneState } from '../../types/phone.types';
import type { PhonePair } from '@miolo/contracts';

export function phoneActionPair(state: PhoneState): PhonePair {
  if (!state.file.isOn || !state.dnsName || !state.file.httpsPort) {
    throw new Errors.CONFLICT({ internal: 'Phone access is off.' });
  }

  const now = Date.now();
  const code = phoneSecret();
  const expiresAt = now + PHONE_PAIR_MS;

  for (const [old, until] of state.codes) {
    if (until <= now) {
      state.codes.delete(old);
    }
  }

  state.codes.set(code, expiresAt);

  const url = `${phoneAddress(state.dnsName, state.file.httpsPort)}${PHONE_PAIR_PATH}?code=${code}`;

  return { url, svg: renderSVG(url, { ecc: 'M', border: 2 }), expiresAt };
}
