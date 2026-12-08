/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0a0d12",
        card: "#12161f",
        card2: "#171c27",
        line: "#1e2532",
        muted: "#8b93a3",
        faint: "#5b6373",
        accent: "#6d5cff",
        accentdim: "#8b7cff",
        good: "#34d399",
        bad: "#f87171",
        gold: "#fbbf24",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
