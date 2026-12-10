import { useState } from 'react';

const LARGE_QUESTIONS_KEY = 'miolo.large-questions';

export function useLargeQuestions() {
  const [isLarge, setIsLarge] = useState(() => localStorage.getItem(LARGE_QUESTIONS_KEY) !== 'off');

  const choose = (next: boolean) => {
    localStorage.setItem(LARGE_QUESTIONS_KEY, next ? 'on' : 'off');

    if (next) {
      document.documentElement.dataset.largeQuestions = 'on';
    } else {
      delete document.documentElement.dataset.largeQuestions;
    }

    setIsLarge(next);
  };

  return { isLarge, choose };
}
