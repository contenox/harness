import { ChatComposer, InlineNotice } from '@contenox/ui';
import {
  AudioAttachmentNoticeView,
  ComposerAudioAttachments,
  SlashCommandMenu,
} from '@contenox/ui/session-ui';
import { Square } from 'lucide-react';
import { useCallback, useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { AvailableCommand, SessionConfigOption } from '../../../lib/acp';
import { useComposerController, type ComposerFiles } from '../hooks/useComposerController';
import type { PromptPayload, SubmitPayload } from '../lib/submitTurn';
import { ComposerFooterStart } from './ComposerFooter';
import { ComposerImageAttachments, ImageAttachmentNoticeView } from './ComposerImageAttachments';
import { MentionMenu } from './MentionMenu';

export interface ChatComposerContainerProps {
  revealConversation?: () => void;
  appendQuote?: RefObject<((value: string) => void) | null>;
  files: ComposerFiles;
  availableCommands: AvailableCommand[];
  configOptions: readonly SessionConfigOption[];
  isPrompting: boolean;
  /** Composer is blocked (pending permission, or not connected). */
  disabled: boolean;
  ready: boolean;
  imagesSupported: boolean;
  audioSupported: boolean;
  projectChip: ReactNode;
  footerEnd: ReactNode;
  /** The only thing that leaves the composer: a finished turn. Rejects if it could not be sent. */
  onSubmit: (payload: SubmitPayload) => Promise<void>;
  onCancel: () => void;
  onSteer?: (payload: PromptPayload) => Promise<void>;
  onOpenMedia?: () => void;
  onOpenConnectors?: () => void;
}

/**
 * Owns draft, caret, mentions, slash / mention menus and attachments. Every keystroke re-renders
 * this component only; the transcript and panes above it are untouched.
 */
export function ChatComposerContainer({
  appendQuote,
  revealConversation,
  files,
  availableCommands,
  configOptions,
  isPrompting,
  disabled,
  ready,
  imagesSupported,
  audioSupported,
  projectChip,
  footerEnd,
  onSubmit,
  onCancel,
  onSteer,
  onOpenMedia,
  onOpenConnectors,
}: ChatComposerContainerProps) {
  const { t } = useTranslation();
  const c = useComposerController({
    files,
    availableCommands,
    configOptions,
    isPrompting,
    onSteer,
    imagesSupported,
    audioSupported,
    onSubmit,
  });
  const composerRef = useRef<HTMLDivElement>(null);
  const { setDraft } = c;
  useEffect(() => {
    if (!appendQuote) return;
    appendQuote.current = value => {
      setDraft(old => (old ? old + '\n\n' + value : value));
      const input = composerRef.current?.querySelector('textarea');
      if (input && !input.getClientRects().length && revealConversation) {
        revealConversation();
        requestAnimationFrame(() => input.focus());
      } else {
        input?.focus();
      }
    };
    return () => {
      appendQuote.current = null;
    };
  }, [appendQuote, setDraft, revealConversation]);
  const { imageAttachments, audioAttachments, slashMenu, mentionMenu } = c;
  const { addFiles: addImages } = imageAttachments;
  const { addFiles: addAudio, startRecording } = audioAttachments;
  const onImageFiles = useCallback((list: File[]) => void addImages(list), [addImages]);
  const onAudioFiles = useCallback((list: File[]) => void addAudio(list), [addAudio]);
  const onStartRecording = useCallback(() => void startRecording(), [startRecording]);

  const menu = slashMenu.open ? (
    <SlashCommandMenu menu={slashMenu} />
  ) : mentionMenu.open ? (
    <MentionMenu
      entries={mentionMenu.entries}
      scope={mentionMenu.scope}
      loading={mentionMenu.loading}
      activeIndex={mentionMenu.activeIndex}
      onPick={mentionMenu.pick}
      onHoverIndex={mentionMenu.setActiveIndex}
      preview={c.filePreview}
    />
  ) : null;

  return (
    <div
      ref={composerRef}
      className="@container/composer relative px-3 pb-3 sm:px-4"
      onDrop={imageAttachments.handleDrop}
      onDragOver={imageAttachments.handleDragOver}>
      {menu}
      <ImageAttachmentNoticeView notice={imageAttachments.notice} />
      <AudioAttachmentNoticeView notice={audioAttachments.notice} />
      {c.sendFailed && (
        <InlineNotice variant="error" className="mb-2">
          {t('acp_chat.composer_send_failed')}
        </InlineNotice>
      )}
      <ChatComposer
        value={c.draft}
        onChange={c.setDraft}
        onSubmit={c.handleSubmit}
        isPending={false}
        disabled={disabled}
        canSubmit={ready || isPrompting}
        allowEmptyMessage={isPrompting || c.hasAttachments}
        submitLabel={isPrompting ? t('acp_chat.composer_stop') : t('acp_chat.composer_send')}
        submitIcon={
          isPrompting ? <Square className="size-3.5 fill-current" aria-hidden /> : undefined
        }
        // A pending approval disables the composer, but the turn is still
        // running: the Stop control must stay clickable to cancel it.
        onStop={isPrompting ? onCancel : undefined}
        placeholder={
          ready ? t('acp_chat.composer_placeholder') : t('acp_chat.composer_placeholder_connecting')
        }
        attachments={
          <>
            <ComposerImageAttachments
              images={imageAttachments.images}
              onRemove={imageAttachments.removeImage}
            />
            <ComposerAudioAttachments
              clips={audioAttachments.clips}
              onRemove={audioAttachments.removeClip}
            />
          </>
        }
        footerStart={
          <ComposerFooterStart
            projectChip={projectChip}
            imagesSupported={imagesSupported}
            audioSupported={audioSupported}
            disabled={disabled}
            onImageFiles={onImageFiles}
            onAudioFiles={onAudioFiles}
            recording={audioAttachments.recording}
            onStartRecording={onStartRecording}
            onStopRecording={audioAttachments.stopRecording}
            onCancelRecording={audioAttachments.cancelRecording}
            onOpenMedia={onOpenMedia}
            onOpenConnectors={onOpenConnectors}
          />
        }
        footerEnd={
          <>
            {footerEnd}
            {isPrompting && onSteer && c.hasContent && (
              <button
                type="submit"
                disabled={disabled || !c.canQueue}
                title={t('acp_chat.steer_hint')}
                className="hover:bg-muted rounded px-2 py-1 text-sm font-medium disabled:opacity-50">
                {t('acp_chat.steer_queue')}
              </button>
            )}
          </>
        }
        textareaProps={{
          className: 'field-sizing-content',
          onKeyDown: c.handleKeyDown,
          onKeyUp: c.trackCaret,
          onClick: c.trackCaret,
          onInput: c.trackCaret,
          onPaste: imageAttachments.handlePaste,
        }}
      />
    </div>
  );
}
