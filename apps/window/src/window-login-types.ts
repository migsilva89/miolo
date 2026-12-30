// What passes between the window and its helper inside a page (window-login-preload.ts).

// new: only a field for choosing a password. user: the first step of a sign-in that asks for the password later.
export type WindowLoginForm = 'password' | 'new' | 'user' | 'none';

export type WindowLoginSeen =
  | { do: 'form'; form: WindowLoginForm }
  | { do: 'sent'; user: string; password: string }
  | { do: 'guarded' };

export interface WindowLoginFill {
  origin: string;
  user: string;
  password: string;
  isSent: boolean;
}
