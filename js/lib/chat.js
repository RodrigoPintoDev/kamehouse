// Opens an AI chat with a question filled in. The site itself uses no AI.
const CHATS = { chatgpt: 'https://chatgpt.com/?q=', claude: 'https://claude.ai/new?q=' };

export const isChat = (name) => name in CHATS;

export function askChat(name, question) {
  // Copied too, because the chat apps do not always fill the question in.
  navigator.clipboard?.writeText(question).catch(() => {});
  window.open(CHATS[name] + encodeURIComponent(question), '_blank', 'noopener');
}
