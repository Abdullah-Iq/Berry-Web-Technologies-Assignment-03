import { doc } from "firebase/firestore";
import { Link, useParams } from "react-router-dom";
import { Whiteboard } from "../../components/canvas/Whiteboard";
import { Button, buttonClass, Empty, PageHeader, Spinner } from "../../components/ui";
import { db } from "../../config/firebase";
import { useAuth } from "../../context/AuthContext";
import { useCall } from "../../context/CallContext";
import { useAction } from "../../hooks/useAction";
import { useLive } from "../../hooks/useLive";
import { openConversation } from "../../utils/conversations";

export function Classroom() {
  const { id } = useParams();
  const { profile } = useAuth();
  const { start, inCall } = useCall();
  const [run, busy] = useAction();
  const { data: booking, loading } = useLive(() => doc(db, "bookings", id), [id]);
  if (loading) return <Spinner />;
  if (!booking || !["confirmed", "completed"].includes(booking.status)) {
    return <Empty title="This classroom is not open" action={<Link to="/app/bookings" className={buttonClass()}>All bookings</Link>}>It opens once the tutor confirms the lesson.</Empty>;
  }
  const isTutor = booking.tutorId === profile.uid;
  const other = isTutor ? { uid: booking.studentId, name: booking.studentName } : { uid: booking.tutorId, name: booking.tutorName };
  const call = (type) => run(async () => {
    const chat = await openConversation(profile, other);
    await start({ id: chat, participants: booking.participants.toSorted(), info: { [other.uid]: { name: other.name } } }, type);
  });
  return (
    <>
      <PageHeader title={booking.listingTitle} action={
        <div className="flex gap-2">
          <Button variant="outline" small disabled={busy || inCall} onClick={() => call("audio")}>📞 Voice call</Button>
          <Button small disabled={busy || inCall} onClick={() => call("video")}>🎥 Video call</Button>
        </div>}>Classroom with {other.name}. The board is saved automatically.</PageHeader>
      <Whiteboard boardId={id} uid={profile.uid} />
    </>
  );
}
