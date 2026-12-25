// Opens an AI chat with a question filled in. The site itself uses no AI.
const CHATS = { chatgpt: 'https://chatgpt.com/?q=', claude: 'https://claude.ai/new?q=' };

export const isChat = (name) => name in CHATS;

/** `whole` is what to copy, when the question is too long for a link. */
export function askChat(name, question, whole = question) {
  // Copied too, because the chat apps do not always fill the question in.
  navigator.clipboard?.writeText(whole).catch(() => {});
  window.open(CHATS[name] + encodeURIComponent(question), '_blank', 'noopener');
}
