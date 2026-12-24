import { DEFAULT_THEME } from "~/lib/themes";

const THEME_KEY = "display-theme";

/** The theme is stored on the server, so choosing one on a phone also changes the wall display. */
export function useDisplayTheme() {
  const { data } = useAsyncData(THEME_KEY, () => $fetch<{ theme: string }>("/api/display/theme"));
  const isPickerOpen = useState("theme-picker-open", () => false);
  const theme = computed(() => data.value?.theme ?? DEFAULT_THEME);

  async function setTheme(id: string) {
    const previous = data.value;
    data.value = { theme: id };
    try {
      await $fetch("/api/display/theme", { method: "PUT", body: { theme: id } });
    }
    catch (error) {
      data.value = previous;
      throw error;
    }
  }

  return { theme, setTheme, isPickerOpen };
}
