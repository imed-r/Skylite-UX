import { playFanfare } from "~/lib/sound";

export type Celebration = { id: number; name: string; chore?: string; allDone: boolean };

export function useCelebration() {
  const celebration = useState<Celebration | null>("celebration", () => null);

  function celebrate(details: Omit<Celebration, "id">) {
    celebration.value = { ...details, id: Date.now() };
    playFanfare(details.allDone);
  }

  return { celebration, celebrate };
}
