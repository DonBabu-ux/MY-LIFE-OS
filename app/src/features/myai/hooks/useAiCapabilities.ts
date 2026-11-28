import { useEffect, useState } from "react";
import {
  getAiCapabilities,
  refreshAiCapabilities,
} from "../../../services/ai/nativeBridge";
import type { AiCapabilities } from "../../../services/ai/types";

export const useAiCapabilities = (): AiCapabilities => {
  const [capabilities, setCapabilities] = useState<AiCapabilities | null>(null);

  useEffect(() => {
    let mounted = true;
    void refreshAiCapabilities()
      .then((value) => {
        if (mounted) setCapabilities(value);
      })
      .catch(() => {
        if (mounted) setCapabilities(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    capabilities ?? {
      llm: { available: false, reason: "Checking native capabilities…" },
      asr: { available: false, reason: "Checking native capabilities…" },
      recorder: { available: false, reason: "Checking native capabilities…" },
      liveAsr: { available: false, reason: "Checking native capabilities…" },
      ocr: { available: false, reason: "Checking native capabilities…" },
      scanner: { available: false, reason: "Checking native capabilities…" },
      pdf: { available: false, reason: "Checking native capabilities…" },
      cloud: { available: false, reason: "Checking native capabilities…" },
    }
  );
};

export { getAiCapabilities };
