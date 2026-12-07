import { BotFace, Button, GlassCard } from '@miolo/ui';
import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { welcomeIntroSound } from './welcome-intro-sound';
import styles from './welcome-intro.module.css';
import { welcomeIntroCues, welcomeIntroDraw, welcomeIntroScene, welcomeIntroStage } from './welcome-intro.utils';
import { WELCOME_CHATS, WELCOME_EXAMPLES, WELCOME_INTRO_TIMES } from './welcome.constants';
import type * as WelcomeTypes from '../../types/welcome.types';

const WELCOME_INTRO_TITLE = 'Miolo';
const WELCOME_INTRO_LINE = 'One brain for everything you look after.';

function WelcomeIntroStage() {
  return (
    <>
      {WELCOME_EXAMPLES.map((example) => (
        <div
          data-card
          className={styles.example}
          key={example.label}
          style={{ left: `${example.x * 100}%`, top: `${example.y * 100}%` }}
        >
          <span className={styles.faces}>
            {example.faces.map((face, index) => (
              <span
                className={styles.face}
                key={`${face.body}-${face.color}`}
                style={{ transitionDelay: `${300 + index * 120}ms` }}
              >
                <BotFace
                  body={face.body}
                  color={face.color}
                  mood="resting"
                  size={22}
                />
              </span>
            ))}
          </span>
          <GlassCard
            icon={<span className={styles.icon}>{example.icon}</span>}
            level={example.level}
            reason={example.reason}
            title={example.label}
          />
        </div>
      ))}
      {WELCOME_CHATS.map((chat) => {
        const face = WELCOME_EXAMPLES.find((example) => example.label === chat.example)?.faces[0];

        return (
          <div
            data-chat
            className={styles.chat}
            key={chat.example}
            style={{ left: `${chat.x * 100}%`, top: `${chat.y * 100}%` }}
          >
            <span className={styles.chatHead}>
              {face ? (
                <BotFace
                  body={face.body}
                  color={face.color}
                  mood="resting"
                  size={18}
                />
              ) : null}
              <b>{chat.name}</b>
              <small>{chat.example}</small>
            </span>
            <span className={styles.dots}><i /><i /><i /></span>
            {chat.lines.map((line) => (
              <span
                className={styles.line}
                data-line={line}
                key={line}
              />
            ))}
            <span className={styles.answers}>
              {chat.answers.map((answer) => <span key={answer}>{answer}</span>)}
            </span>
          </div>
        );
      })}
    </>
  );
}

interface WelcomeIntroTitleProps {
  isShown: boolean;
  onNext: () => void;
}

function WelcomeIntroTitle({ isShown, onNext }: WelcomeIntroTitleProps) {
  return (
    <div className={styles.title} data-on={isShown || undefined}>
      <h1 aria-label={WELCOME_INTRO_TITLE}>
        {WELCOME_INTRO_TITLE.split('').map((letter, index) => (
          <span
            aria-hidden="true"
            className={styles.letter}
            key={`${letter}-${index}`}
            style={{ transitionDelay: `${index * 90}ms` }}
          >{letter}</span>
        ))}
      </h1>
      <p aria-label={WELCOME_INTRO_LINE}>
        {WELCOME_INTRO_LINE.split(' ').map((word, index) => (
          <span
            aria-hidden="true"
            className={styles.word}
            key={`${word}-${index}`}
            style={{ transitionDelay: `${900 + index * 70}ms` }}
          >{`${word} `}</span>
        ))}
      </p>
      <span className={styles.start} inert={!isShown}>
        <Button data-start="" onClick={onNext}>Get started</Button>
      </span>
    </div>
  );
}

interface WelcomeIntroProps {
  onNext: () => void;
}

export function WelcomeIntro({ onNext }: WelcomeIntroProps) {
  const [isAwake, setIsAwake] = useState(false);
  const [isTitled, setIsTitled] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [hasSound, setHasSound] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sound = useRef<WelcomeTypes.WelcomeSound | null>(null);
  const isSkipped = useRef(false);
  const isStill = useRef(false);

  const wake = () => {
    isStill.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
    isSkipped.current = isStill.current;
    sound.current = isStill.current ? null : welcomeIntroSound(welcomeIntroCues());
    setHasSound(sound.current !== null);
    setIsAwake(true);
  };

  const next = () => {
    const playing = sound.current;

    playing?.fade();
    setTimeout(() => playing?.close(), 1500);
    onNext();
  };

  useEffect(() => {
    const drawn = canvas.current;
    const root = stage.current;
    const context = drawn?.getContext('2d');

    if (!isAwake || !drawn || !root || !context) {
      return;
    }

    let scene = welcomeIntroScene(innerWidth, innerHeight, []);

    const layout = () => {
      const ratio = devicePixelRatio || 1;

      drawn.width = innerWidth * ratio;
      drawn.height = innerHeight * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      scene = welcomeIntroScene(innerWidth, innerHeight, [...root.querySelectorAll('[data-card]')].map((card) => {
        const box = card.getBoundingClientRect();

        return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      }));
    };

    const skip = (event: KeyboardEvent | PointerEvent) => {
      const isOnButton = event.target instanceof Element && event.target.closest('button') !== null;

      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !isOnButton) {
        isSkipped.current = true;
      }
    };

    let started = performance.now();
    let frame = 0;
    let isFocused = false;

    const run = (now: number) => {
      if (isSkipped.current && now - started < WELCOME_INTRO_TIMES.title * 1000) {
        started = now - WELCOME_INTRO_TIMES.title * 1000;
        sound.current?.fade();
      }

      const seconds = (now - started) / 1000;

      welcomeIntroDraw(context, scene, seconds, isStill.current ? 0 : seconds);
      welcomeIntroStage(root, seconds);

      if (seconds >= WELCOME_INTRO_TIMES.title) {
        setIsTitled(true);
      }

      if (!isFocused && seconds >= WELCOME_INTRO_TIMES.title + 2) {
        isFocused = true;
        root.querySelector<HTMLElement>('[data-start]')?.focus();
      }

      frame = requestAnimationFrame(run);
    };

    layout();
    addEventListener('resize', layout);
    addEventListener('keydown', skip);
    root.addEventListener('pointerdown', skip);
    frame = requestAnimationFrame(run);

    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', layout);
      removeEventListener('keydown', skip);
      root.removeEventListener('pointerdown', skip);
    };
  }, [isAwake]);

  return (
    <div
      className={styles.intro}
      ref={stage}
    >
      <canvas
        aria-hidden="true"
        className={styles.canvas}
        ref={canvas}
      />
      {isAwake ? (
        <div
          inert
          aria-hidden="true"
          className={styles.stage}
        >
          <WelcomeIntroStage />
        </div>
      ) : (
        <button
          className={styles.wake}
          type="button"
          onClick={wake}
        >
          <i className={styles.dot} />
          <span>Touch to wake Miolo</span>
        </button>
      )}
      <WelcomeIntroTitle
        isShown={isTitled}
        onNext={next}
      />
      {hasSound ? (
        <button
          aria-label={isMuted ? 'Turn the sound on' : 'Turn the sound off'}
          className={styles.sound}
          type="button"
          onClick={() => {
            sound.current?.mute(!isMuted);
            setIsMuted(!isMuted);
          }}
        >{isMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
      ) : null}
    </div>
  );
}
