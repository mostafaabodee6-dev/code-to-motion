// Skilo assistant UI: CopilotKit's open-source chat popup, talking to the small CopilotKit-compatible runtime
// in our Worker (/api/copilotkit, see cloudflare/assistant.js) — no CopilotKit cloud service. Loaded only when the
// visitor taps the assistant button (components/Assistant.astro), so pages stay light.
import { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { CopilotKitProvider, CopilotPopup, useAgentContext } from '@copilotkit/react-core/v2';
import '@copilotkit/react-core/v2/styles.css';

const isAr = () => (document.documentElement.lang || 'ar').startsWith('ar');

const LABELS_AR = {
  modalHeaderTitle: 'مساعد Skilo',
  welcomeMessageText: 'هلا! وش تبغى تسوي؟ أقدر أدلك على سكلز ووكلاء وسيرفرات MCP مناسبة، وأشرح لك طريقة التثبيت.',
  chatInputPlaceholder: 'اكتب سؤالك… مثلاً: أبغى سكل يسوي عروض باوربوينت',
  chatDisclaimerText: 'المساعد ممكن يغلط. اقرأ أي ملف قبل ما تثبته.',
  chatToggleOpenLabel: 'افتح المساعد', chatToggleCloseLabel: 'سكّر المساعد', chatInputToolbarSendButtonLabel: 'أرسل',
  chatInputToolbarStopButtonLabel: 'وقّف', assistantMessageToolbarCopyMessageLabel: 'نسخ', assistantMessageToolbarCopyCodeLabel: 'نسخ',
  assistantMessageToolbarCopyCodeCopiedLabel: 'انتسخ', userMessageToolbarCopyMessageLabel: 'نسخ', userMessageToolbarEditMessageLabel: 'تعديل',
  assistantMessageToolbarRegenerateLabel: 'أعد الرد', chatScrollToBottomLabel: 'انزل لآخر الرسائل', chatConnectingLabel: 'جاري التحميل',
  reasoningMessageThinkingLabel: 'يفكّر…', assistantMessageToolbarThumbsUpLabel: 'رد مفيد', assistantMessageToolbarThumbsDownLabel: 'رد غير مفيد',
  modalHeaderCloseButtonLabel: 'سكّر', chatInputToolbarAddButtonLabel: 'أرفق ملف', chatInputToolbarToolsButtonLabel: 'الأدوات',
  chatInputToolbarStartTranscribeButtonLabel: 'سجّل بصوتك', chatInputToolbarCancelTranscribeButtonLabel: 'إلغاء', chatInputToolbarFinishTranscribeButtonLabel: 'خلصت',
  assistantMessageToolbarReadAloudLabel: 'اقرأه بصوت', assistantMessageFeedbackCommentPlaceholder: 'أضف تعليق (اختياري)', assistantMessageFeedbackCommentSubmitLabel: 'أرسل التعليق',
  attachmentRemoveButtonLabel: 'شيل المرفق', attachmentPreviewCloseButtonLabel: 'سكّر المعاينة', modalHeaderThreadsButtonLabel: 'المحادثات',
  userMessageToolbarPreviousBranchLabel: 'السابق', userMessageToolbarNextBranchLabel: 'التالي', chatInputSlashMenuLabel: 'الأوامر', chatInputSlashMenuEmptyText: 'ما فيه أوامر',
  sidebarLabel: 'مساعد Skilo',
};
const LABELS_EN = {
  modalHeaderTitle: 'Skilo assistant',
  welcomeMessageText: 'Hi! What do you want to do? I can point you to skills, agents and MCP servers and explain how to install them.',
  chatInputPlaceholder: 'Ask… e.g. a skill that makes PowerPoint decks',
  chatDisclaimerText: 'The assistant can be wrong. Read any file before you install it.',
};

function PageContext() {
  useAgentContext({ description: 'Page the visitor is on', value: `${location.pathname} — ${document.title}`.slice(0, 280) });
  return null;
}

let root: ReturnType<typeof createRoot> | null = null;
let setOpenExternal: ((v: boolean) => void) | null = null;

function App({ startOpen }: { startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [ar, setAr] = useState(isAr());
  useEffect(() => { setOpenExternal = setOpen; const mo = new MutationObserver(() => setAr(isAr())); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] }); return () => mo.disconnect(); }, []);
  useEffect(() => { document.documentElement.classList.toggle('assistant-open', open); }, [open]);
  return (
    <CopilotKitProvider runtimeUrl="/api/copilotkit" showDevConsole={false} enableInspector={false}>
      <PageContext />
      <div className="skilo-assistant" dir={ar ? 'rtl' : 'ltr'}>
        <CopilotPopup open={open} onOpenChange={setOpen} labels={ar ? LABELS_AR : LABELS_EN} clickOutsideToClose={false} />
      </div>
    </CopilotKitProvider>
  );
}

(window as any).skiloAssistant = { open: () => openAssistant() };
export function openAssistant() {
  if (root) { setOpenExternal?.(true); return; }
  const host = document.createElement('div');
  host.id = 'skilo-assistant-root';
  document.body.appendChild(host);
  root = createRoot(host);
  root.render(<App startOpen />);
}
