"use client";

import { Volume2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useSay } from "@/lib/say";
import { voiceFor } from "@/lib/wordPractice";

interface Player {
  /** False when neither a recording nor a voice of the language can say it. */
  canPlay: (audioUrl: string | undefined, word: string | undefined) => boolean;
  play: (audioUrl: string | undefined, word: string | undefined, onFailed: () => void) => void;
}

const Silent: Player = { canPlay: () => false, play: () => undefined };
const PlayerContext = createContext<Player>(Silent);

/** Some browsers list their voices only a moment after the page asks. */
const VOICES_WAIT_MS = 800;

/** This device's voice for a language: undefined while it is looked for, null when there is none. */
export function useVoice(language: string): SpeechSynthesisVoice | null | undefined {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null | undefined>(undefined);
  useEffect(() => {
    const speech = "speechSynthesis" in window ? window.speechSynthesis : null;
    if (!speech) {
      setVoice(null);
      return;
    }
    const look = () => {
      // The first answer stays: a session already made for this device must not start again when more voices arrive.
      if (speech.getVoices().length > 0) setVoice((found) => (found === undefined ? voiceFor(speech.getVoices(), language) : found));
    };
    look();
    const giveUp = setTimeout(() => setVoice((found) => found ?? null), VOICES_WAIT_MS);
    speech.addEventListener?.("voiceschanged", look);
    return () => {
      clearTimeout(giveUp);
      speech.removeEventListener?.("voiceschanged", look);
      speech.cancel();
    };
  }, [language]);
  return voice;
}

/** Plays words for everything inside: the teacher's recording when there is one, else the device's own voice. */
export function WordSounds({ voice, muted, children }: { voice: SpeechSynthesisVoice | null; muted: boolean; children: React.ReactNode }) {
  const playing = useRef<HTMLAudioElement | null>(null);

  const speak = useCallback((word: string | undefined) => {
    if (!voice || !word) return;
    const words = new SpeechSynthesisUtterance(word);
    words.voice = voice;
    words.lang = voice.lang;
    words.rate = 0.85;
    window.speechSynthesis.speak(words);
  }, [voice]);

  const stop = useCallback(() => {
    playing.current?.pause();
    playing.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);
  useEffect(() => stop, [stop]);

  const player = useMemo<Player>(() => (muted ? Silent : {
    canPlay: (audioUrl, word) => Boolean(audioUrl) || Boolean(voice && word),
    play: (audioUrl, word, onFailed) => {
      stop();
      if (!audioUrl) {
        speak(word);
        return;
      }
      const recording = new Audio(audioUrl);
      playing.current = recording;
      recording.onerror = () => { if (playing.current === recording) onFailed(); };
      // A browser may refuse to start a sound by itself: the button is there to press.
      recording.play().catch(() => undefined);
    },
  }), [muted, voice, speak, stop]);
  return <PlayerContext.Provider value={player}>{children}</PlayerContext.Provider>;
}

/** A button that says a word; nothing at all where this device cannot. {@code atOnce}: also plays when it appears. */
export function HearButton({ audioUrl, word, big = false, atOnce = false }: { audioUrl?: string; word?: string; big?: boolean; atOnce?: boolean }) {
  const say = useSay();
  const player = useContext(PlayerContext);
  const [failed, setFailed] = useState(false);
  const play = useCallback(() => {
    setFailed(false);
    player.play(audioUrl, word, () => setFailed(true));
  }, [player, audioUrl, word]);
  useEffect(() => { if (atOnce) play(); }, [atOnce, play]);
  if (!player.canPlay(audioUrl, word)) return null;
  return (
    <>
      <button type="button" className={"btn btn-light wp-hear" + (big ? " is-big" : "")} onClick={play}>
        <Volume2 aria-hidden="true" />{say("Listen")}
      </button>
      {failed && <p className="hint hint-danger wp-silent" role="alert">{say("The recording could not be played. Press Listen to try again.")}</p>}
    </>
  );
}
