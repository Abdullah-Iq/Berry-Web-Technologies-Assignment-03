import { addDoc, collection, doc, getDoc, onSnapshot, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Avatar, Button } from "../components/ui";
import { db } from "../config/firebase";
import { useAuth } from "./AuthContext";
import { useToast } from "./ToastContext";

const CallContext = createContext(null);
export const useCall = () => useContext(CallContext);

// STUN lets two browsers find each other. Strict company or mobile networks may also need a TURN relay.
const RTC_CONFIG = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
const RING_MS = 45_000;

const Video = ({ stream, muted, className }) => {
  const ref = useRef(null);
  useEffect(() => { ref.current.srcObject = stream; }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
};

/**
 * One-to-one WebRTC calls. Firestore carries only the setup messages (offer, answer and
 * network candidates); audio and video go directly between the two browsers.
 */
export function CallProvider({ children }) {
  const { profile, emailVerified } = useAuth();
  const toast = useToast();
  const uid = profile?.uid;
  const [incoming, setIncoming] = useState(null);
  const [call, setCall] = useState(null); // { id, name, type, state }
  const [streams, setStreams] = useState({});
  const [muted, setMuted] = useState(false);
  const session = useRef(null); // { id, pc, stream, stops, timer }

  const cleanUp = useCallback(() => {
    const s = session.current;
    session.current = null;
    if (s) {
      clearTimeout(s.timer);
      s.stops.forEach((stop) => stop());
      s.pc?.close();
      s.stream?.getTracks().forEach((t) => t.stop());
    }
    setCall(null);
    setStreams({});
    setMuted(false);
  }, []);

  const hangUp = useCallback((message) => {
    const id = session.current?.id;
    if (id) updateDoc(doc(db, "calls", id), { status: "ended" }).catch(console.error);
    cleanUp();
    if (message) toast(message, "error");
  }, [cleanUp, toast]);

  // Ring for calls addressed to me, and stop when the listener is no longer needed.
  useEffect(() => {
    if (!uid || !emailVerified) return undefined;
    return onSnapshot(query(collection(db, "calls"), where("calleeId", "==", uid), where("participants", "array-contains", uid), where("status", "==", "ringing")), (snap) => {
      const fresh = snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) })).find((c) => Date.now() - c.createdAt.toMillis() < RING_MS);
      setIncoming(fresh || null);
    }, console.error);
  }, [uid, emailVerified]);
  useEffect(() => () => cleanUp(), [uid, cleanUp]);

  async function connect(type) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: type === "video" });
    const pc = new RTCPeerConnection(RTC_CONFIG);
    const remote = new MediaStream();
    const pending = []; // candidates found before the call document exists
    session.current = { pc, stream, stops: [], id: null };
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.ontrack = (e) => { remote.addTrack(e.track); setStreams((s) => ({ ...s, remote: new MediaStream(remote.getTracks()) })); };
    const send = (candidate) => addDoc(collection(db, "calls", session.current.id, "candidates"), { from: uid, candidate }).catch(console.error);
    pc.onicecandidate = (e) => {
      if (!e.candidate || !session.current) return;
      if (session.current.id) send(e.candidate.toJSON());
      else pending.push(e.candidate.toJSON());
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") setCall((c) => c && { ...c, state: "Connected" });
      if (pc.connectionState === "failed") hangUp("The call could not connect. Your network may be blocking it.");
    };
    setStreams({ local: stream });
    return { pc, begin(id) { session.current.id = id; pending.splice(0).forEach(send); } };
  }

  /** Remote candidates are only valid after the other side's description is set. */
  function listen(id, pc, onUpdate) {
    const waiting = [];
    const flush = () => { if (pc.remoteDescription) waiting.splice(0).forEach((c) => pc.addIceCandidate(c).catch(console.error)); };
    session.current.stops.push(
      onSnapshot(doc(db, "calls", id), async (snap) => {
        const data = snap.data();
        if (!data || data.status === "ended" || data.status === "declined") {
          cleanUp();
          return toast(data?.status === "declined" ? "The call was declined." : "The call has ended.");
        }
        await onUpdate?.(data);
        flush();
      }, console.error),
      onSnapshot(collection(db, "calls", id, "candidates"), (snap) => {
        snap.docChanges().filter((c) => c.type === "added" && c.doc.get("from") !== uid).forEach((c) => waiting.push(c.doc.get("candidate")));
        flush();
      }, console.error),
    );
  }

  const deviceError = (e) => {
    cleanUp();
    toast(["NotAllowedError", "NotFoundError", "NotReadableError"].includes(e.name) ? "Berry needs your microphone (and camera for video). Check your browser's permissions." : "The call could not start.", "error");
    console.error(e);
  };

  async function start(conversation, type) {
    if (session.current) return;
    const calleeId = conversation.participants.find((p) => p !== uid);
    setCall({ name: conversation.info[calleeId].name, type, state: "Calling…" });
    try {
      const { pc, begin } = await connect(type);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const ref = await addDoc(collection(db, "calls"), {
        conversationId: conversation.id, participants: conversation.participants, callerId: uid, callerName: profile.displayName, calleeId, type,
        status: "ringing", offer: { type: offer.type, sdp: offer.sdp }, answer: null, createdAt: serverTimestamp(),
      });
      if (!session.current) return void updateDoc(ref, { status: "ended" });
      begin(ref.id);
      session.current.timer = setTimeout(() => hangUp("No answer."), RING_MS);
      listen(ref.id, pc, async (data) => {
        if (data.answer && !pc.currentRemoteDescription) {
          clearTimeout(session.current?.timer);
          await pc.setRemoteDescription(data.answer);
          setCall((c) => c && { ...c, state: "Connecting…" });
        }
      });
    } catch (e) { deviceError(e); }
  }

  async function answer() {
    const { id, type, callerName } = incoming;
    if (session.current) return;
    setCall({ name: callerName, type, state: "Connecting…" });
    setIncoming(null);
    try {
      const { pc, begin } = await connect(type);
      begin(id);
      const latest = (await getDoc(doc(db, "calls", id))).data();
      await pc.setRemoteDescription(latest.offer);
      const reply = await pc.createAnswer();
      await pc.setLocalDescription(reply);
      await updateDoc(doc(db, "calls", id), { answer: { type: reply.type, sdp: reply.sdp }, status: "active" });
      listen(id, pc);
    } catch (e) {
      updateDoc(doc(db, "calls", id), { status: "ended" }).catch(console.error);
      deviceError(e);
    }
  }
  const decline = () => updateDoc(doc(db, "calls", incoming.id), { status: "declined" }).catch(console.error);
  const toggleMute = () => {
    session.current?.stream?.getAudioTracks().forEach((t) => { t.enabled = muted; });
    setMuted(!muted);
  };

  return (
    <CallContext.Provider value={{ start, inCall: Boolean(call) }}>
      {children}
      {incoming && !call && (
        <div role="alertdialog" aria-label="Incoming call" className="fixed inset-x-4 top-4 z-[2100] mx-auto flex max-w-md flex-wrap items-center gap-4 rounded-2xl bg-slate-900 p-4 text-white shadow-2xl">
          <Avatar name={incoming.callerName} /><p className="flex-1 text-sm"><b className="block">{incoming.callerName}</b>Incoming {incoming.type === "video" ? "video" : "voice"} call</p>
          <Button small onClick={answer}>Answer</Button><Button small variant="outline" onClick={decline}>Decline</Button>
        </div>
      )}
      {call && (
        <section aria-label="Call" className="fixed bottom-4 right-4 z-[2100] w-[calc(100%-2rem)] max-w-sm overflow-hidden rounded-2xl bg-slate-900 text-white shadow-2xl">
          {/* The remote element also plays the sound of voice-only calls. */}
          <div className={`relative bg-black ${call.type === "video" ? "aspect-video" : "h-0"}`}>
            {streams.remote && <Video stream={streams.remote} className="h-full w-full object-contain" />}
            {call.type === "video" && streams.local && <Video stream={streams.local} muted className="absolute bottom-2 right-2 w-24 rounded-lg" />}
          </div>
          <div className="flex items-center gap-2 p-4">
            <p className="min-w-0 flex-1 truncate text-sm"><b className="block truncate">{call.name}</b><span role="status">{call.state}</span></p>
            <Button small variant="outline" aria-pressed={muted} onClick={toggleMute}>{muted ? "Unmute" : "Mute"}</Button><Button small onClick={() => hangUp()}>End call</Button>
          </div>
        </section>
      )}
    </CallContext.Provider>
  );
}
