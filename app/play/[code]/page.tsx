import { PlayerApp } from "@/components/PlayerApp";

export default async function PlayRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <PlayerApp initialCode={code} />;
}
