import { Dialog, DialogContent, Tooltip } from '@miolo/ui';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { rpc } from '../../services/rpc/rpc.client';
import frame from '../dialog/dialog-frame.module.css';
import { HomeAddBot } from './home-add-bot';
import { HomeAddChoose } from './home-add-choose';
import { HomeAddSpace } from './home-add-space';
import styles from './home-add.module.css';
import toolStyles from './home-tools.module.css';
import type { BotTarget, InstanceSummary, ModuleSummary } from '@miolo/contracts';

interface HomeAddMenuProps {
  instances: InstanceSummary[];
  onAdded: (instanceId: string) => Promise<void>;
  onChat: (bot: BotTarget) => Promise<void>;
  opensAtSpace: boolean;
}

export function HomeAddMenu({ instances, onAdded, onChat, opensAtSpace }: HomeAddMenuProps) {
  const [modules, setModules] = useState<ModuleSummary[]>([]);
  const [isOpen, setIsOpen] = useState(opensAtSpace);
  const [step, setStep] = useState<'choose' | 'space' | 'bot'>(opensAtSpace ? 'space' : 'choose');
  const close = () => setIsOpen(false);

  const openMenu = async () => {
    setModules(await rpc.modules.list());
    setStep('choose');
    setIsOpen(true);
  };

  useEffect(() => {
    void rpc.modules.list().then(setModules, () => undefined);
  }, []);

  const ask = async () => {
    const bot = await rpc.bots.spaceBuilder();

    close();
    await onChat(bot);
  };

  return (
    <div className={toolStyles.tools}>
      <Tooltip content="Add" side="bottom">
        <button
          aria-label="Add"
          className={toolStyles.tool}
          type="button"
          onClick={() => void openMenu()}
        >
          <Plus size={16} />
        </button>
      </Tooltip>
      <Dialog
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            close();
          }
        }}
      >
        <DialogContent
          bare
          className={`${frame.frame} ${styles.dialog}`}
          data-size={step === 'bot' ? 'small' : undefined}
          overlayClassName={frame.backdrop}
          title="Add"
        >
          {step === 'choose' ? (
            <HomeAddChoose
              modules={modules}
              onAsk={() => void ask()}
              onBot={() => setStep('bot')}
              onClose={close}
              onSpace={() => setStep('space')}
            />
          ) : null}
          {step === 'space' ? (
            <HomeAddSpace
              instances={instances}
              modules={modules}
              onAdded={async (instanceId) => {
                close();
                await onAdded(instanceId);
              }}
              onBack={() => setStep('choose')}
              onClose={close}
            />
          ) : null}
          {step === 'bot' ? (
            <HomeAddBot
              instances={instances}
              onBack={() => setStep('choose')}
              onClose={close}
              onMade={async (bot) => {
                close();
                await onChat(bot);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
