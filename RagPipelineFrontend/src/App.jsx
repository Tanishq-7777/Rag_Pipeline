import { useEffect, useRef, useState } from "react";
import axios from "axios";

const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "https://rag-pipeline-w2t0.onrender.com"
).replace(/\/$/, "");

const topics = [
  {
    label: "Life advice",
    icon: "◉",
    query: "Can you share some thoughtful life advice?",
  },
  {
    label: "Big questions worth thinking.",
    icon: "?",
    query: "What are some big questions worth thinking about in life?",
  },
  {
    label: "What is Happiness ?",
    icon: "▣",
    query: "What is Happiness?",
  },
  {
    label: "Random thoughts",
    icon: "⬡",
    query: "Share a thought that might make me see things differently.",
  },
];

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14M13 5l7 7-7 7" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20 7v5h-5M4 17v-5h5M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"
      />
    </svg>
  );
}

function renderInline(text, keyPrefix) {
  const tokenPattern =
    /(\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|`[^`]+`|\*[^*]+\*|_[^_]+_)/g;
  return text
    .split(tokenPattern)
    .filter(Boolean)
    .map((part, index) => {
      const key = `${keyPrefix}-${index}`;
      if (
        (part.startsWith("**") && part.endsWith("**")) ||
        (part.startsWith("__") && part.endsWith("__"))
      ) {
        return <strong key={key}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith("~~") && part.endsWith("~~"))
        return <del key={key}>{part.slice(2, -2)}</del>;
      if (part.startsWith("`") && part.endsWith("`"))
        return <code key={key}>{part.slice(1, -1)}</code>;
      if (
        (part.startsWith("*") && part.endsWith("*")) ||
        (part.startsWith("_") && part.endsWith("_"))
      ) {
        return <em key={key}>{part.slice(1, -1)}</em>;
      }
      return part;
    });
}

function MessageContent({ content, className = "" }) {
  const lines = String(content || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\\[ \t]*\n/g, "\n")
    .split("\n");
  const blocks = [];
  let paragraph = [];
  let listItems = [];
  let listType = "";

  function flushParagraph() {
    if (!paragraph.length) return;
    const key = `paragraph-${blocks.length}`;
    blocks.push(<p key={key}>{renderInline(paragraph.join(" "), key)}</p>);
    paragraph = [];
  }

  function flushList() {
    if (!listItems.length) return;
    const key = `list-${blocks.length}`;
    const List = listType === "ordered" ? "ol" : "ul";
    blocks.push(
      <List key={key}>
        {listItems.map((item, index) => (
          <li key={`${key}-${index}`}>
            {renderInline(item, `${key}-${index}`)}
          </li>
        ))}
      </List>,
    );
    listItems = [];
    listType = "";
  }

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      return;
    }

    const unorderedItem = trimmed.match(/^[-*+]\s+(.+)$/);
    const orderedItem = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (unorderedItem || orderedItem) {
      flushParagraph();
      const nextListType = orderedItem ? "ordered" : "unordered";
      if (listItems.length && listType !== nextListType) flushList();
      listType = nextListType;
      listItems.push((orderedItem || unorderedItem)[1]);
      return;
    }

    flushList();
    const heading = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      flushParagraph();
      const key = `heading-${blocks.length}`;
      blocks.push(<h3 key={key}>{renderInline(heading[1], key)}</h3>);
      return;
    }

    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      const key = `quote-${blocks.length}`;
      blocks.push(
        <blockquote key={key}>{renderInline(quote[1], key)}</blockquote>,
      );
      return;
    }

    paragraph.push(trimmed);
  });

  flushParagraph();
  flushList();

  return <div className={`message-content ${className}`.trim()}>{blocks}</div>;
}

function App() {
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState("");
  const [liveResponse, setLiveResponse] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const conversationRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    conversationRef.current?.scrollTo({
      top: conversationRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isLoading, liveResponse]);

  async function sendQuestion(value = query) {
    const question = value.trim();
    if (!question || isLoading) return;

    const nextMessages = [...messages, { role: "user", content: question }];
    setMessages(nextMessages);
    setQuery("");
    setLiveResponse("");
    setError("");
    setIsLoading(true);

    let collectedResponse = "";
    let streamCompleted = false;

    try {
      const { data: stream } = await axios.post(
        `${apiBaseUrl}/api/chat`,
        {
          query: question,
          history: messages.map(({ role, content }) => ({ role, content })),
        },
        { adapter: "fetch", responseType: "stream" },
      );
      if (!stream?.getReader)
        throw new Error(
          "The server did not return a readable response stream.",
        );

      const reader = stream.getReader();
      const decoder = new TextDecoder();
      let pendingText = "";

      function readRecord(line) {
        if (!line.trim()) return;
        const record = JSON.parse(line);
        if (record.error) throw new Error(record.error);
        if (typeof record.delta === "string" && record.delta) {
          collectedResponse += record.delta;
          setLiveResponse(collectedResponse);
        }
        if (record.done) streamCompleted = true;
      }

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        pendingText += decoder.decode(value, { stream: true });
        const lines = pendingText.split("\n");
        pendingText = lines.pop() || "";
        lines.forEach(readRecord);
      }

      pendingText += decoder.decode();
      if (pendingText.trim()) readRecord(pendingText);
      if (!streamCompleted)
        throw new Error(
          "The response stream ended before the answer was complete.",
        );

      setMessages([
        ...nextMessages,
        { role: "assistant", content: collectedResponse },
      ]);
      setLiveResponse("");
    } catch (requestError) {
      if (collectedResponse) {
        setMessages([
          ...nextMessages,
          { role: "assistant", content: collectedResponse },
        ]);
        setLiveResponse("");
      }
      setError(
        requestError.response?.data?.error ||
          requestError.message ||
          "Could not reach B1%. Check that the backend is running.",
      );
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  }

  function startNewConversation() {
    if (isLoading) return;
    setMessages([]);
    setQuery("");
    setLiveResponse("");
    setError("");
    inputRef.current?.focus();
  }

  const hasConversation = messages.length > 0;

  return (
    <div className="thinking-room">
      <header className="topbar">
        <a
          className="brand"
          href="#home"
          onClick={(event) => {
            event.preventDefault();
            startNewConversation();
          }}
          aria-label="B1% home"
        >
          <span className="brand-copy">
            <span className="brand-name">B1%</span>
            <span className="brand-tagline">CHATBOT</span>
          </span>
        </a>
        <button
          className="settings-button"
          type="button"
          aria-label="Refresh page"
          title="Refresh page"
          onClick={() => window.location.reload()}
        >
          <RefreshIcon />
        </button>
      </header>

      <main
        className={`room ${hasConversation ? "room-chatting" : ""}`}
        id="home"
      >
        {!hasConversation ? (
          <>
            <section className="welcome-panel" aria-label="Welcome to B1%">
              <div className="welcome-row">
                <span className="bot-avatar" aria-hidden="true">
                  <span>◈</span>
                </span>
                <p className="welcome-bubble">Welcome. What’s on your mind?</p>
              </div>
              <div className="topic-list" aria-label="Suggested topics">
                {topics.map((topic) => (
                  <button
                    key={topic.label}
                    className="topic-chip"
                    type="button"
                    disabled={isLoading}
                    onClick={() => sendQuestion(topic.query)}
                  >
                    <span className="topic-icon" aria-hidden="true">
                      {topic.icon}
                    </span>
                    {topic.label}
                  </button>
                ))}
              </div>
              {error && (
                <p className="chat-error" role="alert">
                  {error}
                </p>
              )}
            </section>
            <form
              className="composer"
              onSubmit={(event) => {
                event.preventDefault();
                sendQuestion();
              }}
            >
              <label className="sr-only" htmlFor="question">
                Ask anything
              </label>
              <input
                id="question"
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ask me anything…"
              />
              <button
                className="send-button"
                type="submit"
                aria-label="Send question"
                disabled={!query.trim() || isLoading}
              >
                <ArrowIcon />
              </button>
            </form>
          </>
        ) : (
          <>
            <section
              className="conversation-shell"
              aria-label="Chat conversation"
            >
              <div
                className="conversation"
                ref={conversationRef}
                aria-live="polite"
              >
                {messages.map((message, index) => (
                  <article
                    className={`message message-${message.role}`}
                    key={`${index}-${message.role}`}
                  >
                    <span className="message-label">
                      {message.role === "user" ? "Will" : "Shawn"}
                    </span>
                    {message.role === "assistant" ? (
                      <MessageContent content={message.content} />
                    ) : (
                      <p>{message.content}</p>
                    )}
                  </article>
                ))}
                {isLoading && (
                  <article className="message message-assistant">
                    <span className="message-label">B1%</span>
                    {liveResponse ? (
                      <MessageContent
                        content={liveResponse}
                        className="streaming-text"
                      />
                    ) : (
                      <p className="thinking">
                        <i />
                        <i />
                        <i /> Thinking…
                      </p>
                    )}
                  </article>
                )}
                {error && (
                  <p className="chat-error conversation-error" role="alert">
                    {error}
                  </p>
                )}
              </div>
            </section>
            <form
              className="composer chat-composer"
              onSubmit={(event) => {
                event.preventDefault();
                sendQuestion();
              }}
            >
              <label className="sr-only" htmlFor="follow-up">
                Ask another question
              </label>
              <input
                id="follow-up"
                ref={inputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Ask me anything…"
              />
              <button
                className="send-button"
                type="submit"
                aria-label="Send message"
                disabled={!query.trim() || isLoading}
              >
                <ArrowIcon />
              </button>
            </form>
          </>
        )}
      </main>

      <footer className="footer">
        <span>A little curiosity can change everything.</span>
      </footer>
    </div>
  );
}

export default App;
