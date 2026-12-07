import { createContext, use } from 'react';
import { Streamdown } from 'streamdown';
import { chatImageSource } from '../../types/chat.types';
import { fileLinkOf } from '../file/file.utils';
import { ChatLightbox } from './chat-lightbox';
import styles from './chat-markdown.module.css';
import { chatOpenUrl, chatSpaceLinkId } from './chat.utils';
import type { ReactNode } from 'react';
import type { Components } from 'streamdown';

const ChatMarkdownLinkContext = createContext<(url: string) => void>(chatOpenUrl);

interface ChatMarkdownLinkProps {
  href?: string;
  children?: ReactNode;
}

function ChatMarkdownLink({ href = '', children }: ChatMarkdownLinkProps) {
  const onLink = use(ChatMarkdownLinkContext);

  return (
    <a
      className={styles.link}
      href={href}
      onClick={(event) => {
        event.preventDefault();

        if (/^https?:/u.test(href) || chatSpaceLinkId(href) !== null || fileLinkOf(href) !== null) {
          onLink(href);
        }
      }}
    >{children}</a>
  );
}

const CHAT_MARKDOWN_COMPONENTS: Components = {
  a: ({ href, children }) => <ChatMarkdownLink href={href}>{children}</ChatMarkdownLink>,
  img: ({ src, alt = '' }) => {
    const source = chatImageSource.safeParse(src);

    return source.success ? (
      <ChatLightbox
        alt={alt}
        className={styles.image}
        src={source.data}
      />
    ) : null;
  },
};

interface ChatMarkdownProps {
  text: string;
  onLink?: (url: string) => void;
}

export function ChatMarkdown({ text, onLink = chatOpenUrl }: ChatMarkdownProps) {
  return (
    <ChatMarkdownLinkContext value={onLink}>
      <Streamdown
        className={styles.markdown}
        codeBlockMaxHeight={0}
        components={CHAT_MARKDOWN_COMPONENTS}
        controls={false}
        mode="static"
        tableMaxHeight={0}
      >{text}</Streamdown>
    </ChatMarkdownLinkContext>
  );
}
