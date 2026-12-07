import { useProviders } from '../../hooks/use-providers';
import { DialogAi } from '../dialog/dialog-ai';
import { DialogJudge } from '../dialog/dialog-judge';
import { DialogPiLogins } from '../dialog/dialog-pi-logins';
import { DialogWebSearch } from '../dialog/dialog-web-search';

export function SettingsAi() {
  const providers = useProviders();
  const connected = providers.list ? providers.list.providers.filter((provider) => provider.connected).map((provider) => provider.id).join(',') : null;

  return (
    <>
      <DialogPiLogins onChanged={() => void providers.reload()} />
      <DialogAi
        all
        providers={providers}
      />
      <DialogWebSearch />
      {connected === null ? null : <DialogJudge connected={connected} />}
    </>
  );
}
