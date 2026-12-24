export type ThemeGroup = "Animals" | "Fun" | "Seasons" | "Celebrations";

type ThemeDefinition = { id: string; label: string; group: ThemeGroup };

export const DEFAULT_THEME = "peacock";

/** Colors are in assets/css/themes.css, pictures in public/art/themes, backgrounds in public/art/motifs. */
export const THEMES: readonly ThemeDefinition[] = [
  { id: "peacock", label: "Peacock", group: "Animals" },
  { id: "zebra", label: "Zebra", group: "Animals" },
  { id: "leopard", label: "Leopard", group: "Animals" },
  { id: "giraffe", label: "Giraffe", group: "Animals" },
  { id: "tiger", label: "Tiger", group: "Animals" },
  { id: "flamingo", label: "Flamingo", group: "Animals" },
  { id: "butterfly", label: "Butterfly", group: "Animals" },
  { id: "sea-turtle", label: "Sea turtle", group: "Animals" },
  { id: "ladybug", label: "Ladybug", group: "Animals" },
  { id: "puppies", label: "Puppies", group: "Fun" },
  { id: "carnival", label: "Carnival", group: "Fun" },
  { id: "space", label: "Space", group: "Fun" },
  { id: "dinosaurs", label: "Dinosaurs", group: "Fun" },
  { id: "unicorn", label: "Unicorn", group: "Fun" },
  { id: "trucks", label: "Trucks", group: "Fun" },
  { id: "sports", label: "Sports", group: "Fun" },
  { id: "music", label: "Music", group: "Fun" },
  { id: "winter", label: "Winter", group: "Seasons" },
  { id: "spring", label: "Spring", group: "Seasons" },
  { id: "summer", label: "Summer", group: "Seasons" },
  { id: "autumn", label: "Autumn", group: "Seasons" },
  { id: "birthday", label: "Birthday", group: "Celebrations" },
  { id: "new-year", label: "New Year", group: "Celebrations" },
  { id: "valentines", label: "Valentine's", group: "Celebrations" },
  { id: "easter", label: "Easter", group: "Celebrations" },
  { id: "independence", label: "4th of July", group: "Celebrations" },
  { id: "halloween", label: "Halloween", group: "Celebrations" },
  { id: "thanksgiving", label: "Thanksgiving", group: "Celebrations" },
  { id: "christmas", label: "Christmas", group: "Celebrations" },
];

export const THEME_GROUPS: readonly ThemeGroup[] = ["Animals", "Fun", "Seasons", "Celebrations"];

export function isThemeId(value: unknown): value is string {
  return THEMES.some(theme => theme.id === value);
}

export function resolveTheme(value: unknown) {
  return isThemeId(value) ? value : DEFAULT_THEME;
}
