import { useEffect, useMemo, useRef, useState } from "react";
import { useConversation } from "@elevenlabs/react";
import "./App.web.css";

const AGENT_ID = "agent_9801kjjt1x3ferhvtf6xb7nwh0a3";
const NAME_BRIDGE_URL = "http://127.0.0.1:8081/api/person-name";
const NAME_POLL_INTERVAL_MS = 1500;
const SYSTEM_PROMPT = [
  "You are Alzheimer, a strict echo assistant.",
  "When the user sends a name, reply with exactly that same name and nothing else.",
  "Do not add punctuation, extra words, greetings, or explanations.",
  "If the user sends empty text, reply with: Please enter a name."
].join(" ");

function getMessageText(message) {
  if (!message) {
    return "";
  }
  if (typeof message === "string") {
    return message;
  }
  if (typeof message.message === "string") {
    return message.message;
  }
  if (typeof message.text === "string") {
    return message.text;
  }
  if (typeof message.content === "string") {
    return message.content;
  }
  return "";
}

function isDisconnectCommand(text) {
  const normalized = text.toLowerCase().replace(/[^\w\s]/g, "").replace(/\s+/g, " ").trim();
  return normalized === "disconnect";
}

function isLikelyUserMessage(message) {
  const role = String(message?.role || message?.sender || message?.source || "").toLowerCase();
  const type = String(message?.type || "").toLowerCase();
  return (
    role.includes("user") ||
    role.includes("human") ||
    type.includes("user") ||
    type.includes("transcript") ||
    Boolean(message?.user_transcription_event)
  );
}

export default function App() {
  const [personName, setPersonName] = useState("");
  const [agentReply, setAgentReply] = useState("");
  const [errorText, setErrorText] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState("disconnected");
  const autoEndingRef = useRef(false);
  const lastBridgeNameRef = useRef("");

  const endCall = async (auto = false) => {
    try {
      await conversation.endSession();
    } catch (error) {
      if (auto) {
        autoEndingRef.current = false;
        setErrorText(error?.message || "Unable to auto-end call.");
      } else {
        setErrorText(error?.message || "Unable to end call.");
      }
    }
  };

  const conversation = useConversation({
    onConnect: () => {
      setErrorText("");
    },
    onDisconnect: () => {
      autoEndingRef.current = false;
      setConnecting(false);
    },
    onMessage: (message) => {
      const text = getMessageText(message).trim();
      if (text) {
        setAgentReply(text);

        if (isDisconnectCommand(text) && isLikelyUserMessage(message) && !autoEndingRef.current) {
          autoEndingRef.current = true;
          endCall(true);
        }
      }
    },
    onError: (error) => {
      setErrorText(error?.message || "Failed to communicate with ElevenLabs.");
    }
  });

  const statusLabel = useMemo(() => {
    if (connecting) return "connecting";
    return conversation.status || "disconnected";
  }, [connecting, conversation.status]);

  useEffect(() => {
    let stopped = false;

    const fetchBridgeName = async () => {
      try {
        const response = await fetch(NAME_BRIDGE_URL);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const payload = await response.json();
        const incomingName = String(payload?.name || "").trim();

        if (!stopped) {
          setBridgeStatus("connected");
        }
        if (incomingName && incomingName !== lastBridgeNameRef.current) {
          lastBridgeNameRef.current = incomingName;
          if (!stopped) {
            setPersonName(incomingName);
          }
        }
      } catch (_error) {
        if (!stopped) {
          setBridgeStatus("disconnected");
        }
      }
    };

    fetchBridgeName();
    const timer = setInterval(fetchBridgeName, NAME_POLL_INTERVAL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);

  const ensureSession = async () => {
    if (conversation.status === "connected") {
      return;
    }

    setConnecting(true);
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
      await conversation.startSession({
        agentId: AGENT_ID,
        connectionType: "webrtc",
        overrides: {
          prompt: SYSTEM_PROMPT
        }
      });
      setErrorText("");
    } finally {
      setConnecting(false);
    }
  };

  const handleEnter = async () => {
    let trimmed = personName.trim();
    if (!trimmed) {
      try {
        const response = await fetch(NAME_BRIDGE_URL);
        if (response.ok) {
          const payload = await response.json();
          const bridgeName = String(payload?.name || "").trim();
          if (bridgeName) {
            setPersonName(bridgeName);
            trimmed = bridgeName;
          }
        }
      } catch (_error) {
        // Ignore endpoint read errors and fall through to existing validation.
      }
    }

    if (!trimmed) {
      setAgentReply("Please enter a name.");
      return;
    }

    try {
      await ensureSession();
      await conversation.sendUserMessage(trimmed);
    } catch (error) {
      setErrorText(error?.message || "Unable to send message.");
    }
  };

  const handleEndCall = async () => {
    await endCall(false);
  };

  return (
    <div className="pageGradient">
      <main className="container">
        <section className="notebookCard">
          <h1 className="title">Who do you want to learn about?</h1>
          <input
            className="input"
            placeholder="Waiting for terminal/API name..."
            value={personName}
            readOnly
          />
          <button className="button" onClick={handleEnter} type="button">
            Enter
          </button>
          {personName.trim() ? (
            <button className="endButton" onClick={handleEndCall} type="button">
              End Call
            </button>
          ) : null}

          <p className="meta">Agent status: {statusLabel}</p>
          <p className="meta">Terminal name bridge: {bridgeStatus}</p>
          {agentReply ? <p className="reply">Agent reply: {agentReply}</p> : null}
          {errorText ? <p className="error">{errorText}</p> : null}
        </section>
      </main>
    </div>
  );
}
