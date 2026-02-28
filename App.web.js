import { useMemo, useState } from "react";
import { SafeAreaView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useConversation } from "@elevenlabs/react";

const AGENT_ID = "agent_9801kjjt1x3ferhvtf6xb7nwh0a3";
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

export default function App() {
  const [personName, setPersonName] = useState("");
  const [agentReply, setAgentReply] = useState("");
  const [errorText, setErrorText] = useState("");
  const [connecting, setConnecting] = useState(false);

  const conversation = useConversation({
    onConnect: () => {
      setErrorText("");
    },
    onDisconnect: () => {},
    onMessage: (message) => {
      const text = getMessageText(message).trim();
      if (text) {
        setAgentReply(text);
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
    const trimmed = personName.trim();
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
    try {
      await conversation.endSession();
    } catch (error) {
      setErrorText(error?.message || "Unable to end call.");
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <View style={styles.container}>
        <Text style={styles.title}>Who do you want to learn about?</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter a person's name"
          value={personName}
          onChangeText={setPersonName}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={handleEnter}
        />
        <TouchableOpacity style={styles.button} onPress={handleEnter} activeOpacity={0.85}>
          <Text style={styles.buttonText}>Enter</Text>
        </TouchableOpacity>
        {personName.trim() ? (
          <TouchableOpacity style={styles.endButton} onPress={handleEndCall} activeOpacity={0.85}>
            <Text style={styles.endButtonText}>End Call</Text>
          </TouchableOpacity>
        ) : null}

        <Text style={styles.meta}>Agent status: {statusLabel}</Text>
        {agentReply ? <Text style={styles.reply}>Agent reply: {agentReply}</Text> : null}
        {errorText ? <Text style={styles.error}>{errorText}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#f6f7fb"
  },
  container: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1f2937",
    marginBottom: 16
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    backgroundColor: "#ffffff"
  },
  button: {
    marginTop: 14,
    height: 50,
    borderRadius: 10,
    backgroundColor: "#111827",
    justifyContent: "center",
    alignItems: "center"
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "600"
  },
  endButton: {
    marginTop: 10,
    height: 46,
    borderRadius: 10,
    backgroundColor: "#7f1d1d",
    justifyContent: "center",
    alignItems: "center"
  },
  endButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600"
  },
  meta: {
    marginTop: 14,
    color: "#4b5563",
    fontSize: 14
  },
  reply: {
    marginTop: 8,
    color: "#111827",
    fontSize: 16
  },
  error: {
    marginTop: 8,
    color: "#b91c1c",
    fontSize: 14
  }
});
